package com.anekasnack.sales.service.support;

import com.anekasnack.sales.client.VisitDocumentSlice;
import com.anekasnack.sales.entity.ActivityStockReturn;
import com.anekasnack.sales.entity.BalanceStockPhoto;
import com.anekasnack.sales.entity.FocPhoto;
import com.anekasnack.sales.entity.FocTransaction;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.Quotation;
import com.anekasnack.sales.entity.QuotationItem;
import com.anekasnack.sales.entity.QuotationPhoto;
import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.entity.ReceiptEvidence;
import com.anekasnack.sales.entity.ReceiptInvoiceAllocation;
import com.anekasnack.sales.entity.Swap;
import com.anekasnack.sales.entity.SwapPhoto;
import com.anekasnack.sales.repository.ActivityStockReturnRepository;
import com.anekasnack.sales.repository.BalanceStockPhotoRepository;
import com.anekasnack.sales.repository.FocItemRepository;
import com.anekasnack.sales.repository.FocPhotoRepository;
import com.anekasnack.sales.repository.FocTransactionRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.QuotationItemRepository;
import com.anekasnack.sales.repository.QuotationPhotoRepository;
import com.anekasnack.sales.repository.QuotationRepository;
import com.anekasnack.sales.repository.ReceiptAllocationRepository;
import com.anekasnack.sales.repository.ReceiptEvidenceRepository;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.repository.SwapItemRepository;
import com.anekasnack.sales.repository.SwapPhotoRepository;
import com.anekasnack.sales.repository.SwapRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Perakit muatan dokumen kunjungan untuk {@code GET /sync/pull} (§15.1) — slip, balance,
 * kuitansi, barang gratis, dan tukar barang satu trip, lengkap dengan baris &amp; fotonya.
 *
 * <p><b>Kenapa ia dipisah dari {@code SalesTripClientImpl}</b> (24 Agu 2026). Kelas itu punya
 * dua pekerjaan yang tak berbagi apa pun: menjumlahkan angka per trip, dan menyalin dokumen
 * apa adanya untuk perangkat. Yang kedua tumbuh terus — empat jenis dokumen dan tiga tabel
 * foto sejauh ini, sepuluh repository — sementara yang pertama cukup dua. Digabung, setiap
 * dokumen baru menambah field pada kelas yang method agregatnya tak pernah menyentuhnya, dan
 * pembaca berikutnya harus membuktikan sendiri bahwa {@code totalsByTrips} memang tidak
 * diam-diam membaca tabel slip.</p>
 *
 * <h2>Satu aturan yang berlaku untuk KELIMA dokumen di sini</h2>
 *
 * <p><b>Baris anak diambil BORONGAN lalu dikelompokkan di memori</b>, tak pernah ditanyakan
 * per dokumen. Satu trip bisa memuat puluhan kunjungan; satu query per dokumen menjadikan
 * sinkronisasi lapangan menunggu puluhan perjalanan ke database — pada permintaan yang justru
 * dijalankan saat sinyal paling buruk.</p>
 *
 * <p><b>Ia hanya MENYALIN, tidak menilai.</b> Tak ada satu pun keputusan bisnis di sini:
 * dokumen yang batal tetap ikut, baris bernilai nol tetap ikut, dan harga dibaca apa adanya
 * sebagai snapshot. Yang memutuskan dokumen mana yang ikut adalah query repository-nya,
 * masing-masing dengan alasannya sendiri.</p>
 *
 * <p><b>Tanpa {@code @Transactional} sendiri.</b> Ia dipanggil dari dalam transaksi baca milik
 * {@code SalesTripClientImpl.visitDocumentsByTrip}, dan relasi malas yang disentuh di sini
 * (mis. {@code r.getActivity().getId()}) menuntut session yang sama.</p>
 */
@Component
@RequiredArgsConstructor
public class VisitDocumentAssembler {

    private final QuotationRepository quotationRepository;
    private final QuotationItemRepository quotationItemRepository;
    private final QuotationPhotoRepository quotationPhotoRepository;
    private final ActivityStockReturnRepository stockReturnRepository;
    private final BalanceStockPhotoRepository balanceStockPhotoRepository;
    private final InvoiceRepository invoiceRepository;
    private final ReceiptRepository receiptRepository;
    private final ReceiptAllocationRepository allocationRepository;
    private final ReceiptEvidenceRepository evidenceRepository;
    private final FocTransactionRepository focTransactionRepository;
    private final FocItemRepository focItemRepository;
    private final FocPhotoRepository focPhotoRepository;
    private final SwapRepository swapRepository;
    private final SwapItemRepository swapItemRepository;
    private final SwapPhotoRepository swapPhotoRepository;

