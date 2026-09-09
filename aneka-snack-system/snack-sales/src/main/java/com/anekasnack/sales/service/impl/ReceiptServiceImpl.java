package com.anekasnack.sales.service.impl;

import com.anekasnack.common.event.AuditLogPublisher;
import com.anekasnack.common.event.AuditSnapshot;
import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.CommonErrorCode;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.entity.ReceiptEvidence;
import com.anekasnack.sales.entity.ReceiptInvoiceAllocation;
import com.anekasnack.sales.entity.ReceiptStatus;
import com.anekasnack.sales.model.CreateOfficeReceiptRequest;
import com.anekasnack.sales.model.CreateReceiptRequest;
import com.anekasnack.sales.model.ReceiptResponse;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.ReceiptAllocationRepository;
import com.anekasnack.sales.repository.ReceiptEvidenceRepository;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.service.ReceiptService;
import com.anekasnack.sales.service.support.ReceiptAssembler;
import com.anekasnack.sales.service.support.SalesLabeler;
import com.anekasnack.sales.service.support.VisitGuard;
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
 * Sisi TULIS kuitansi: catat pembayaran lapangan (§8.5), catat pembayaran kantor (§8.5a),
 * &amp; batalkan pembayaran (§8.8).
 *
 * <p><b>Ketiga jalur berbagi ALOKASI, bukan pagar.</b> {@link #allocateFifo} dan
 * {@link #applyPaymentStatus} ditulis SEKALI dan dipakai bersama — dua salinan aturan uang
 * akan menyimpang tepat pada kasus yang paling jarang diuji, yaitu pembayaran yang PERSIS
 * melunasi lalu dibatalkan. Yang berbeda-beda justru PAGARnya: jalur lapangan menuntut trip
 * berjalan dan foto bukti transfer, jalur kantor sengaja tidak.</p>
 *
 * <p>Ketiga jalur menyentuh TIGA tabel sekaligus — {@code receipts},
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

    private final AuditLogPublisher auditLogPublisher;
    private final ReceiptRepository receiptRepository;
    private final ReceiptAllocationRepository allocationRepository;
    private final ReceiptEvidenceRepository evidenceRepository;
    private final InvoiceRepository invoiceRepository;
    private final DocumentNumberClient documentNumberClient;
    private final FileStorageClient fileStorageClient;
    private final VisitGuard visitGuard;
    private final SalesLabeler labeler;

    /**
     * Kuitansi LAPANGAN (§8.5) — sales menagih di dalam trip, dengan atau tanpa kunjungan.
     *
     * <p>Urutan pagarnya disengaja: yang paling murah dan paling sering gagal lebih dulu,
     * sehingga permintaan yang pasti ditolak tidak sempat menyentuh penyimpanan berkas
     * maupun tabel invoice.</p>
     */
    @Override
    @Transactional
    public ReceiptResponse createFieldReceipt(CreateReceiptRequest request, UUID salesUserId) {
        visitGuard.requireOwnActiveTrip(request.tripId(), salesUserId,
                "pembayaran tidak bisa dicatat");
        /*
         * Kunjungan hanya diperiksa bila DISEBUT. Kuitansi tanpa kunjungan adalah bentuk yang
         * sah di jalur ini (J12) — sales menyapu piutang lama lewat menu pembayaran, tanpa
         * singgah resmi — jadi ketiadaannya bukan data yang kurang lengkap. Yang tidak boleh
         * adalah kunjungan yang DISEBUT tapi sudah ditutup, milik orang lain, atau milik
         * outlet yang berbeda dari yang membayar.
         */
        Activity activity = request.activityId() == null ? null
                : visitGuard.requireOpenActivity(request.activityId(), request.outletId(),
                        salesUserId);
        /*
         * Kunjungan harus milik trip yang SAMA. Kunjungan trip lama yang tak pernah ditutup
         * masih berstatus STARTED dan lolos pagar di atas; menempelkan kuitansi hari ini
         * padanya membuat muatan sinkron trip berjalan kehilangan barisnya — muatan itu
         * disaring per trip — sehingga pembayaran yang benar-benar terjadi tak pernah sampai
         * kembali ke perangkat mana pun.
         */
        if (activity != null && !request.tripId().equals(activity.getTripId())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunjungan ini milik trip lain; pembayarannya tidak bisa dicatat di trip ini");
        }

        boolean walkIn = activity != null && activity.getKind() == ActivityKind.WALK_IN;
        requireOutletMatchesKind(request.outletId(), walkIn);

        UUID id = request.id() == null ? UUID.randomUUID() : request.id();
        if (receiptRepository.existsById(id)) {
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "Kuitansi dengan id " + id + " sudah ada");
        }

        /*
         * Bukti transfer WAJIB di jalur ini, berbeda dari jalur kantor (D5). Uang lapangan
         * berpindah tangan tanpa saksi lalu ikut rekonsiliasi setoran; `transferRef` saja
         * adalah angka yang diketik sendiri oleh orang yang menerima uangnya.
         */
        long total = requireValidAmounts(request.cashAmount(), request.transferAmount(),
                request.transferRef(), request.evidenceUrls(), true);
        // Bahwa URL-nya benar-benar terbit dari presign milik TRIP INI — tanpa ini kolom
        // bukti hanyalah teks bebas yang bisa menunjuk server siapa pun (§17.2).
        fileStorageClient.validateUrls(FileKind.RECEIPT, request.tripId(), request.evidenceUrls());

        List<Invoice> invoices = loadSelectedInvoices(request.outletId(),
                request.selectedInvoiceIds());
        requireWithinOutstanding(total, invoices);
        if (walkIn) {
            requireWalkInSettledInFull(total, invoices, activity);
        }

        Receipt receipt = new Receipt();
        receipt.setId(id);
        receipt.setDocNo(documentNumberClient.next(DOC_PREFIX));
        receipt.setOutletId(request.outletId());
        receipt.setActivity(activity);
        receipt.setTripId(request.tripId());
        receipt.setWalkIn(walkIn);
        receipt.setTotalAmount(total);
        receipt.setCashAmount(request.cashAmount());
        receipt.setTransferAmount(request.transferAmount());
        receipt.setTransferRef(request.transferRef());
        receipt.setNotes(request.notes());
        receipt.setReceivedByUserId(salesUserId);
        receipt.setCreatedTz(request.createdTz());
        /*
         * Hasil `save()` yang DIPAKAI, bukan objek yang tadi dirakit — konsekuensi langsung
         * dari id yang ditetapkan klien (§3.1a). Spring Data melihat id tidak null,
         * menyimpulkan entity ini DETACHED, lalu memanggil `merge()`; yang dikembalikan
         * merge adalah salinan MANAGED yang baru. Anak yang menunjuk objek asli — di sini
         * alokasi DAN bukti transfer — ditolak `TransientPropertyValueException`, 500 tanpa
         * keterangan.
         */
        Receipt saved = receiptRepository.save(receipt);

        saveEvidences(saved, request.evidenceUrls());
        List<ReceiptInvoiceAllocation> allocations = allocateFifo(saved, invoices, total);
        invoiceRepository.saveAll(invoices);
        allocationRepository.saveAll(allocations);

        auditLogPublisher.publish("receipts", saved.getId(), "CREATE",
                null, auditSnapshot(saved), "Kuitansi " + saved.getDocNo()
                        + " dicatat di lapangan: " + total);
        log.info("Kuitansi lapangan {} dicatat: {} untuk {} invoice outlet {} (trip {}, kunjungan {})",
                saved.getDocNo(), total, allocations.size(), request.outletId(), request.tripId(),
                activity == null ? "-" : activity.getId());

        return assemble(saved, allocations, invoices);
    }

    @Override
    @Transactional
    public ReceiptResponse createOfficeReceipt(CreateOfficeReceiptRequest request,
                                               UUID receivedByUserId) {
        /*
         * Bukti unggahan TIDAK diwajibkan di sini, dan itu bukan kelonggaran yang terlupa:
         * owner mencatat transfer yang sudah masuk rekeningnya sendiri, dan `transferRef`
         * adalah jejak yang justru bisa dicocokkan ke mutasi bank. Yang menuntut foto adalah
         * uang yang berpindah tangan di lapangan.
         */
        long total = requireValidAmounts(request.cashAmount(), request.transferAmount(),
                request.transferRef(), null, false);

        List<Invoice> invoices = loadSelectedInvoices(request.outletId(),
                request.selectedInvoiceIds());
        requireWithinOutstanding(total, invoices);

        Receipt receipt = new Receipt();
        /*
         * Id ditetapkan DI SINI, tidak lagi oleh `@GeneratedValue` (25 Agu 2026): identifier
         * `Receipt` kini ASSIGNED demi jalur lapangan yang membawa UUID dari perangkat (J8).
         * Kuitansi KANTOR tak punya id kiriman — ia lahir online — jadi ia yang membuatkannya.
         */
        receipt.setId(UUID.randomUUID());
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
        /*
         * Hasil `save()` yang DIPAKAI, alasan yang sama persis dengan jalur lapangan di atas:
         * id-nya ditetapkan (baris `setId` di atas, bukan `@GeneratedValue`), jadi Spring Data
         * menyimpulkan entity ini DETACHED lalu memanggil `merge()` — dan yang MANAGED adalah
         * salinan yang dikembalikannya. Alokasi yang menunjuk objek asli ditolak
         * `TransientPropertyValueException`: 500 tanpa keterangan, dan hanya pada dokumen yang
         * punya baris anak — yaitu setiap kuitansi kantor, sebab alokasinya tak pernah kosong.
         */
        Receipt saved = receiptRepository.save(receipt);

        List<ReceiptInvoiceAllocation> allocations = allocateFifo(saved, invoices, total);
        invoiceRepository.saveAll(invoices);
        allocationRepository.saveAll(allocations);

        auditLogPublisher.publish("receipts", saved.getId(), "CREATE",
                null, auditSnapshot(saved), "Kuitansi " + saved.getDocNo()
                        + " dicatat di kantor: " + total);
        log.info("Kuitansi kantor {} dicatat: {} untuk {} invoice outlet {}",
                saved.getDocNo(), total, allocations.size(), request.outletId());

        return assemble(saved, allocations, invoices);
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

        // Potret DULU — entity dirty-checked; sesudah setter, before == after.
        Map<String, Object> before = auditSnapshot(receipt);
        receipt.setStatus(ReceiptStatus.VOID);
        receipt.setVoidedAt(LocalDateTime.now());
        receipt.setVoidedByUserId(voidedByUserId);
        receipt.setVoidReason(reason);
        receiptRepository.save(receipt);

        /*
         * VOID dipetakan ke DELETE, bukan UPDATE. Katalog aksi audit (CHECK constraint V014)
         * tak mengenal VOID, dan di antara lima yang ada, DELETE-lah yang paling dekat
         * maknanya bagi yang membaca: dokumennya berhenti berlaku. `after` null menegaskan
         * itu; keadaan barunya tetap terbaca di ringkasan.
         */
        auditLogPublisher.publish("receipts", receiptId, "DELETE",
                before, null, "Kuitansi " + receipt.getDocNo() + " dibatalkan: " + reason);
        log.info("Kuitansi {} dibatalkan oleh {}: {} alokasi dibalik",
                receipt.getDocNo(), voidedByUserId, allocations.size());

        return assemble(receipt, allocations, invoices.values());
    }

    /**
     * Nominal yang sah, dan totalnya. Dipakai KEDUA jalur catat — yang membedakan hanya
     * {@code evidenceRequired}.
     *
     * <p>Nol ditolak di sini, bukan diserahkan ke CHECK {@code total_amount > 0} di DDL:
     * pelanggaran CHECK sampai ke klien sebagai 500 tanpa keterangan apa pun. Penjaga ini
     * sekaligus menangkap luapan Long — dua nilai raksasa yang dijumlahkan berbalik jadi
     * negatif, dan negatif tetap tertahan di sini.</p>
     *
     * <p>{@code transferRef} diwajibkan dengan alasan yang sama: DDL sudah punya CHECK
     * {@code transfer_amount = 0 OR transfer_ref IS NOT NULL}, tapi galatnya 500. String
     * kosong ikut ditolak — ia lolos CHECK (bukan NULL) sementara maknanya sama saja: tidak
     * ada nomor yang bisa dicocokkan ke mutasi rekening.</p>
     */
    private static long requireValidAmounts(long cashAmount, long transferAmount,
                                            String transferRef, List<String> evidenceUrls,
                                            boolean evidenceRequired) {
        long total = cashAmount + transferAmount;
        if (total <= 0) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "cashAmount + transferAmount harus lebih besar dari 0");
        }
        if (transferAmount > 0 && (transferRef == null || transferRef.isBlank())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "transferRef wajib diisi bila transferAmount lebih besar dari 0");
        }
        if (evidenceRequired && transferAmount > 0
                && (evidenceUrls == null || evidenceUrls.isEmpty())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Foto bukti transfer wajib dilampirkan bila ada transfer");
        }
        return total;
    }

    /**
     * {@code outletId} yang KONSISTEN dengan jenis kunjungannya (26 Agu 2026).
     *
     * <p>Tagihan walk-in tak beroutlet ({@code invoices.outlet_id} null), jadi kuitansinya pun
     * tidak boleh mengaku milik sebuah toko — {@link #loadSelectedInvoices} mencocokkan
     * keduanya, dan yang mengaku beroutlet akan ditolak sebagai "bukan milik outlet ini" pada
     * uang yang jelas-jelas sudah diterima. Sebaliknya penerimaan dari outlet WAJIB
     * menyebutnya: tanpa itu ia diam-diam berubah menjadi pembayaran walk-in, dan
     * pencocokannya dengan tagihan toko yang benar tak pernah terjadi.</p>
     */
    private static void requireOutletMatchesKind(UUID outletId, boolean walkIn) {
        if (walkIn && outletId != null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Kunjungan ini penjualan walk-in; kuitansinya tidak menempel pada outlet "
                            + "mana pun");
        }
        if (!walkIn && outletId == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Penerimaan dari outlet wajib menyebut outletId");
        }
    }

    /**
     * Walk-in wajib dibayar LUNAS sekaligus (W8, 26 Agu 2026).
     *
     * <p><b>Dua hal dijaga di sini, dan keduanya perlu.</b></p>
     *
     * <ol>
     *   <li><b>Tagihannya harus milik kunjungan INI.</b> Seluruh tagihan walk-in ber-{@code
     *       outlet_id} null, sehingga pencocokan outlet di {@link #loadSelectedInvoices}
     *       meloloskan tagihan walk-in mana pun — termasuk milik penjualan lain di trip yang
     *       sama. Uangnya lalu menutup penjualan yang salah, dan yang benar tertinggal
     *       menunggak tanpa ada yang menagihnya lagi: pembelinya sudah pergi.</li>
     *   <li><b>Tidak boleh dicicil.</b> Piutang melekat pada outlet; pembeli perorangan tidak
     *       meninggalkan alamat untuk didatangi lagi, jadi sisa yang tak terbayar di sini
     *       adalah uang yang tak akan pernah tertagih oleh siapa pun. Yang di atas sudah
     *       menjamin {@code total ≤ Σ sisa}; yang dituntut di sini adalah SAMA DENGAN.</li>
     * </ol>
     */
    private static void requireWalkInSettledInFull(long total, List<Invoice> invoices,
                                                   Activity activity) {
        for (Invoice invoice : invoices) {
            Activity milik = invoice.getQuotation() == null ? null
                    : invoice.getQuotation().getActivity();
            if (milik == null || !activity.getId().equals(milik.getId())) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Tagihan " + invoice.getDocNo() + " bukan milik penjualan walk-in ini");
            }
        }

        long outstanding = invoices.stream()
                .mapToLong(invoice -> invoice.getTotalAmount() - invoice.getPaidAmount())
                .sum();
        if (total != outstanding) {
            throw new BusinessException(ErrorCode.WALK_IN_PAYMENT_MISMATCH,
                    "Penjualan walk-in wajib dibayar lunas sekaligus. Sisa tagihan "
                            + outstanding + ", yang diterima " + total);
        }
    }

    /**
     * Kelebihan bayar DITOLAK, tidak disimpan sebagai saldo.
     *
     * <p>Tempat menampungnya memang tidak ada lagi — {@code customer_credit_balances}
     * dicabut 14 Agu 2026 — jadi menerima kelebihannya berarti uang yang masuk database
     * tanpa tagihan yang ditutupnya, dan tanpa layar mana pun yang bisa menunjukkannya
     * kembali.</p>
     */
    private static void requireWithinOutstanding(long total, List<Invoice> invoices) {
        long outstanding = invoices.stream()
                .mapToLong(invoice -> invoice.getTotalAmount() - invoice.getPaidAmount())
                .sum();
        if (total > outstanding) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Jumlah pembayaran (" + total + ") melebihi sisa tagihan invoice terpilih ("
                            + outstanding + ")");
        }
    }

    /**
     * Baris bukti transfer, satu per URL.
     *
     * <p>Kuitansi TUNAI tidak pernah punya baris di sini, dan itu bukan data yang kurang
     * lengkap: tidak ada yang bisa difoto. {@code evidenceType} tetap
     * {@code TRANSFER_PROOF} — nilai kedua belum punya pembacanya.</p>
     */
    private void saveEvidences(Receipt receipt, List<String> urls) {
        if (urls == null || urls.isEmpty()) {
            return;
        }
        List<ReceiptEvidence> rows = urls.stream().map(url -> {
            ReceiptEvidence evidence = new ReceiptEvidence();
            evidence.setReceipt(receipt);
            evidence.setEvidenceUrl(url);
            return evidence;
        }).toList();
        evidenceRepository.saveAll(rows);
    }

    /**
     * Invoice terpilih, sudah divalidasi: ada, milik outlet yang disebut, dan masih
     * beredar.
     *
     * <p>Id ganda dibuang lebih dulu. Dibiarkan lolos, produk yang sama teralokasi dua
     * kali dan {@code UNIQUE (receipt_id, invoice_id)} menggagalkan seluruh permintaan
     * sebagai 500 — sementara maksud pemanggilnya jelas dan tidak berubah oleh
     * pengulangan itu.</p>
     *
     * <p>Menerima {@code outletId} + daftar id, bukan salah satu request record: kedua
     * jalur catat menegakkan aturan yang sama persis, dan aturan kepemilikan invoice yang
     * disalin akan menyimpang tepat di jalur yang lebih jarang dipakai.</p>
     */
    private List<Invoice> loadSelectedInvoices(UUID outletId, List<UUID> selectedInvoiceIds) {
        Set<UUID> selectedIds = new LinkedHashSet<>(selectedInvoiceIds);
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
             * `Objects.equals`, bukan `.equals()`, karena invoice WALK-IN ber-`outlet_id`
             * NULL — dan sejak 26 Agu 2026 itu bukan lagi sekadar penjaga: kuitansi walk-in
             * memang datang ber-`outletId` null, dan null == null itulah yang meloloskannya.
             * Jalur KANTOR tetap tertahan seperti dulu (`outletId`-nya wajib terisi), dan itu
             * benar — walk-in dibayar di tempat, tak pernah jadi piutang kantor.
             *
             * Yang TIDAK bisa dijawab pencocokan ini: tagihan walk-in milik penjualan LAIN,
             * yang `outlet_id`-nya sama-sama null. Itu pekerjaan
             * `requireWalkInSettledInFull`.
             */
            if (!Objects.equals(outletId, invoice.getOutletId())) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Invoice " + invoice.getDocNo() + " bukan milik outlet " + outletId);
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
    /**
     * Potret kuitansi untuk jejak audit (FR-AUDIT-01).
     *
     * <p>{@code docNo} ikut di dalamnya, bukan hanya id: nomor itulah yang tercetak dan
     * dibacakan ke pemilik toko, jadi ia yang dicari orang saat menyelesaikan sengketa —
     * dan UUID kuitansi tidak pernah muncul di kertas mana pun.
     */
    private Map<String, Object> auditSnapshot(Receipt receipt) {
        return AuditSnapshot.of()
                .put("docNo", receipt.getDocNo())
                .put("outletId", receipt.getOutletId())
                .put("totalAmount", receipt.getTotalAmount())
                .put("cashAmount", receipt.getCashAmount())
                .put("transferAmount", receipt.getTransferAmount())
                .put("transferRef", receipt.getTransferRef())
                .put("status", receipt.getStatus() == null ? null : receipt.getStatus().name())
                .put("receivedAt", receipt.getReceivedAt() == null
                        ? null : receipt.getReceivedAt().toString())
                .build();
    }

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
