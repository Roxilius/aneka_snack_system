package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityStockReturn;
import com.anekasnack.sales.entity.BalanceStockPhoto;
import com.anekasnack.sales.entity.Invoice;
import com.anekasnack.sales.entity.InvoiceItem;
import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.Quotation;
import com.anekasnack.sales.entity.QuotationItem;
import com.anekasnack.sales.entity.QuotationStatus;
import com.anekasnack.sales.model.BalanceStockRequest;
import com.anekasnack.sales.model.BalanceStockResponse;
import com.anekasnack.sales.repository.ActivityStockReturnRepository;
import com.anekasnack.sales.repository.BalanceStockPhotoRepository;
import com.anekasnack.sales.repository.InvoiceItemRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.repository.QuotationItemRepository;
import com.anekasnack.sales.repository.QuotationRepository;
import com.anekasnack.sales.service.BalanceStockService;
import com.anekasnack.sales.service.support.VisitGuard;
import com.anekasnack.stock.client.StockClient;
import com.anekasnack.stock.client.StockCondition;
import com.anekasnack.stock.client.StockMovementRef;
import com.anekasnack.stock.client.StockMovementType;
import com.anekasnack.trip.client.TripClientResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Balance stock (API_CONTRACT §9.1) — menutup satu stock in slip.
 *
 * <p><b>Dua akibat yang berbeda, satu jalur.</b> Slip KONSINYASI ({@code PENDING})
 * menerbitkan invoice untuk qty yang laku; slip DIRECT SALE ({@code SUCCESS}) hanya mencatat
 * kembalinya barang — invoicenya sudah terbit sejak slip dibuat dan TIDAK disentuh (§9.1.2).
 * Keduanya menandai slipnya {@code is_returned}, dan itulah yang membuat menu Balance stock
 * bisa benar-benar hilang.</p>
 *
 * <h2>Gerakan stoknya (J11 + J15) — tiga bagian, bukan satu</h2>
 * <pre>
 *   pulang, kondisi sama   TRANSFER   outlet → van     (per kondisi)
 *   pulang, turun kelas    ADJUSTMENT outlet → —       GOOD
 *                        + ADJUSTMENT — → van          OBBF/SPOILED
 *   laku                   ADJUSTMENT outlet → —       GOOD
 * </pre>
 *
 * <p><b>Kenapa turun kelas butuh SEPASANG penyesuaian.</b> Satu movement hanya membawa SATU
 * kondisi, sementara barang keluar van sebagai {@code GOOD} (J14) dan bisa pulang sebagai
 * {@code OBBF}. Memindahkannya dengan satu transfer ber-{@code OBBF} akan menagih saldo
 * {@code OBBF} di lokasi outlet — saldo yang tak pernah ada di sana — dan gerakannya ditolak
 * {@code STOCK_INSUFFICIENT}. Pola sepasang ini sama dengan selisih cargo dan koreksi
 * opname.</p>
 *
 * <p><b>Yang laku ikut DIKELUARKAN dari ledger.</b> Tanpa itu lokasi outlet menumpuk
 * selamanya, dan "berapa barang kita di toko orang" berhenti bisa dipercaya — padahal itulah
 * satu-satunya pertanyaan yang dijawab lokasi itu.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BalanceStockServiceImpl implements BalanceStockService {

    /** §8.2 — prefiks invoice. */
    private static final String INVOICE_PREFIX = "IN";

    private final QuotationRepository quotationRepository;
    private final QuotationItemRepository quotationItemRepository;
    private final ActivityStockReturnRepository stockReturnRepository;
    private final BalanceStockPhotoRepository balanceStockPhotoRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final OutletClient outletClient;
    private final StockClient stockClient;
    private final DocumentNumberClient documentNumberClient;
    private final FileStorageClient fileStorageClient;
    private final VisitGuard visitGuard;

    @Override
    @Transactional
    public BalanceStockResponse create(BalanceStockRequest request, UUID salesUserId) {
        Activity activity = requireOpenOutletActivity(request.activityId(), salesUserId);
        TripClientResponse trip = visitGuard.requireOwnActiveTrip(activity.getTripId(), salesUserId,
                "balance tidak bisa dicatat");
        Quotation quotation = requireOpenQuotation(request.quotationId(), activity.getOutletId());

        Map<UUID, Integer> slipQty = quotationItemRepository
                .findByQuotationIdIn(List.of(quotation.getId())).stream()
                .collect(Collectors.toMap(QuotationItem::getProductId, QuotationItem::getQty,
                        Integer::sum, LinkedHashMap::new));
        Map<UUID, Long> slipPrice = quotationItemRepository
                .findByQuotationIdIn(List.of(quotation.getId())).stream()
                .collect(Collectors.toMap(QuotationItem::getProductId, QuotationItem::getUnitPrice,
                        (a, b) -> a, LinkedHashMap::new));

        Map<UUID, BalanceStockRequest.ReturnItem> returned = index(request.returnItems());
        requireEveryProductCounted(slipQty, returned);

        // Foto diperiksa SEBELUM apa pun tersimpan — pola yang sama dengan slip & check-in.
        fileStorageClient.validateUrls(FileKind.BALANCE, activity.getTripId(),
                request.photoUrls());

        OutletClientResponse outlet = outletClient.getOutlet(activity.getOutletId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Outlet " + activity.getOutletId() + " tidak ditemukan"));
        UUID outletLocationId = stockClient.findOrCreateOutletLocation(outlet.id(), outlet.name());

        List<ActivityStockReturn> rows = new ArrayList<>();
        List<StockClient.MoveCommand> moves = new ArrayList<>();
        List<SoldLine> sold = new ArrayList<>();

        for (Map.Entry<UUID, Integer> entry : slipQty.entrySet()) {
            UUID productId = entry.getKey();
            int shipped = entry.getValue();
            BalanceStockRequest.ReturnItem item = returned.get(productId);
            int back = item.qtyGood() + item.qtyObbf() + item.qtySpoiled();

            if (back > shipped) {
                throw new BusinessException(ErrorCode.RETURN_EXCEEDS_QUOTATION,
                        "Produk " + productId + ": slip ini berisi " + shipped + " pcs, diretur "
                                + back + " pcs. Kelebihannya dicatat lewat menu Swap");
            }

            rows.add(toStockReturn(activity, quotation, request.notes(), productId, item));
            moves.addAll(returnMoves(quotation, trip, outletLocationId, productId, item, salesUserId));

            int sellable = shipped - back;
            if (sellable > 0) {
                sold.add(new SoldLine(productId, sellable, slipPrice.getOrDefault(productId, 0L)));
                moves.add(soldMove(quotation, outletLocationId, productId, sellable, salesUserId));
            }
        }

        stockReturnRepository.saveAll(rows);
        savePhotos(activity, quotation, request.photoUrls());
        // SATU panggilan untuk seluruh gerakan: kegagalan di baris ke-7 wajib membatalkan
        // enam sebelumnya juga. Balance yang separuh berpindah tak punya dokumen yang
        // mencatat separuh itu, dan saldo van berhenti cocok dengan barang di dalamnya.
        stockClient.moveAll(moves);

        Invoice invoice = quotation.getStatus() == QuotationStatus.PENDING
                ? issueInvoice(quotation, activity, outlet, sold, salesUserId, request.invoiceId())
                : null;

        quotation.setReturned(true);
        // Konsinyasi menjadi SUCCESS begitu tagihannya terbit. Direct sale sudah SUCCESS
        // sejak slipnya dibuat, dan tidak berpindah ke mana pun.
        quotation.setStatus(QuotationStatus.SUCCESS);

        log.info("Balance stock slip {} selesai — {} baris retur, invoice {}",
                quotation.getDocNo(), rows.size(),
                invoice == null ? "tidak terbit (direct sale)" : invoice.getDocNo());

        return new BalanceStockResponse(
                rows.stream().map(ActivityStockReturn::getId).toList(),
                new BalanceStockResponse.QuotationResult(quotation.getId(), quotation.getStatus(),
                        quotation.isReturned()),
                invoice == null ? null : new BalanceStockResponse.InvoiceResult(
                        invoice.getId(), invoice.getDocNo(), invoice.getTotalAmount(),
                        sold.stream()
                                .map(line -> new BalanceStockResponse.InvoiceResult.Item(
                                        line.productId(), line.qty(), line.unitPrice(),
                                        line.subtotal()))
                                .toList()));
    }

    /* ─────────────────────────────────────────────────────────────── pagar ── */

    /**
     * Pagar bersama ({@link VisitGuard}) DITAMBAH satu syarat khas balance: kunjungannya
     * harus punya outlet.
     *
     * <p>Outletnya di sini DITURUNKAN dari kunjungan, bukan dikirim klien — jadi tak ada sisi
     * kedua untuk dicocokkan, dan {@code outletId} ke guard sengaja {@code null}. Yang tersisa
     * justru harus dijaga sendiri: kunjungan WALK-IN tak punya outlet sama sekali, dan
     * menghitung "sisa titipan di toko" untuk penjualan di dalam van adalah pertanyaan yang
     * tak punya subjek.</p>
     */
    private Activity requireOpenOutletActivity(UUID activityId, UUID salesUserId) {
        Activity activity = visitGuard.requireOpenActivity(activityId, null, salesUserId);
        if (activity.getOutletId() == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Balance stock hanya untuk kunjungan outlet, bukan penjualan walk-in");
        }
        return activity;
    }

    /**
     * Slip yang di-balance — harus milik outlet yang sedang dikunjungi dan belum pernah
     * ditutup.
     *
     * <p>Kepemilikan outlet diperiksa, bukan hanya keberadaan slipnya: tanpa itu sales bisa
     * menutup slip toko LAIN dari kunjungan mana pun, dan barangnya pulang ke van sementara
     * fisiknya masih di rak orang.</p>
     */
    private Quotation requireOpenQuotation(UUID quotationId, UUID outletId) {
        Quotation quotation = quotationRepository.findById(quotationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Stock in slip " + quotationId + " tidak ditemukan"));
        if (!outletId.equals(quotation.getOutletId())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Slip ini milik outlet lain");
        }
        if (quotation.isReturned()) {
            throw new BusinessException(ErrorCode.QUOTATION_ALREADY_RETURNED,
                    "Slip " + quotation.getDocNo() + " sudah pernah di-balance");
        }
        if (quotation.getStatus() == QuotationStatus.VOID) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Slip " + quotation.getDocNo() + " sudah dibatalkan");
        }
        return quotation;
    }

    /**
     * Setiap produk slip WAJIB punya barisnya, walau nol (keputusan 21 Agu 2026).
     *
     * <p>Rumus §9.1 memperlakukan yang tak disebut sebagai retur NOL — yang berarti LAKU
     * SEMUA. Satu produk yang lupa diketik karena itu menagih outlet penuh untuk barang yang
     * masih ada di raknya, dan tak satu pun layar terlihat salah. Aturannya sama dengan opname
     * gudang: isian kosong bukan nol.</p>
     *
     * <p>Produk yang disebut tetapi TIDAK ada di slip juga ditolak — ia bukan bagian dokumen
     * ini, dan menerimanya berarti membuat barang masuk van tanpa asal-usul.</p>
     */
    private void requireEveryProductCounted(Map<UUID, Integer> slipQty,
                                            Map<UUID, BalanceStockRequest.ReturnItem> returned) {
        List<UUID> missing = slipQty.keySet().stream()
                .filter(productId -> !returned.containsKey(productId))
                .toList();
        if (!missing.isEmpty()) {
            throw new BusinessException(ErrorCode.RETURN_ITEMS_INCOMPLETE,
                    "Produk berikut belum dihitung: " + missing + ". Isi 0 bila memang habis");
        }
        List<UUID> asing = returned.keySet().stream()
                .filter(productId -> !slipQty.containsKey(productId))
                .toList();
        if (!asing.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Produk berikut tidak ada di slip ini: " + asing);
        }
    }

    private static Map<UUID, BalanceStockRequest.ReturnItem> index(
            List<BalanceStockRequest.ReturnItem> items) {
        // Baris ganda untuk produk yang sama DIJUMLAHKAN, bukan salah satunya dimenangkan:
        // klien yang mengirim dua baris memang bermaksud keduanya, dan memilih satu berarti
        // barang yang benar-benar dikembalikan hilang tanpa jejak.
        return items.stream().collect(Collectors.toMap(
                BalanceStockRequest.ReturnItem::productId,
                Function.identity(),
                (a, b) -> new BalanceStockRequest.ReturnItem(a.productId(),
                        a.qtyGood() + b.qtyGood(), a.qtyObbf() + b.qtyObbf(),
                        a.qtySpoiled() + b.qtySpoiled()),
                LinkedHashMap::new));
    }

    /* ──────────────────────────────────────────────────────────────── stok ── */

    private List<StockClient.MoveCommand> returnMoves(Quotation quotation, TripClientResponse trip,
                                                      UUID outletLocationId, UUID productId,
                                                      BalanceStockRequest.ReturnItem item,
                                                      UUID salesUserId) {
        List<StockClient.MoveCommand> moves = new ArrayList<>();
        // GOOD pulang apa adanya: kondisinya sama dengan saat berangkat, jadi satu transfer
        // sudah menceritakan seluruhnya.
        if (item.qtyGood() > 0) {
            moves.add(move(quotation, productId, outletLocationId, trip.vanLocationId(),
                    item.qtyGood(), StockCondition.GOOD, StockMovementType.TRANSFER, salesUserId));
        }
        moves.addAll(downgradeMoves(quotation, trip, outletLocationId, productId,
                item.qtyObbf(), StockCondition.OBBF, salesUserId));
        moves.addAll(downgradeMoves(quotation, trip, outletLocationId, productId,
                item.qtySpoiled(), StockCondition.SPOILED, salesUserId));
        return moves;
    }

    /**
     * Barang yang pulang TURUN KELAS — sepasang penyesuaian, bukan satu transfer (J15).
     *
     * <p>Ia berangkat {@code GOOD} dan kembali {@code OBBF}/{@code SPOILED}; satu movement
     * hanya membawa satu kondisi, jadi transfer ber-{@code OBBF} akan menagih saldo yang tak
     * pernah ada di lokasi outlet. Turun kelasnya dianggap terjadi DI OUTLET — di sanalah
     * barangnya berada saat rusak.</p>
     */
    private List<StockClient.MoveCommand> downgradeMoves(Quotation quotation, TripClientResponse trip,
                                                         UUID outletLocationId, UUID productId,
                                                         int qty, StockCondition condition,
                                                         UUID salesUserId) {
        if (qty <= 0) {
            return List.of();
        }
        return List.of(
                move(quotation, productId, outletLocationId, null, qty, StockCondition.GOOD,
                        StockMovementType.ADJUSTMENT, salesUserId),
                move(quotation, productId, null, trip.vanLocationId(), qty, condition,
                        StockMovementType.ADJUSTMENT, salesUserId));
    }

    /** Yang laku KELUAR dari ledger — barangnya sudah menjadi milik toko. */
    private StockClient.MoveCommand soldMove(Quotation quotation, UUID outletLocationId,
                                             UUID productId, int qty, UUID salesUserId) {
        return move(quotation, productId, outletLocationId, null, qty, StockCondition.GOOD,
                StockMovementType.ADJUSTMENT, salesUserId);
    }

    private StockClient.MoveCommand move(Quotation quotation, UUID productId, UUID from, UUID to,
                                         int qty, StockCondition condition,
                                         StockMovementType type, UUID salesUserId) {
        return new StockClient.MoveCommand(productId, from, to, qty, condition, type,
                StockMovementRef.RETURN, quotation.getId(), quotation.getDocNo(), salesUserId,
                null,
                // Zona DIWARISI slipnya — dokumen turunan yang membaca zona server akan tampil
                // meleset dari induknya, sebab server berjalan di UTC.
                quotation.getCreatedTz());
    }

    /**
     * Foto bukti perhitungan — menempel pada PASANGAN (kunjungan, slip), bukan pada salah
     * satu baris produknya.
     *
     * <p>Balance memang tak punya baris dokumen sendiri; menggantungkan foto rak pada produk
     * yang kebetulan terdaftar pertama membuat fotonya ikut hilang bila produk itu kelak
     * dikeluarkan dari perhitungan.</p>
     */
    private void savePhotos(Activity activity, Quotation quotation, List<String> urls) {
        if (urls == null || urls.isEmpty()) {
            return;
        }
        LocalDateTime capturedAt = LocalDateTime.now();
        balanceStockPhotoRepository.saveAll(urls.stream().map(url -> {
            BalanceStockPhoto photo = new BalanceStockPhoto();
            photo.setActivity(activity);
            photo.setQuotationId(quotation.getId());
            photo.setPhotoUrl(url);
            photo.setCapturedAt(capturedAt);
            return photo;
        }).toList());
    }

    private ActivityStockReturn toStockReturn(Activity activity, Quotation quotation, String notes,
                                              UUID productId, BalanceStockRequest.ReturnItem item) {
        ActivityStockReturn row = new ActivityStockReturn();
        row.setActivity(activity);
        row.setQuotationId(quotation.getId());
        row.setProductId(productId);
        row.setQtyGood(item.qtyGood());
        row.setQtyObbf(item.qtyObbf());
        row.setQtySpoiled(item.qtySpoiled());
        row.setNotes(notes);
        return row;
    }

    /* ───────────────────────────────────────────────────────────── invoice ── */

    /**
     * Invoice qty laku — HARGA DARI SLIPNYA, bukan harga hari ini.
     *
     * <p>Itulah harga yang disepakati saat barang dititipkan, dan yang tercetak di slip yang
     * dipegang pemilik toko. Menghitung ulang dari price code saat balance berarti kenaikan
     * harga yang ditetapkan owner minggu ini diam-diam berlaku surut atas barang yang sudah
     * berada di rak orang sejak bulan lalu.</p>
     *
     * <p>{@code due_date} mewarisi termin outlet (D3), sama seperti invoice direct sale.</p>
     */
    private Invoice issueInvoice(Quotation quotation, Activity activity, OutletClientResponse outlet,
                                 List<SoldLine> sold, UUID salesUserId, UUID requestedId) {
        if (sold.isEmpty()) {
            // Tidak ada yang laku — seluruh titipan pulang. Invoice bernilai nol bukan
            // tagihan, ia baris kosong yang akan menghantui daftar piutang selamanya.
            return null;
        }
        long total = sold.stream().mapToLong(SoldLine::subtotal).sum();
        LocalDateTime issuedAt = LocalDateTime.now();

        Invoice invoice = new Invoice();
        /*
         * Id dari KLIEN bila dikirim (J8). Perangkat sudah memakai id itu untuk menautkan
         * kuitansi yang dicatat offline, jadi menerbitkan id sendiri di sini akan membuat
         * kuitansinya menunjuk invoice yang tak pernah ada di server.
         *
         * Nomor dokumennya TETAP milik server: `doc_no` adalah deret berurut tanpa lompatan,
         * dan dua perangkat yang offline bersamaan akan mencetak nomor yang sama.
         */
        invoice.setId(requestedId == null ? UUID.randomUUID() : requestedId);
        invoice.setDocNo(documentNumberClient.next(INVOICE_PREFIX));
        invoice.setQuotation(quotation);
        /*
         * Kunjungan yang MENERBITKAN tagihan ini — di jalur balance ia kerap BUKAN kunjungan
         * pemilik slipnya: slip konsinyasi terbit di kunjungan lalu ditagih saat di-balance
         * berhari-hari kemudian. Pembatalan (§7.4) memakai kolom ini untuk tahu tagihan mana
         * yang lahir dari balance-nya sendiri dan karena itu harus ikut di-VOID.
         */
        invoice.setActivityId(activity.getId());
        invoice.setOutletId(quotation.getOutletId());
        invoice.setTripId(quotation.getTripId());
        invoice.setTotalAmount(total);
        invoice.setPaidAmount(0L);
        invoice.setStatus(InvoiceStatus.UNPAID);
        invoice.setIssuedAt(issuedAt);
        invoice.setDueDate(issuedAt.toLocalDate()
                .plusDays(outlet.paymentTermDays() == null ? 0 : outlet.paymentTermDays()));
        invoice.setCreatedByUserId(salesUserId);
        invoice.setCreatedTz(quotation.getCreatedTz());
        /*
         * Hasil `save()` yang dipakai, bukan objek yang dirakit: id invoice DITETAPKAN
         * (§3.1a), jadi Spring Data memanggil `merge()` dan mengembalikan salinan managed yang
         * baru. Baris invoice yang menunjuk objek asli akan ditolak sebagai transient.
         */
        Invoice savedInvoice = invoiceRepository.save(invoice);

        for (SoldLine line : sold) {
            InvoiceItem row = new InvoiceItem();
            row.setInvoice(savedInvoice);
            row.setProductId(line.productId());
            row.setQty(line.qty());
            row.setUnitPrice(line.unitPrice());
            invoiceItemRepository.save(row);
        }
        return savedInvoice;
    }

    /** Baris yang benar-benar laku — qty slip dikurangi seluruh yang pulang. */
    private record SoldLine(UUID productId, int qty, long unitPrice) {
        long subtotal() {
            return (long) qty * unitPrice;
        }
    }
}