    /** Seluruh dokumen kunjungan satu trip; {@code tripId} null dijawab muatan kosong. */
    public VisitDocumentSlice assemble(UUID tripId) {
        if (tripId == null) {
            return VisitDocumentSlice.empty();
        }
        return new VisitDocumentSlice(
                quotationSlices(tripId), invoiceSlices(tripId), balanceSlices(tripId),
                receiptSlices(tripId), focSlices(tripId), swapSlices(tripId));
    }

    /* ───────────────────────────────────────────────────────────────── tagihan ── */

    /**
     * Tagihan yang terbit di trip ini — {@code PAID} ikut, {@code VOID} tidak.
     *
     * <p>Alasan keduanya ada di {@link VisitDocumentSlice.InvoiceSlice} dan di
     * {@code InvoiceRepository.findVisitDocumentsByTrip}; ringkasnya: tagihan yang lenyap dari
     * riwayat tepat saat DIBAYAR menghapus kejadian yang paling dicari pembacanya, sedangkan
     * tagihan yang DIBATALKAN memang bukan tagihan.</p>
     *
     * <p><b>Satu query, tanpa baris anak.</b> Ia satu-satunya dokumen di perakit ini yang tak
     * punya tabel item maupun foto yang perlu diambil borongan — bentuk lini masanya memang
     * ramping, dan tidak ada yang perlu dikelompokkan di memori.</p>
     */
    private List<VisitDocumentSlice.InvoiceSlice> invoiceSlices(UUID tripId) {
        return invoiceRepository.findVisitDocumentsByTrip(tripId).stream()
                .map(i -> new VisitDocumentSlice.InvoiceSlice(
                        i.getId(),
                        i.getDocNo(),
                        // Kolom UUID polos, bukan relasi — tak ada proxy yang perlu disentuh.
                        i.getActivityId(),
                        i.getOutletId(),
                        i.getTripId(),
                        i.getTotalAmount() == null ? 0L : i.getTotalAmount(),
                        i.getIssuedAt(),
                        i.getCreatedTz()))
                .toList();
    }

    /* ─────────────────────────────────────────────────────────────────── slip ── */

