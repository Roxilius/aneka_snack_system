package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.entity.ActivityStockReturn;
import com.anekasnack.sales.entity.FocItem;
import com.anekasnack.sales.entity.FocTransaction;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.Quotation;
import com.anekasnack.sales.entity.QuotationItem;
import com.anekasnack.sales.entity.QuotationStatus;
import com.anekasnack.sales.entity.Receipt;
import com.anekasnack.sales.entity.ReceiptInvoiceAllocation;
import com.anekasnack.sales.entity.ReceiptStatus;
import com.anekasnack.sales.entity.Swap;
import com.anekasnack.sales.entity.SwapItem;
import com.anekasnack.sales.model.CancelActivityRequest;
import com.anekasnack.sales.model.CancelActivityResponse;
import com.anekasnack.sales.repository.ActivityRepository;
import com.anekasnack.sales.repository.ActivityStockReturnRepository;
import com.anekasnack.sales.repository.FocItemRepository;
import com.anekasnack.sales.repository.FocTransactionRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.QuotationItemRepository;
import com.anekasnack.sales.repository.QuotationRepository;
import com.anekasnack.sales.repository.ReceiptAllocationRepository;
import com.anekasnack.sales.repository.ReceiptRepository;
import com.anekasnack.sales.repository.SwapItemRepository;
import com.anekasnack.sales.repository.SwapRepository;
import com.anekasnack.sales.service.ActivityCancelService;
import com.anekasnack.sales.service.ReceiptService;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.trip.client.TripClient;
import com.anekasnack.trip.client.TripClientResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Pembatalan kunjungan (§7.4, UC-S-08).
 *
 * <p><b>Pembalikan stok memakai {@code move} satu per satu, bukan {@code moveAll}.</b> Ini
 * satu-satunya jalur di modul sales yang menyimpang dari pola itu, dan sebabnya bukan
 * kelalaian: atomisitas yang dibeli {@code moveAll} sudah disediakan {@code @Transactional} di
 * sini, sedangkan yang DIBUTUHKAN jalur ini adalah mengetahui perintah MANA yang ditolak —
 * {@code STOCK_INSUFFICIENT} tidak menyebut produknya, dan pesan "stok tidak cukup" pada aksi
 * yang menurut sales justru mengembalikan barang terbaca terbalik.
 *
 * <p><b>Urutannya MUNDUR menurut waktu kejadian</b> — FOC, slip, swap, lalu balance. Slip
 * mengisi rak outlet sementara balance menarik barang dari rak ke van; membalik slip lebih
 * dulu berarti menagih saldo rak yang justru baru akan dikembalikan oleh pembalikan balance.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ActivityCancelServiceImpl implements ActivityCancelService {

    private final ActivityRepository activityRepository;
    private final QuotationRepository quotationRepository;
    private final QuotationItemRepository quotationItemRepository;
    private final InvoiceRepository invoiceRepository;
    private final ReceiptRepository receiptRepository;
    private final ReceiptAllocationRepository allocationRepository;
    private final ReceiptService receiptService;
    private final FocTransactionRepository focRepository;
    private final FocItemRepository focItemRepository;
    private final SwapRepository swapRepository;
    private final SwapItemRepository swapItemRepository;
    private final ActivityStockReturnRepository stockReturnRepository;
    private final StockClient stockClient;
    private final TripClient tripClient;
    private final OutletClient outletClient;
    private final ProductClient productClient;

    @Override
    @Transactional
    public CancelActivityResponse cancel(UUID activityId, CancelActivityRequest request,
                                         UUID actorId, boolean canCancelAnyones) {
        Activity activity = requireCancelableActivity(activityId, actorId, canCancelAnyones);
        String reason = request.reason();

        List<Quotation> ownQuotations = quotationRepository.findByActivityId(activityId);
        List<ActivityStockReturn> returns = stockReturnRepository
                .findByActivityIdIn(List.of(activityId)).stream()
                .filter(row -> row.getCanceledAt() == null)
                .toList();
        List<Swap> swaps = swapRepository.findByActivityId(activityId).stream()
                .filter(swap -> swap.getCanceledAt() == null)
                .toList();
        List<FocTransaction> focs = focRepository.findByActivityId(activityId).stream()
                .filter(foc -> foc.getCanceledAt() == null)
                .toList();
        Set<Invoice> invoices = invoicesOf(activityId, ownQuotations);

        // Pagar E1 berjalan SEBELUM satu baris pun ditulis: kiriman yang tertahan tidak boleh
        // meninggalkan separuh pembatalan di belakangnya.
        voidReceiptsOrReject(activityId, invoices, reason, actorId);

        reverseStock(activity, ownQuotations, returns, swaps, focs, actorId);

        LocalDateTime canceledAt = LocalDateTime.now();
        reopenBalancedQuotations(activityId, returns);
        markDocumentsCanceled(ownQuotations, invoices, returns, swaps, focs, canceledAt, reason,
                actorId);

        activity.setStatus(ActivityStatus.CANCELED);
        activity.setCanceledAt(canceledAt);
        activity.setCancelReason(reason);
        activityRepository.save(activity);

        log.info("Kunjungan {} dibatalkan oleh {}: {} slip, {} tagihan, {} baris balance, "
                        + "{} swap, {} FOC — alasan: {}",
                activityId, actorId, ownQuotations.size(), invoices.size(), returns.size(),
                swaps.size(), focs.size(), reason);

        return new CancelActivityResponse(activity.getId(), activity.getStatus(), canceledAt);
    }

    /* ─────────────────────────────────────────────────────────────────── pagar ── */

    /**
     * Kunjungan yang masih boleh dibatalkan.
     *
     * <p><b>Sengaja bukan {@code VisitGuard.requireOpenActivity}</b>, walau tiga dari empat
     * syaratnya sama. Yang berbeda justru yang menentukan: guard itu menolak kunjungan
     * ber-{@code serviceType = CLOSED} karena ia tak boleh punya TRANSAKSI — sedangkan
     * kunjungan toko-tutup yang dicatat pada outlet yang keliru justru wajib bisa dibatalkan,
     * dan ia tak punya jalan koreksi lain. Guard itu juga tak mengenal owner.</p>
     *
     * <p>Kunjungan milik sales lain dijawab "tidak ditemukan", bukan "ada tapi bukan milikmu":
     * alasan yang sama dengan {@code VisitGuard}.</p>
     */
    private Activity requireCancelableActivity(UUID activityId, UUID actorId,
                                               boolean canCancelAnyones) {
        Activity activity = activityRepository.findById(activityId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Kunjungan " + activityId + " tidak ditemukan"));
        if (!canCancelAnyones && !actorId.equals(activity.getSalesUserId())) {
            throw new ResourceNotFoundException("Kunjungan " + activityId + " tidak ditemukan");
        }
        if (activity.getStatus() == ActivityStatus.CANCELED) {
            throw new BusinessException(ErrorCode.ACTIVITY_ALREADY_COMPLETED,
                    "Kunjungan ini sudah dibatalkan sebelumnya");
        }
        if (activity.getStatus() != ActivityStatus.STARTED) {
            // E2: yang sudah tuntas dikoreksi lewat swap (barang) atau void kuitansi (uang).
            throw new BusinessException(ErrorCode.ACTIVITY_ALREADY_COMPLETED,
                    "Kunjungan sudah ditutup; koreksinya lewat tukar barang atau pembatalan "
                            + "kuitansi, bukan pembatalan kunjungan");
        }
        return activity;
    }

    /**
     * Tagihan milik kunjungan ini — DUA sumber, dan yang kedua yang mudah terlupa.
     *
     * <p>Lewat slipnya: tagihan direct sale yang lahir bersama slip di kunjungan ini. Lewat
     * {@code invoices.activity_id}: tagihan yang DITERBITKAN balance di kunjungan ini atas
     * slip konsinyasi milik kunjungan LAIN — lewat rantai quotation ia terbaca milik kunjungan
     * itu, padahal angkanya lahir dari perhitungan yang barusan dibatalkan.</p>
     *
     * <p>{@code LinkedHashSet} atas ID: kedua sumber beririsan pada jalur direct sale, dan
     * {@code Invoice} tidak meng-override {@code equals}.</p>
     */
    private Set<Invoice> invoicesOf(UUID activityId, List<Quotation> ownQuotations) {
        Map<UUID, Invoice> merged = new LinkedHashMap<>();
        if (!ownQuotations.isEmpty()) {
            invoiceRepository.findByQuotationIdIn(ids(ownQuotations, Quotation::getId))
                    .forEach(invoice -> merged.put(invoice.getId(), invoice));
        }
        invoiceRepository.findByActivityId(activityId)
                .forEach(invoice -> merged.put(invoice.getId(), invoice));
        return new LinkedHashSet<>(merged.values());
    }

    /**
     * Pagar E1 — kuitansi yang alokasinya juga menyentuh tagihan di LUAR kunjungan ini
     * MENAHAN pembatalan; yang alokasinya tertutup di dalamnya di-void.
     *
     * <p><b>Kuitansi tidak boleh dipotong menurut kunjungan.</b> Satu kuitansi bisa melunasi
     * tagihan dari beberapa kunjungan dan beberapa trip; membatalkan sepotong menyisakan
     * {@code totalAmount} yang lebih besar daripada jumlah alokasinya — uang yang fisiknya
     * diterima tapi tak tercatat menempel ke mana pun. Jalan keluarnya
     * {@code POST /receipts/{id}/void} oleh owner (§8.8), dan sesudah itu pagar ini padam.</p>
     *
     * <p>Kuitansi ber-{@code activity_id} kunjungan ini IKUT dibatalkan walau tak punya satu
     * pun alokasi: uang yang diterima di dalam kunjungan yang dinyatakan tidak terjadi tak
     * punya dokumen yang menaunginya.</p>
     *
     * <p>Yang sudah {@code VOID} dilewati, bukan dilempar — {@code voidReceipt} menolak void
     * ganda ({@code RECEIPT_ALREADY_VOID}), dan kuitansi yang memang sudah dibatalkan owner
     * bukan penghalang apa pun.</p>
     */
    private void voidReceiptsOrReject(UUID activityId, Collection<Invoice> invoices,
                                      String reason, UUID actorId) {
        Set<UUID> invoiceIds = ids(invoices, Invoice::getId);
        Map<UUID, Receipt> candidates = new LinkedHashMap<>();
        // Kuitansi kantor yang melunasi tagihan kunjungan ini ber-`activity_id` null, jadi ia
        // HANYA terjangkau lewat alokasinya. `getReceipt()` di sini masih proxy — yang dibaca
        // baru id-nya, yang tak menuntut pemuatan.
        if (!invoiceIds.isEmpty()) {
            Set<UUID> receiptIds = allocationRepository.findByInvoiceIdIn(invoiceIds).stream()
                    .map(allocation -> allocation.getReceipt().getId())
                    .collect(Collectors.toCollection(LinkedHashSet::new));
            // Dimuat BATCH: `getStatus()`/`getDocNo()` di perulangan bawah menginisialisasi
            // proxy-nya satu per satu, yakni satu SELECT per kuitansi.
            receiptRepository.findAllById(receiptIds)
                    .forEach(receipt -> candidates.put(receipt.getId(), receipt));
        }
        // Kuitansi lapangan boleh dicatat tanpa alokasi apa pun; uang yang diterima di dalam
        // kunjungan yang dinyatakan tidak terjadi tak punya dokumen yang menaunginya.
        receiptRepository.findByActivityId(activityId)
                .forEach(receipt -> candidates.put(receipt.getId(), receipt));

        if (candidates.isEmpty()) {
            return;
        }
        // Seluruh alokasi kandidat sekaligus, sebab pertanyaan pagarnya bukan lagi "siapa yang
        // menyentuh tagihan ini" melainkan "apakah kuitansi ini juga menyentuh tagihan LAIN".
        Map<UUID, List<ReceiptInvoiceAllocation>> byReceipt = allocationRepository
                .findByReceiptIdIn(candidates.keySet()).stream()
                .collect(Collectors.groupingBy(allocation -> allocation.getReceipt().getId()));

        for (Receipt receipt : candidates.values()) {
            if (receipt.getStatus() == ReceiptStatus.VOID) {
                continue;
            }
            boolean spansOutside = byReceipt.getOrDefault(receipt.getId(), List.of()).stream()
                    .anyMatch(allocation -> !invoiceIds.contains(allocation.getInvoice().getId()));
            if (spansOutside) {
                throw new BusinessException(ErrorCode.RECEIPT_SPANS_OTHER_INVOICES,
                        "Kuitansi " + receipt.getDocNo() + " juga melunasi tagihan di luar "
                                + "kunjungan ini; batalkan kuitansi itu lebih dulu lewat kantor");
            }
        }
        for (Receipt receipt : candidates.values()) {
            if (receipt.getStatus() == ReceiptStatus.VOID) {
                continue;
            }
            // Lewat service, bukan disalin: pembalikan `paid_amount` beserta penjepitan ke nol
            // dan penyetelan ulang UNPAID/PARTIAL/PAID hidup di satu tempat saja.
            receiptService.voidReceipt(receipt.getId(), "Pembatalan kunjungan: " + reason, actorId);
        }
    }

    /* ──────────────────────────────────────────────────────────────────── stok ── */

    /**
     * Membalik seluruh gerakan stok kunjungan ini, dalam urutan MUNDUR menurut kejadiannya.
     *
     * <p>Rantai kunjungan berjalan balance → swap → slip → bayar → checkout, jadi
     * pembalikannya FOC → slip → swap → balance. Yang membuat urutan itu penting: slip
     * MENGISI rak outlet sedangkan balance MENARIK barang dari rak ke van, sehingga membalik
     * slip lebih dulu (rak → van) menagih saldo rak yang justru baru akan dikembalikan oleh
     * pembalikan balance sesudahnya.</p>
     */
    private void reverseStock(Activity activity, List<Quotation> ownQuotations,
                              List<ActivityStockReturn> returns, List<Swap> swaps,
                              List<FocTransaction> focs, UUID actorId) {
        List<StockClient.MoveCommand> moves = new ArrayList<>();
        UUID vanLocationId = vanOf(activity);
        UUID outletLocationId = outletLocationOf(activity);

        appendFocReversal(moves, activity, focs, vanLocationId, actorId);
        appendQuotationReversal(moves, activity, ownQuotations, vanLocationId, outletLocationId,
                actorId);
        appendSwapReversal(moves, activity, swaps, vanLocationId, actorId);
        appendBalanceReversal(moves, activity, returns, vanLocationId, outletLocationId, actorId);

        applyOrExplain(moves);
    }

    /** Barang gratis MASUK kembali ke van — kebalikan {@code OUT} van → ∅ milik checkout. */
    private void appendFocReversal(List<StockClient.MoveCommand> moves, Activity activity,
                                   List<FocTransaction> focs, UUID vanLocationId, UUID actorId) {
        if (focs.isEmpty()) {
            return;
        }
        for (FocItem item : focItemRepository.findByFocTransactionIdIn(ids(focs, FocTransaction::getId))) {
            moves.add(move(activity, item.getProductId(), null, vanLocationId, item.getQty(),
                    StockCondition.GOOD, StockMovementType.IN, actorId));
        }
    }

    /**
     * Slip DITARIK kembali: dari rak outlet ke van (slip outlet), atau masuk lagi ke van dari
     * luar ledger (walk-in, yang aslinya {@code OUT} van → ∅ sebab pembeli membawa barangnya
     * pulang saat itu juga).
     */
    private void appendQuotationReversal(List<StockClient.MoveCommand> moves, Activity activity,
                                         List<Quotation> quotations, UUID vanLocationId,
                                         UUID outletLocationId, UUID actorId) {
        List<Quotation> live = quotations.stream()
                .filter(quotation -> quotation.getStatus() != QuotationStatus.VOID)
                .toList();
        if (live.isEmpty()) {
            return;
        }
        Map<UUID, Quotation> byId = live.stream()
                .collect(Collectors.toMap(Quotation::getId, Function.identity()));
        for (QuotationItem item : quotationItemRepository
                .findByQuotationIdIn(ids(live, Quotation::getId))) {
            Quotation quotation = byId.get(item.getQuotation().getId());
            if (quotation.isWalkIn()) {
                moves.add(move(activity, item.getProductId(), null, vanLocationId, item.getQty(),
                        StockCondition.GOOD, StockMovementType.IN, actorId));
            } else {
                moves.add(move(activity, item.getProductId(), outletLocationId, vanLocationId,
                        item.getQty(), StockCondition.GOOD, StockMovementType.TRANSFER, actorId));
            }
        }
    }

    /**
     * Sepasang gerakan swap dibalik: barang lama KELUAR van lagi, penggantinya MASUK van.
     *
     * <p>Keduanya menyentuh van dan tak satu pun menyentuh lokasi outlet — sama dengan
     * dokumen aslinya (J19 dicabut). Kondisi barang lama diambil dari baris swap-nya; sisi
     * pengganti selalu {@code GOOD}.</p>
     */
    private void appendSwapReversal(List<StockClient.MoveCommand> moves, Activity activity,
                                    List<Swap> swaps, UUID vanLocationId, UUID actorId) {
        if (swaps.isEmpty()) {
            return;
        }
        for (SwapItem item : swapItemRepository.findBySwapIdIn(ids(swaps, Swap::getId))) {
            moves.add(move(activity, item.getProductId(), vanLocationId, null, item.getQty(),
                    item.getReturnedCondition(), StockMovementType.OUT, actorId));
            moves.add(move(activity, item.getProductId(), null, vanLocationId, item.getQty(),
                    StockCondition.GOOD, StockMovementType.IN, actorId));
        }
    }

    /**
     * Balance stock dibalik seutuhnya: retur pulang ke rak, turun kelas dikembalikan ke
     * {@code GOOD} di rak, dan yang sudah dinyatakan LAKU dimasukkan kembali ke rak.
     *
     * <p><b>Qty "yang laku" tidak tersimpan di mana pun</b> — {@code activity_stock_returns}
     * hanya mencatat yang KEMBALI. Ia dihitung ulang dengan rumus yang sama seperti saat
     * balance dicatat: {@code dikirim − (good + obbf + spoiled)}, dengan "dikirim" dari baris
     * slip yang ditutupnya. Baris balance yang slipnya tak lagi terbaca dilewati — ia tak
     * punya sisi kedua untuk dihitung, dan menebaknya nol akan meninggalkan barang laku di
     * luar ledger selamanya.</p>
     */
    private void appendBalanceReversal(List<StockClient.MoveCommand> moves, Activity activity,
                                       List<ActivityStockReturn> returns, UUID vanLocationId,
                                       UUID outletLocationId, UUID actorId) {
        if (returns.isEmpty()) {
            return;
        }
        Set<UUID> quotationIds = returns.stream()
                .map(ActivityStockReturn::getQuotationId)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Map<UUID, Map<UUID, Integer>> shippedQty = shippedQtyByQuotation(quotationIds);

        for (ActivityStockReturn row : returns) {
            UUID productId = row.getProductId();
            if (row.getQtyGood() > 0) {
                moves.add(move(activity, productId, vanLocationId, outletLocationId,
                        row.getQtyGood(), StockCondition.GOOD, StockMovementType.TRANSFER, actorId));
            }
            appendDowngradeReversal(moves, activity, productId, row.getQtyObbf(),
                    StockCondition.OBBF, vanLocationId, outletLocationId, actorId);
            appendDowngradeReversal(moves, activity, productId, row.getQtySpoiled(),
                    StockCondition.SPOILED, vanLocationId, outletLocationId, actorId);

            Integer shipped = shippedQty
                    .getOrDefault(row.getQuotationId(), Map.of())
                    .get(productId);
            if (shipped == null) {
                log.warn("Baris balance {} menunjuk slip/produk yang tak terbaca; qty laku "
                        + "tidak dibalik", row.getId());
                continue;
            }
            int sold = shipped - (row.getQtyGood() + row.getQtyObbf() + row.getQtySpoiled());
            if (sold > 0) {
                moves.add(move(activity, productId, null, outletLocationId, sold,
                        StockCondition.GOOD, StockMovementType.ADJUSTMENT, actorId));
            }
        }
    }

    /**
     * Turun kelas dibalik sebagai SEPASANG penyesuaian, cermin dari yang aslinya.
     *
     * <p>Barang berangkat {@code GOOD} dan pulang {@code OBBF}/{@code SPOILED}; satu movement
     * hanya membawa satu kondisi, jadi pembaliknya pun harus dua: yang rusak keluar dari van,
     * dan yang {@code GOOD} kembali berdiri di rak.</p>
     */
    private void appendDowngradeReversal(List<StockClient.MoveCommand> moves, Activity activity,
                                         UUID productId, int qty, StockCondition condition,
                                         UUID vanLocationId, UUID outletLocationId, UUID actorId) {
        if (qty <= 0) {
            return;
        }
        moves.add(move(activity, productId, vanLocationId, null, qty, condition,
                StockMovementType.ADJUSTMENT, actorId));
        moves.add(move(activity, productId, null, outletLocationId, qty, StockCondition.GOOD,
                StockMovementType.ADJUSTMENT, actorId));
    }

    /**
     * Menjalankan pembalikan, dan menerjemahkan penolakan saldo menjadi kalimat yang menyebut
     * PRODUKNYA.
     *
     * <p>Satu per satu, bukan {@code moveAll}: atomisitasnya sudah dijamin transaksi
     * pembungkus, dan yang dibutuhkan di sini adalah mengetahui perintah mana yang ditolak.
     * {@code STOCK_INSUFFICIENT} hanya menyebut jumlahnya, sehingga tanpa ini sales membaca
     * "stok tidak cukup" pada aksi yang menurutnya justru MENGEMBALIKAN barang.</p>
     */
    private void applyOrExplain(List<StockClient.MoveCommand> moves) {
        for (StockClient.MoveCommand command : moves) {
            try {
                stockClient.move(command);
            } catch (BusinessException e) {
                if (e.getCode() != ErrorCode.STOCK_INSUFFICIENT) {
                    throw e;
                }
                throw new BusinessException(ErrorCode.ACTIVITY_CANCEL_STOCK_MOVED,
                        productName(command.productId()) + " (" + command.qty() + " "
                                + command.condition() + ") sudah dipakai kunjungan lain, jadi "
                                + "pembatalan ini tidak bisa mengembalikannya. Teruskan "
                                + "kunjungannya, lalu koreksi lewat tukar barang atau "
                                + "pembatalan kuitansi.");
            }
        }
    }

    private String productName(UUID productId) {
        return productClient.getProduct(productId)
                .map(ProductClientResponse::name)
                .orElseGet(() -> "Produk " + productId);
    }

    private StockClient.MoveCommand move(Activity activity, UUID productId, UUID from, UUID to,
                                         int qty, StockCondition condition,
                                         StockMovementType type, UUID actorId) {
        return new StockClient.MoveCommand(productId, from, to, qty, condition, type,
                // refId menunjuk KUNJUNGANNYA, bukan dokumen anak yang dibalik: satu
                // pembatalan membalik beberapa dokumen sekaligus, dan yang dicari pembaca
                // riwayat adalah kejadian pembatalannya. docNo null — pembatalan tak
                // menerbitkan dokumen bernomor.
                StockMovementRef.ACTIVITY_CANCEL, activity.getId(), null, actorId, null,
                // Zona DIWARISI kunjungannya: server berjalan UTC, jadi mutasi yang membaca
                // zona server tampil meleset dari kunjungan yang melahirkannya.
                activity.getCreatedTz());
    }

    private UUID vanOf(Activity activity) {
        TripClientResponse trip = tripClient.getTrip(activity.getTripId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Trip " + activity.getTripId() + " tidak ditemukan"));
        return trip.vanLocationId();
    }

    /**
     * Rak outlet yang dipakai kunjungan ini — {@code null} untuk walk-in, yang memang tak
     * punya rak siapa pun.
     *
     * <p>{@code findOrCreateOutletLocation}, sama seperti jalur yang membuat gerakan aslinya:
     * lokasinya pasti sudah ada bila kunjungan ini pernah menaruh barang di sana, dan mencari
     * lewat method yang sama membuat pembalikan mustahil menunjuk baris lokasi yang berbeda.</p>
     */
    private UUID outletLocationOf(Activity activity) {
        if (activity.getOutletId() == null) {
            return null;
        }
        OutletClientResponse outlet = outletClient.getOutlet(activity.getOutletId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Outlet " + activity.getOutletId() + " tidak ditemukan"));
        return stockClient.findOrCreateOutletLocation(outlet.id(), outlet.name());
    }

    /* ─────────────────────────────────────────────────────────────── dokumen ── */

    /**
     * Slip milik kunjungan LAIN yang ditutup balance di sini DIBUKA kembali.
     *
     * <p>Ia kembali menjadi pekerjaan yang tertinggal — persis keadaan sebelum kunjungan ini
     * terjadi. Statusnya kembali {@code PENDING} hanya bila tagihannya lahir DI SINI
     * ({@code invoices.activity_id}); slip direct sale yang kebetulan di-balance di sini sudah
     * {@code SUCCESS} sejak dibuat dan tagihannya tak disentuh pembatalan ini.</p>
     *
     * <p>Slip milik kunjungan ini sendiri tidak diurus di sini — ia akan di-{@code VOID}
     * sepenuhnya, dan membukanya kembali lebih dulu hanya menulis keadaan yang langsung
     * ditimpa.</p>
     */
    private void reopenBalancedQuotations(UUID activityId, List<ActivityStockReturn> returns) {
        Set<UUID> quotationIds = returns.stream()
                .map(ActivityStockReturn::getQuotationId)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (quotationIds.isEmpty()) {
            return;
        }
        Set<UUID> issuedHere = invoiceRepository.findByActivityId(activityId).stream()
                .map(invoice -> invoice.getQuotation().getId())
                .collect(Collectors.toSet());

        for (Quotation quotation : quotationRepository.findAllById(quotationIds)) {
            if (quotation.getActivity() != null
                    && activityId.equals(quotation.getActivity().getId())) {
                continue;
            }
            quotation.setReturned(false);
            if (issuedHere.contains(quotation.getId())) {
                quotation.setStatus(QuotationStatus.PENDING);
            }
            quotationRepository.save(quotation);
        }
    }

    private void markDocumentsCanceled(List<Quotation> ownQuotations, Collection<Invoice> invoices,
                                       List<ActivityStockReturn> returns, List<Swap> swaps,
                                       List<FocTransaction> focs, LocalDateTime canceledAt,
                                       String reason, UUID actorId) {
        // `voidedAt` WAJIB ikut, bukan sekadar status: sejak 5 Sep 2026 ia yang membuat
        // laporan umur piutang PADA TANGGAL LAMPAU bisa membedakan dokumen yang saat itu
        // masih terutang dari yang memang sudah batal. CHECK constraint di V011 menegakkannya
        // — status VOID tanpa jejak waktu ditolak database, jadi kelalaian di sini gagal
        // seketika alih-alih diam-diam melahirkan baris yang tak bisa dibaca laporan.
        //
        // `canceledAt` yang SAMA dipakai kelima jenis dokumen: pembatalan adalah satu
        // kejadian, dan lima stempel waktu yang berbeda beberapa milidetik membuat urutan
        // pembalikan terlihat seolah bertahap.
        ownQuotations.forEach(quotation -> {
            quotation.setStatus(QuotationStatus.VOID);
            quotation.setVoidedAt(canceledAt);
            quotation.setVoidedByUserId(actorId);
            quotation.setVoidReason(reason);
        });
        quotationRepository.saveAll(ownQuotations);

        // Satu-satunya jalan invoice menjadi VOID (§7.4) — tidak ada endpoint VOID manual.
        invoices.forEach(invoice -> {
            invoice.setStatus(InvoiceStatus.VOID);
            invoice.setVoidedAt(canceledAt);
            invoice.setVoidedByUserId(actorId);
            invoice.setVoidReason(reason);
        });
        invoiceRepository.saveAll(invoices);

        returns.forEach(row -> {
            row.setCanceledAt(canceledAt);
            row.setCancelReason(reason);
        });
        stockReturnRepository.saveAll(returns);

        swaps.forEach(swap -> {
            swap.setCanceledAt(canceledAt);
            swap.setCancelReason(reason);
        });
        swapRepository.saveAll(swaps);

        focs.forEach(foc -> {
            foc.setCanceledAt(canceledAt);
            foc.setCancelReason(reason);
        });
        focRepository.saveAll(focs);
    }

    /* ───────────────────────────────────────────────────────────────── bantu ── */

    /** Qty yang DIKIRIM tiap slip, per produk — pembagi rumus "yang laku". */
    private Map<UUID, Map<UUID, Integer>> shippedQtyByQuotation(Set<UUID> quotationIds) {
        if (quotationIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Map<UUID, Integer>> shipped = new LinkedHashMap<>();
        for (QuotationItem item : quotationItemRepository.findByQuotationIdIn(quotationIds)) {
            shipped.computeIfAbsent(item.getQuotation().getId(), key -> new LinkedHashMap<>())
                    // Baris ganda untuk produk yang sama DIJUMLAHKAN — aturan yang sama dengan
                    // pembacaan slip di BalanceStockServiceImpl.
                    .merge(item.getProductId(), item.getQty(), Integer::sum);
        }
        return shipped;
    }

    private static <T> Set<UUID> ids(Collection<T> rows, Function<T, UUID> idOf) {
        return rows.stream().map(idOf).collect(Collectors.toCollection(HashSet::new));
    }
}
