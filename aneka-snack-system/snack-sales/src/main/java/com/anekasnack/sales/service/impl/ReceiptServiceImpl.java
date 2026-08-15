package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.CommonErrorCode;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.entity.ReceiptInvoiceAllocation;
import com.anekasnack.sales.entity.ReceiptStatus;
import com.anekasnack.sales.model.CreateOfficeReceiptRequest;
import com.anekasnack.sales.model.ReceiptResponse;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceiptAllocationRepository;
import com.anekasnack.sales.repository.ReceiptEvidenceRepository;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.service.ReceiptService;
import com.anekasnack.sales.service.support.ReceiptAssembler;
import com.anekasnack.sales.service.support.SalesLabeler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Sisi TULIS kuitansi: catat pembayaran kantor (§8.5a) &amp; batalkan pembayaran (§8.8).
 *
 * <p>Kedua jalur menyentuh TIGA tabel sekaligus — {@code receipts},
 * {@code receipt_invoice_allocations}, dan {@code invoices} — sehingga keduanya
 * {@code @Transactional} penuh. Kegagalan di tengah tanpa transaksi akan menyisakan
 * kuitansi tanpa alokasi (uang tercatat masuk tapi tak menutup tagihan apa pun) atau
 * invoice yang berkurang tunggakannya tanpa kuitansi yang menjelaskannya.</p>
 *
 * <p><b>Nomor dokumennya berprefiks {@code OR}, sama dengan kuitansi lapangan.</b> Ini
 * memang kuitansi, dan tabelnya pun tabel yang sama; prefiks kedua hanya akan membuat
 * "berapa kuitansi tahun ini" jadi pertanyaan yang butuh dua sequence dijumlahkan.
 * {@code DocumentNumberClient.next} dipanggil DI DALAM transaksi ini supaya rollback ikut
 * mengembalikan nomornya dan tidak meninggalkan lubang permanen (DB_SCHEMA §8.5).</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReceiptServiceImpl implements ReceiptService {

    /** §8.2 — prefiks kuitansi/penerimaan uang. */
    private static final String DOC_PREFIX = "OR";

    private final ReceiptRepository receiptRepository;
    private final ReceiptAllocationRepository allocationRepository;
    private final ReceiptEvidenceRepository evidenceRepository;
    private final InvoiceRepository invoiceRepository;
    private final DocumentNumberClient documentNumberClient;
    private final SalesLabeler labeler;

    @Override
    @Transactional
    public ReceiptResponse createOfficeReceipt(CreateOfficeReceiptRequest request,
                                               UUID receivedByUserId) {
        long total = request.cashAmount() + request.transferAmount();
        /*
         * Nol ditolak di sini, bukan diserahkan ke CHECK `total_amount > 0` di DDL:
         * pelanggaran CHECK sampai ke klien sebagai 500 tanpa keterangan apa pun.
         *
         * Penjaga ini sekaligus menangkap luapan Long — dua nilai raksasa yang
         * dijumlahkan berbalik jadi negatif, dan negatif tetap tertahan di sini.
         */
        if (total <= 0) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "cashAmount + transferAmount harus lebih besar dari 0");
        }
        /*
         * transferRef diwajibkan di service, dengan alasan yang sama: DDL sudah punya
         * CHECK `transfer_amount = 0 OR transfer_ref IS NOT NULL`, tapi galatnya 500.
         * String kosong ikut ditolak — ia lolos CHECK (bukan NULL) sementara maknanya
         * sama saja: tidak ada nomor yang bisa dicocokkan ke mutasi rekening.
         */
        if (request.transferAmount() > 0
                && (request.transferRef() == null || request.transferRef().isBlank())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "transferRef wajib diisi bila transferAmount lebih besar dari 0");
        }

        List<Invoice> invoices = loadSelectedInvoices(request);
        long outstanding = invoices.stream()
                .mapToLong(invoice -> invoice.getTotalAmount() - invoice.getPaidAmount())
                .sum();
        /*
         * Kelebihan bayar DITOLAK, tidak disimpan sebagai saldo. Tempat menampungnya
         * memang tidak ada lagi — `customer_credit_balances` dicabut 14 Agu 2026 — jadi
         * menerima kelebihannya berarti uang yang masuk database tanpa tagihan yang
         * ditutupnya, dan tanpa layar mana pun yang bisa menunjukkannya kembali.
         */
        if (total > outstanding) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Jumlah pembayaran (" + total + ") melebihi sisa tagihan invoice terpilih ("
                            + outstanding + ")");
        }

        Receipt receipt = new Receipt();
        receipt.setDocNo(documentNumberClient.next(DOC_PREFIX));
        receipt.setOutletId(request.outletId());
        // tripId sengaja dibiarkan null — INILAH yang membedakan kuitansi kantor dari
        // kuitansi lapangan, dan sejak 15 Agu 2026 kolomnya memang nullable.
        receipt.setWalkIn(false);
        receipt.setTotalAmount(total);
        receipt.setCashAmount(request.cashAmount());
        receipt.setTransferAmount(request.transferAmount());
        receipt.setTransferRef(request.transferRef());
        receipt.setNotes(request.notes());
        receipt.setReceivedByUserId(receivedByUserId);
        receipt.setCreatedTz(request.createdTz());
        receiptRepository.save(receipt);

        List<ReceiptInvoiceAllocation> allocations = allocateFifo(receipt, invoices, total);
        invoiceRepository.saveAll(invoices);
        allocationRepository.saveAll(allocations);

        log.info("Kuitansi kantor {} dicatat: {} untuk {} invoice outlet {}",
                receipt.getDocNo(), total, allocations.size(), request.outletId());

        return assemble(receipt, allocations, invoices);
    }

    @Override
    @Transactional
    public ReceiptResponse voidReceipt(UUID receiptId, String reason, UUID voidedByUserId) {
        Receipt receipt = receiptRepository.findById(receiptId)
                .orElseThrow(() -> new BusinessException(CommonErrorCode.RESOURCE_NOT_FOUND,
                        "Kuitansi " + receiptId + " tidak ditemukan"));
        /*
         * Void ganda ditolak, bukan diabaikan sebagai "sudah sesuai keinginan". Membalik
         * alokasi yang SUDAH dibalik akan memotong `paid_amount` untuk kedua kalinya —
         * invoice yang benar-benar lunas akan terbaca menunggak lagi.
         */
        if (receipt.getStatus() == ReceiptStatus.VOID) {
            throw new BusinessException(ErrorCode.RECEIPT_ALREADY_VOID);
        }

        // Satu kuitansi saja, tapi lewat method BATCH yang sudah ada: `getInvoice()` yang
        // LAZY di dalam perulangan pembalikan adalah satu SELECT per alokasi.
        List<ReceiptInvoiceAllocation> allocations =
                allocationRepository.findByReceiptIdIn(List.of(receiptId));
        Map<UUID, Invoice> invoices = invoiceRepository
                .findAllById(allocations.stream().map(a -> a.getInvoice().getId()).toList())
                .stream()
                .collect(Collectors.toMap(Invoice::getId, Function.identity()));

        for (ReceiptInvoiceAllocation allocation : allocations) {
            Invoice invoice = invoices.get(allocation.getInvoice().getId());
            if (invoice == null) {
                // Tak terjangkau selama FK `receipt_invoice_allocations.invoice_id` berdiri;
                // dicatat, bukan dilempar — kuitansinya tetap harus bisa dibatalkan.
                log.error("Alokasi {} menunjuk invoice {} yang tidak ada; dilewati saat void",
                        allocation.getId(), allocation.getInvoice().getId());
                continue;
            }
            long remaining = invoice.getPaidAmount() - allocation.getAllocatedAmount();
            if (remaining < 0) {
                /*
                 * Mustahil bila `paid_amount` selalu berjalan lewat jalur ini. Bila toh
                 * terjadi, dijepit ke 0 supaya pembatalan tetap bisa diselesaikan — CHECK
                 * `paid_amount >= 0` akan menggagalkan seluruh transaksi dan owner
                 * kehilangan satu-satunya jalan koreksi uang masuk. Dicatat ERROR karena
                 * ia menandakan data yang sudah rusak sebelum pemanggilan ini.
                 */
                log.error("Pembalikan alokasi {} membuat paid_amount invoice {} negatif "
                                + "({} - {}); dijepit ke 0",
                        allocation.getId(), invoice.getDocNo(),
                        invoice.getPaidAmount(), allocation.getAllocatedAmount());
                remaining = 0L;
            }
            invoice.setPaidAmount(remaining);
            applyPaymentStatus(invoice);
        }
        invoiceRepository.saveAll(invoices.values());

        receipt.setStatus(ReceiptStatus.VOID);
        receipt.setVoidedAt(LocalDateTime.now());
        receipt.setVoidedByUserId(voidedByUserId);
        receipt.setVoidReason(reason);
        receiptRepository.save(receipt);

        log.info("Kuitansi {} dibatalkan oleh {}: {} alokasi dibalik",
                receipt.getDocNo(), voidedByUserId, allocations.size());

        return assemble(receipt, allocations, invoices.values());
    }

    /**
     * Invoice terpilih, sudah divalidasi: ada, milik outlet yang disebut, dan masih
     * beredar.
     *
     * <p>Id ganda dibuang lebih dulu. Dibiarkan lolos, produk yang sama teralokasi dua
     * kali dan {@code UNIQUE (receipt_id, invoice_id)} menggagalkan seluruh permintaan
     * sebagai 500 — sementara maksud pemanggilnya jelas dan tidak berubah oleh
     * pengulangan itu.</p>
     */
    private List<Invoice> loadSelectedInvoices(CreateOfficeReceiptRequest request) {
        Set<UUID> selectedIds = new LinkedHashSet<>(request.selectedInvoiceIds());
        List<Invoice> invoices = invoiceRepository.findAllById(selectedIds);
        if (invoices.size() != selectedIds.size()) {
            Set<UUID> found = invoices.stream().map(Invoice::getId).collect(Collectors.toSet());
            String missing = selectedIds.stream().filter(id -> !found.contains(id))
                    .map(UUID::toString).collect(Collectors.joining(", "));
            throw new BusinessException(CommonErrorCode.RESOURCE_NOT_FOUND,
                    "Invoice tidak ditemukan: " + missing);
        }

        for (Invoice invoice : invoices) {
            /*
             * Kepemilikan outlet dicek per baris, bukan disaring diam-diam. Invoice milik
             * outlet LAIN yang ikut terkirim (salah pilih di layar, id tersalin dari daftar
             * sebelumnya) akan terbayar oleh uang outlet ini bila hanya dibuang tanpa
             * suara — dan pembayarannya lalu tampak lebih kecil dari yang disetor.
             *
             * `Objects.equals` karena invoice WALK-IN ber-`outlet_id` NULL: `NULL` tidak
             * pernah sama dengan outlet mana pun, jadi walk-in memang tertahan di sini.
             * Itu benar — walk-in dibayar tunai di tempat, tak pernah jadi piutang kantor.
             */
            if (!Objects.equals(request.outletId(), invoice.getOutletId())) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Invoice " + invoice.getDocNo() + " bukan milik outlet "
                                + request.outletId());
            }
            if (invoice.getStatus() == InvoiceStatus.PAID) {
                throw new BusinessException(ErrorCode.INVOICE_ALREADY_PAID,
                        "Invoice " + invoice.getDocNo() + " sudah lunas");
            }
            if (invoice.getStatus() != InvoiceStatus.UNPAID
                    && invoice.getStatus() != InvoiceStatus.PARTIAL) {
                // Hari ini hanya VOID yang jatuh ke sini. Ditulis sebagai "bukan UNPAID/
                // PARTIAL" alih-alih "== VOID" supaya status baru yang kelak ditambahkan
                // tertahan secara bawaan, bukan diam-diam ikut dibayar.
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Invoice " + invoice.getDocNo() + " berstatus " + invoice.getStatus()
                                + ", tidak bisa menerima pembayaran");
            }
        }
        return invoices;
    }

    /**
     * Membagi {@code total} ke {@code invoices} — tagihan TERTUA lebih dulu (§8.5).
     *
     * <p>Urutannya {@code issuedAt} menaik dengan {@code docNo} sebagai pemecah seri: dua
     * invoice yang terbit pada mikrodetik yang sama akan bertukar tempat antar panggilan
     * bila urutannya tak ditentukan penuh, dan pembagian uang yang berbeda-beda untuk
     * masukan yang sama adalah hal terakhir yang boleh terjadi di jalur ini.</p>
     *
     * <p>Invoice yang tidak kebagian (uangnya habis di tagihan yang lebih tua) TIDAK
     * menghasilkan baris alokasi — {@code allocated_amount > 0} ditegakkan CHECK, dan
     * baris nol juga akan membuat kuitansi mengaku menyentuh tagihan yang sebenarnya tak
     * berubah sama sekali.</p>
     *
     * <p>Sisa uang mustahil tertinggal di akhir: {@code total} sudah dijamin ≤ Σ sisa
     * tagihan oleh pemanggil.</p>
     */
    private List<ReceiptInvoiceAllocation> allocateFifo(Receipt receipt, List<Invoice> invoices,
                                                        long total) {
        List<Invoice> oldestFirst = invoices.stream()
                .sorted(Comparator.comparing(Invoice::getIssuedAt)
                        .thenComparing(Invoice::getDocNo))
                .toList();

        List<ReceiptInvoiceAllocation> allocations = new ArrayList<>();
        long remaining = total;
        for (Invoice invoice : oldestFirst) {
            if (remaining <= 0) {
                break;
            }
            long allocated = Math.min(remaining, invoice.getTotalAmount() - invoice.getPaidAmount());
            if (allocated <= 0) {
                continue;
            }
            invoice.setPaidAmount(invoice.getPaidAmount() + allocated);
            applyPaymentStatus(invoice);

            ReceiptInvoiceAllocation allocation = new ReceiptInvoiceAllocation();
            allocation.setReceipt(receipt);
            allocation.setInvoice(invoice);
            allocation.setAllocatedAmount(allocated);
            allocations.add(allocation);

            remaining -= allocated;
        }
        return allocations;
    }

    /**
     * Menurunkan status invoice dari {@code paidAmount}-nya — SATU-SATUNYA tempat aturan
     * ini ditulis, dipakai jalur catat MAUPUN jalur void.
     *
     * <p>Disengaja begitu: kedua jalur menggerakkan angka yang sama ke arah berlawanan,
     * dan dua salinan aturan akan menyimpang pada kasus yang paling jarang diuji —
     * pembayaran yang PERSIS melunasi, lalu dibatalkan. Yang menyimpang di situ bukan
     * angka melainkan STATUS, dan status itulah yang dibaca daftar piutang.</p>
     *
     * <p>Invoice {@code VOID} tidak disentuh. Menghitung ulang statusnya dari
     * {@code paidAmount} akan menghidupkannya kembali jadi {@code UNPAID} — invoice yang
     * sudah dibatalkan muncul lagi sebagai tagihan yang harus ditagih.</p>
     */
    private static void applyPaymentStatus(Invoice invoice) {
        if (invoice.getStatus() == InvoiceStatus.VOID) {
            return;
        }
        long paid = invoice.getPaidAmount();
        if (paid <= 0) {
            invoice.setStatus(InvoiceStatus.UNPAID);
        } else if (paid >= invoice.getTotalAmount()) {
            invoice.setStatus(InvoiceStatus.PAID);
        } else {
            invoice.setStatus(InvoiceStatus.PARTIAL);
        }
    }

    /**
     * Response dalam bentuk yang sama persis dengan {@code GET /receipts} — perakitannya
     * memang milik {@link ReceiptAssembler}, bukan disalin ke sini.
     *
     * <p>Invoice-nya diambil dari objek yang BARU diubah di transaksi ini, bukan dibaca
     * ulang: {@code allocations[].invoiceStatus} harus menyatakan keadaan SESUDAH
     * pembayaran/pembatalan diperhitungkan, dan itulah yang paling ingin dilihat pemanggil
     * begitu tombolnya ditekan.</p>
     */
    private ReceiptResponse assemble(Receipt receipt,
                                     List<ReceiptInvoiceAllocation> allocations,
                                     Collection<Invoice> touchedInvoices) {
        Map<UUID, Invoice> invoicesById = touchedInvoices.stream()
                .collect(Collectors.toMap(Invoice::getId, Function.identity()));

        Map<UUID, String> userNames = labeler.userNames(
                Stream.of(receipt.getReceivedByUserId(), receipt.getVoidedByUserId())
                        .filter(Objects::nonNull)
                        .collect(Collectors.toSet()));

        // Bukti transfer dibaca ulang, bukan diasumsikan kosong: jalur void berlaku untuk
        // SEMUA kuitansi, termasuk kuitansi lapangan yang punya fotonya. (Kuitansi kantor
        // memang tak pernah punya — T-13, backend belum menyimpan berkas apa pun.)
        return ReceiptAssembler.toResponse(receipt,
                labeler.outletName(receipt.getOutletId()),
                userNames, invoicesById, allocations,
                evidenceRepository.findByReceiptIdIn(List.of(receipt.getId())));
    }
}