    private List<VisitDocumentSlice.QuotationSlice> quotationSlices(UUID tripId) {
        List<Quotation> quotations = quotationRepository.findVisitDocumentsByTrip(tripId);
        if (quotations.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = quotations.stream().map(Quotation::getId).toList();

        Map<UUID, List<QuotationItem>> items = quotationItemRepository.findByQuotationIdIn(ids)
                .stream()
                .collect(Collectors.groupingBy(item -> item.getQuotation().getId()));

        Map<UUID, List<String>> photos = quotationPhotoRepository.findByQuotationIdIn(ids).stream()
                .collect(Collectors.groupingBy(photo -> photo.getQuotation().getId(),
                        LinkedHashMap::new,
                        Collectors.mapping(QuotationPhoto::getPhotoUrl, Collectors.toList())));

        /*
         * Tautan slip→tagihan, satu query BATCH (26 Agu 2026). Dibaca lewat `invoices`, bukan
         * lewat kolom di slip: `invoices.quotation_id` adalah pemilik relasinya (UNIQUE), dan
         * `quotation.getInvoice()` tak ada — menambahkannya berarti sisi terbalik yang lazy
         * lalu satu SELECT per slip di dalam perulangan di bawah.
         */
        Map<UUID, UUID> invoiceByQuotation = invoiceRepository.findByQuotationIdIn(ids).stream()
                .collect(Collectors.toMap(inv -> inv.getQuotation().getId(), Invoice::getId,
                        // Satu slip paling banyak satu invoice (UNIQUE `quotation_id`); penggabung
                        // ini ada semata agar `toMap` tak melempar bila invarian itu pernah
                        // terlanggar — muatan sinkron tak boleh jatuh karena satu baris ganda.
                        (pertama, kedua) -> pertama));

        return quotations.stream()
                .map(q -> new VisitDocumentSlice.QuotationSlice(
                        q.getId(),
                        q.getDocNo(),
                        // LAZY: hanya id-nya yang disentuh, jadi tak ada SELECT tambahan.
                        q.getActivity() == null ? null : q.getActivity().getId(),
                        q.getOutletId(),
                        q.getTripId(),
                        invoiceByQuotation.get(q.getId()),
                        q.getStatus() == null ? null : q.getStatus().name(),
                        q.isReturned(),
                        q.getSubtotal() == null ? 0L : q.getSubtotal(),
                        q.getNotes(),
                        q.getCreatedAt(),
                        q.getCreatedTz(),
                        items.getOrDefault(q.getId(), List.of()).stream()
                                .map(it -> new VisitDocumentSlice.Item(
                                        it.getProductId(), it.getQty(), it.getUnitPrice(),
                                        it.getSubtotal()))
                                .toList(),
                        photos.getOrDefault(q.getId(), List.of())))
                .toList();
    }

    /* ──────────────────────────────────────────────────────────────── balance ── */

    /**
     * Balance dikelompokkan per {@code (activityId, quotationId)}, bukan per activity: satu
     * kunjungan boleh memuat lebih dari satu balance begitu slip lama ditutup dan slip baru
     * terbit di kunjungan yang sama. Mengelompokkan per activity akan melipat dua dokumen
     * berbeda menjadi satu — dan hasilnya tetap terlihat seperti balance yang sah.
     *
     * <p>Kuncinya berbentuk TEKS, bukan record berpasangan: {@code quotationId} boleh null,
     * dan null harus tetap cocok dengan null di sisi lain.</p>
     */
    private List<VisitDocumentSlice.BalanceSlice> balanceSlices(UUID tripId) {
        // LinkedHashMap menjaga urutan kemunculannya (query sudah urut createdAt), supaya
        // dokumen tidak bertukar tempat antar-sinkron.
        Map<String, List<ActivityStockReturn>> perDocument = new LinkedHashMap<>();
        for (ActivityStockReturn row : stockReturnRepository.findByTripId(tripId)) {
            perDocument.computeIfAbsent(documentKey(row.getActivity().getId(), row.getQuotationId()),
                    key -> new ArrayList<>()).add(row);
        }
        if (perDocument.isEmpty()) {
            return List.of();
        }

        /*
         * Foto disaring per KUNJUNGAN lalu dikelompokkan dengan kunci yang sama seperti
         * barisnya. Disaring per kunjungan karena bentuk `(a, b) IN (…)` tak punya padanan
         * JPQL dan tak pernah cocok untuk pasangan ber-null; dikelompokkan per dokumen karena
         * foto yang dikelompokkan per kunjungan akan muncul di KEDUA balance-nya sekaligus.
         */
        Set<UUID> activityIds = perDocument.values().stream()
                .map(rows -> rows.get(0).getActivity().getId())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<String, List<String>> photos = new LinkedHashMap<>();
        for (BalanceStockPhoto photo : balanceStockPhotoRepository.findByActivityIdIn(activityIds)) {
            photos.computeIfAbsent(
                    documentKey(photo.getActivity().getId(), photo.getQuotationId()),
                    key -> new ArrayList<>()).add(photo.getPhotoUrl());
        }

        return perDocument.values().stream()
                .map(rows -> {
                    ActivityStockReturn first = rows.get(0);
                    String key = documentKey(first.getActivity().getId(), first.getQuotationId());
                    return new VisitDocumentSlice.BalanceSlice(
                            first.getActivity().getId(),
                            first.getQuotationId(),
                            first.getNotes(),
                            first.getCreatedAt(),
                            /*
                             * Zona DIWARISI kunjungannya (keputusan terkunci #8). Tabel retur
                             * tak punya kolomnya sendiri, dan membaca zona SERVER akan memajang
                             * jam dokumen meleset dari induknya — server berjalan di UTC.
                             */
                            first.getActivity().getCreatedTz(),
                            rows.stream()
                                    .map(r -> new VisitDocumentSlice.ReturnItem(
                                            r.getProductId(), r.getQtyGood(), r.getQtyObbf(),
                                            r.getQtySpoiled()))
                                    .toList(),
                            photos.getOrDefault(key, List.of()));
                })
                .toList();
    }

    private static String documentKey(UUID activityId, UUID quotationId) {
        return activityId + "|" + quotationId;
    }

    /* ─────────────────────────────────────────────────────────────── kuitansi ── */

    private List<VisitDocumentSlice.ReceiptSlice> receiptSlices(UUID tripId) {
        List<Receipt> receipts = receiptRepository.findByTripIdOrderByReceivedAtAsc(tripId);
        if (receipts.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = receipts.stream().map(Receipt::getId).toList();

        List<ReceiptInvoiceAllocation> allocationRows = allocationRepository.findByReceiptIdIn(ids);

        /*
         * Nomor tagihan dibaca BORONGAN, bukan lewat `a.getInvoice().getDocNo()` (25 Agu
         * 2026). Membacanya dari relasi akan MENGINISIALISASI proxy malas satu per satu —
         * satu SELECT per alokasi, pada permintaan yang justru dijalankan saat sinyal paling
         * buruk. Membaca ID-nya saja tidak begitu, dan itulah sebabnya jalur lain di berkas
         * ini aman menyentuh `getId()`.
         */
        Map<UUID, String> invoiceDocNos = invoiceDocNos(allocationRows);

        Map<UUID, List<VisitDocumentSlice.Allocation>> allocations = allocationRows.stream()
                .collect(Collectors.groupingBy(a -> a.getReceipt().getId(),
                        LinkedHashMap::new,
                        Collectors.mapping(a -> new VisitDocumentSlice.Allocation(
                                a.getInvoice().getId(),
                                invoiceDocNos.get(a.getInvoice().getId()),
                                a.getAllocatedAmount()),
                                Collectors.toList())));

        Map<UUID, List<String>> evidences = evidenceRepository.findByReceiptIdIn(ids).stream()
                .collect(Collectors.groupingBy(e -> e.getReceipt().getId(),
                        LinkedHashMap::new,
                        Collectors.mapping(ReceiptEvidence::getEvidenceUrl, Collectors.toList())));

        return receipts.stream()
                .map(r -> new VisitDocumentSlice.ReceiptSlice(
                        r.getId(),
                        r.getDocNo(),
                        r.getActivity() == null ? null : r.getActivity().getId(),
                        r.getOutletId(),
                        r.getTripId(),
                        r.getTotalAmount() == null ? 0L : r.getTotalAmount(),
                        r.getCashAmount() == null ? 0L : r.getCashAmount(),
                        r.getTransferAmount() == null ? 0L : r.getTransferAmount(),
                        r.getTransferRef(),
                        r.getNotes(),
                        r.getReceivedAt(),
                        r.getCreatedTz(),
                        r.getStatus() == null ? null : r.getStatus().name(),
                        allocations.getOrDefault(r.getId(), List.of()),
                        evidences.getOrDefault(r.getId(), List.of())))
                .toList();
    }

    /**
     * Nomor dokumen tagihan yang disentuh sekumpulan alokasi — satu query untuk semuanya.
     *
     * <p>Tagihan yang sudah hilang dari tabelnya tidak muncul di peta, dan pemanggil
     * mengirimkan {@code null} apa adanya: nomor yang dikarang akan dibacakan sales ke
     * pemilik toko lalu tidak cocok dengan apa pun di kantor.</p>
     */
    private Map<UUID, String> invoiceDocNos(List<ReceiptInvoiceAllocation> rows) {
        Set<UUID> invoiceIds = rows.stream()
                .map(row -> row.getInvoice().getId())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (invoiceIds.isEmpty()) {
            return Map.of();
        }
        return invoiceRepository.findAllById(invoiceIds).stream()
                .collect(Collectors.toMap(Invoice::getId, Invoice::getDocNo, (a, b) -> a));
    }

    /* ──────────────────────────────────────────────────────────────────── FOC ── */

    /**
     * Barang gratis trip ini (24 Agu 2026).
     *
     * <p>{@code subtotal} dibaca dari kolom {@code GENERATED} apa adanya — berbeda dari jalur
     * TULIS, di sini barisnya memang datang dari database, jadi nilainya sudah terisi.</p>
     */
    private List<VisitDocumentSlice.FocSlice> focSlices(UUID tripId) {
        List<FocTransaction> transactions =
                focTransactionRepository.findByTripIdOrderByGivenAtAsc(tripId);
        if (transactions.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = transactions.stream().map(FocTransaction::getId).toList();

        Map<UUID, List<VisitDocumentSlice.FocItem>> items = focItemRepository
                .findByFocTransactionIdIn(ids).stream()
                .collect(Collectors.groupingBy(i -> i.getFocTransaction().getId(),
                        LinkedHashMap::new,
                        Collectors.mapping(i -> new VisitDocumentSlice.FocItem(
                                i.getProductId(), i.getQty(), i.getUnitPrice(), i.getSubtotal()),
                                Collectors.toList())));

        Map<UUID, List<String>> photos = focPhotoRepository.findByFocTransactionIdIn(ids).stream()
                .collect(Collectors.groupingBy(p -> p.getFocTransaction().getId(),
                        LinkedHashMap::new,
                        Collectors.mapping(FocPhoto::getPhotoUrl, Collectors.toList())));

        return transactions.stream()
                .map(f -> new VisitDocumentSlice.FocSlice(
                        f.getId(),
                        f.getDocNo(),
                        f.getActivity() == null ? null : f.getActivity().getId(),
                        f.getOutletId(),
                        f.getTripId(),
                        f.isWalkIn(),
                        f.getReason() == null ? null : f.getReason().name(),
                        f.getTotalValue() == null ? 0L : f.getTotalValue(),
                        f.getNotes(),
                        f.getGivenAt(),
                        f.getCreatedTz(),
                        items.getOrDefault(f.getId(), List.of()),
                        photos.getOrDefault(f.getId(), List.of())))
                .toList();
    }

    /* ─────────────────────────────────────────────────────────────────── swap ── */

    /**
     * Tukar barang trip ini (29 Agu 2026).
     *
     * <p>Cukup {@code trip_id}, tanpa himpunan kedua seperti slip: swap tuntas seketika,
     * sehingga ia tak pernah menutup dokumen milik trip lain.</p>
     */
    private List<VisitDocumentSlice.SwapSlice> swapSlices(UUID tripId) {
        List<Swap> swaps = swapRepository.findByTrip(tripId);
        if (swaps.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = swaps.stream().map(Swap::getId).toList();

        Map<UUID, List<VisitDocumentSlice.SwapLine>> items = swapItemRepository.findBySwapIdIn(ids)
                .stream()
                .collect(Collectors.groupingBy(i -> i.getSwap().getId(),
                        LinkedHashMap::new,
                        Collectors.mapping(i -> new VisitDocumentSlice.SwapLine(
                                i.getProductId(), i.getQty(),
                                i.getReturnedCondition() == null ? null
                                        : i.getReturnedCondition().name()),
                                Collectors.toList())));

        Map<UUID, List<String>> photos = swapPhotoRepository.findBySwapIdIn(ids).stream()
                .collect(Collectors.groupingBy(p -> p.getSwap().getId(),
                        LinkedHashMap::new,
                        Collectors.mapping(SwapPhoto::getPhotoUrl, Collectors.toList())));

        /*
         * Nomor slip dibaca BORONGAN, bukan lewat `s.getQuotation().getDocNo()` — alasan yang
         * sama persis dengan nomor tagihan pada kuitansi di atas: membacanya dari relasi akan
         * menginisialisasi proxy malas satu per satu, satu SELECT per swap, pada permintaan
         * yang justru dijalankan saat sinyal paling buruk. Menyentuh `getId()` saja tidak.
         */
        Map<UUID, String> quotationDocNos = quotationDocNos(swaps);

        return swaps.stream()
                .map(s -> new VisitDocumentSlice.SwapSlice(
                        s.getId(),
                        s.getQuotation().getId(),
                        quotationDocNos.get(s.getQuotation().getId()),
                        s.getActivity() == null ? null : s.getActivity().getId(),
                        s.getOutletId(),
                        s.getTripId(),
                        s.getNotes(),
                        s.getCreatedAt(),
                        s.getCreatedTz(),
                        items.getOrDefault(s.getId(), List.of()),
                        photos.getOrDefault(s.getId(), List.of())))
                .toList();
    }

    /**
     * Nomor slip yang ditunjuk sekumpulan swap — satu query untuk semuanya.
     *
     * <p>Slip yang sudah hilang dari tabelnya tidak muncul di peta, dan pemanggil mengirimkan
     * {@code null} apa adanya: nomor yang dikarang akan dibacakan sales ke pemilik toko lalu
     * tidak cocok dengan apa pun di kantor.</p>
     */
    private Map<UUID, String> quotationDocNos(List<Swap> swaps) {
        Set<UUID> quotationIds = swaps.stream()
                .map(swap -> swap.getQuotation().getId())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (quotationIds.isEmpty()) {
            return Map.of();
        }
        return quotationRepository.findAllById(quotationIds).stream()
                .collect(Collectors.toMap(Quotation::getId, Quotation::getDocNo, (a, b) -> a));
    }
}
