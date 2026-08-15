package com.anekasnack.sales.service.impl;

import com.anekasnack.common.paging.PageResponses;
import com.anekasnack.common.web.PageResponse;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.entity.ReceiptEvidence;
import com.anekasnack.sales.entity.ReceiptInvoiceAllocation;
import com.anekasnack.sales.entity.ReceiptStatus;
import com.anekasnack.sales.model.ReceiptResponse;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceiptAllocationRepository;
import com.anekasnack.sales.repository.ReceiptEvidenceRepository;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.service.ReceiptQueryService;
import com.anekasnack.sales.service.support.ReceiptAssembler;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.sales.service.support.SalesScope;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static com.anekasnack.sales.service.support.SalesScope.param;

/**
 * Sisi baca kuitansi / penerimaan pembayaran (API_CONTRACT §8.5).
 *
 * <p>Empat sumber dirakit di sini — kuitansi, alokasinya, invoice yang dialokasi, dan
 * buktinya — dan KEEMPATNYA diambil BATCH untuk seluruh halaman. Versi per-baris dari
 * masing-masing adalah N+1 tersendiri, dan digabung menjadi 20 kuitansi × 3 query
 * tambahan pada halaman pertama yang dibuka siapa pun.</p>
 */
@Service
@RequiredArgsConstructor
public class ReceiptQueryServiceImpl implements ReceiptQueryService {

    private final ReceiptRepository receiptRepository;
    private final ReceiptAllocationRepository allocationRepository;
    private final ReceiptEvidenceRepository evidenceRepository;
    private final InvoiceRepository invoiceRepository;
    private final SalesLabeler labeler;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ReceiptResponse> listReceipts(UUID invoiceId, UUID tripId, UUID outletId,
                                                      ReceiptStatus status, LocalDate dateFrom,
                                                      LocalDate dateTo, Pageable pageable) {
        /*
         * Tanggal TIDAK ikut disebut di sini, dan itu disengaja: ia mempersempit, bukan
         * membatasi. Daftar berentang tanggal tanpa salah satu dari ketiga lingkup ini
         * tetap membuka seluruh penerimaan uang perusahaan — cuma untuk periode yang lebih
         * pendek.
         */
        SalesScope.requireAny(param("invoiceId", invoiceId), param("tripId", tripId),
                param("outletId", outletId));

        LocalDateTime from = dateFrom == null ? null : dateFrom.atStartOfDay();
        /*
         * dateTo INKLUSIF: batas atas EKSKLUSIF di awal hari BERIKUTNYA. Membandingkan
         * `receivedAt <= dateTo.atStartOfDay()` akan membuang seluruh kuitansi yang
         * diterima pada hari itu setelah pukul 00:00 — yakni semuanya. LocalTime.MAX juga
         * bukan jawabannya: rentang yang berakhir di 23:59:59.999999999 melewatkan
         * mikrodetik terakhir hari itu, dan dua rentang berurutan bisa tumpang tindih di
         * perbatasan. Aturan yang sama persis dipakai FocQueryServiceImpl.
         */
        LocalDateTime to = dateTo == null ? null : dateTo.plusDays(1).atStartOfDay();

        Page<Receipt> page = receiptRepository.search(
                invoiceId, tripId, outletId, status, from, to, pageable);

        List<UUID> receiptIds = page.getContent().stream().map(Receipt::getId).toList();
        // `in ()` kosong bukan SQL yang sah — halaman tanpa kuitansi berhenti di sini.
        Map<UUID, List<ReceiptInvoiceAllocation>> allocationsByReceipt = receiptIds.isEmpty()
                ? Map.of()
                : allocationRepository.findByReceiptIdIn(receiptIds).stream()
                        .collect(Collectors.groupingBy(a -> a.getReceipt().getId()));
        Map<UUID, List<ReceiptEvidence>> evidencesByReceipt = receiptIds.isEmpty() ? Map.of()
                : evidenceRepository.findByReceiptIdIn(receiptIds).stream()
                        .collect(Collectors.groupingBy(e -> e.getReceipt().getId()));

        /*
         * Nomor & status invoice yang dialokasi, SEKALI untuk seluruh halaman. Keduanya
         * tidak bisa dibaca dari `a.getInvoice()` begitu saja: relasinya LAZY, jadi
         * menyentuh docNo-nya di dalam perulangan perakitan response berarti satu SELECT
         * per alokasi — N+1 yang tersembunyi di balik pemanggilan getter biasa.
         */
        Set<UUID> allocatedInvoiceIds = allocationsByReceipt.values().stream()
                .flatMap(List::stream)
                .map(a -> a.getInvoice().getId())
                .collect(Collectors.toSet());
        Map<UUID, Invoice> invoices = allocatedInvoiceIds.isEmpty() ? Map.of()
                : invoiceRepository.findAllById(allocatedInvoiceIds).stream()
                        .collect(Collectors.toMap(Invoice::getId, Function.identity()));

        // Walk-in tak punya outlet — id null disaring lebih dulu supaya tidak ikut masuk
        // sebagai kunci pencarian yang mustahil.
        Map<UUID, String> outletNames = labeler.outletNames(
                page.getContent().stream().map(Receipt::getOutletId)
                        .filter(Objects::nonNull).collect(Collectors.toSet()));

        // Penerima uang DAN pembatal kuitansi dilabeli dalam SATU panggilan: keduanya
        // pengguna, dan kuitansi VOID biasanya dibatalkan owner yang juga muncul sebagai
        // penerima di baris lain — dua panggilan terpisah akan meminta nama yang sama dua
        // kali. `voidedByUserId` null pada kuitansi ACTIVE, jadi ia disaring lebih dulu.
        Map<UUID, String> userNames = labeler.userNames(
                page.getContent().stream()
                        .flatMap(r -> Stream.of(r.getReceivedByUserId(), r.getVoidedByUserId()))
                        .filter(Objects::nonNull)
                        .collect(Collectors.toSet()));

        // Perakitannya di ReceiptAssembler, dipakai bersama jalur TULIS (POST
        // /receipts/office & /void) — dua definisi "kuitansi terlihat seperti apa" akan
        // menyimpang diam-diam, dan yang paling mudah menyimpang justru `allocations`.
        return PageResponses.from(page.map(receipt -> ReceiptAssembler.toResponse(receipt,
                receipt.getOutletId() == null ? null : outletNames.get(receipt.getOutletId()),
                userNames, invoices,
                allocationsByReceipt.getOrDefault(receipt.getId(), List.of()),
                evidencesByReceipt.getOrDefault(receipt.getId(), List.of()))));
    }
}
