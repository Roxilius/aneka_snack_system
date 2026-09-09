package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.common.exception.ResourceNotFoundException;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.Quotation;
import com.anekasnack.sales.entity.QuotationItem;
import com.anekasnack.sales.entity.QuotationStatus;
import com.anekasnack.sales.entity.Swap;
import com.anekasnack.sales.entity.SwapItem;
import com.anekasnack.sales.entity.SwapPhoto;
import com.anekasnack.sales.model.CreateSwapRequest;
import com.anekasnack.sales.model.SwapResponse;
import com.anekasnack.sales.repository.QuotationItemRepository;
import com.anekasnack.sales.repository.QuotationRepository;
import com.anekasnack.sales.repository.SwapItemRepository;
import com.anekasnack.sales.repository.SwapPhotoRepository;
import com.anekasnack.sales.repository.SwapRepository;
import com.anekasnack.sales.service.SwapService;
import com.anekasnack.sales.service.support.SalesLabeler;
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

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Tukar barang (API_CONTRACT §11.5) — nol uang, invoice asal tak berubah.
 *
 * <h2>Gerakan stoknya — dua movement, dan lokasi OUTLET TIDAK tersentuh</h2>
 * <pre>
 *   barang lama masuk   IN   — → van    (returnedCondition)
 *   barang baru keluar  OUT  van → —    (GOOD)
 * </pre>
 *
 * <p><b>Kenapa lokasi ledger {@code OUTLET} dilewati.</b> Yang ditukar adalah barang yang
 * UANGNYA SUDAH MASUK: begitu ditukar, penggantinya milik outlet seketika. Toko pun tetap
 * memegang jumlah yang sama — yang keluar dan yang masuk sama banyak — sehingga saldo lokasi
 * outlet memang TIDAK boleh bergerak. Melewatkannya lewat sana akan menuntut sepasang gerakan
 * yang saling meniadakan, dan pada sumber swap yang KEDUA (kelebihan retur konsinyasi, J16)
 * pasangan itu bahkan bercerita tentang barang yang sudah lama keluar ledger: saldonya nol,
 * dan {@code TRANSFER} dari sana akan ditolak {@code STOCK_INSUFFICIENT} pada dokumen yang
 * paling berhak dicatat.</p>
 *
 * <p><b>Tidak menyentuh invoice, kuitansi, {@code quotation.status}, maupun
 * {@code is_returned}.</b> Menyatukannya dengan jalur uang akan membuat penggantian barang
 * rusak tampak sebagai pengurangan penjualan.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SwapServiceImpl implements SwapService {

    private final SwapRepository swapRepository;
    private final SwapItemRepository swapItemRepository;
    private final SwapPhotoRepository swapPhotoRepository;
    private final QuotationRepository quotationRepository;
    private final QuotationItemRepository quotationItemRepository;
    private final StockClient stockClient;
    private final FileStorageClient fileStorageClient;
    private final SalesLabeler labeler;
    private final VisitGuard visitGuard;

    @Override
    @Transactional
    public SwapResponse create(CreateSwapRequest request, UUID salesUserId) {
        Activity activity = requireOpenOutletActivity(request.activityId(), salesUserId);
        TripClientResponse trip = visitGuard.requireOwnActiveTrip(activity.getTripId(),
                salesUserId, "tukar barang tidak bisa dicatat");
        Quotation quotation = requireOutletQuotation(request.quotationId(), activity.getOutletId());

        /*
         * Seluruh penolakan berdiri SEBELUM baris pertama tersimpan, dan gerakan stok berdiri
         * PALING AKHIR — urutan yang sama dengan checkout & balance. Dokumen yang terbit lalu
         * barangnya gagal bergerak di-rollback seluruhnya; kebalikannya tidak punya jejak yang
         * bisa menerangkan saldo van yang berubah.
         */
        if (request.photoUrls().isEmpty()) {
            throw new BusinessException(ErrorCode.SWAP_PHOTO_REQUIRED);
        }
        fileStorageClient.validateUrls(FileKind.SWAP, activity.getTripId(), request.photoUrls());

        Map<UUID, Integer> merged = merge(request.items());
        requireEveryProductOnSlip(quotation, merged.keySet());

        UUID id = request.id() == null ? UUID.randomUUID() : request.id();
        if (swapRepository.existsById(id)) {
            /*
             * Id dari klien yang sudah terpakai. Ini BUKAN percobaan ulang yang wajar — retry
             * membawa `X-Idempotency-Key` yang sama dan sudah dijawab filter idempotency
             * sebelum sampai ke sini. Yang sampai ke sini adalah id yang benar-benar dipakai
             * dua kali, dan menimpanya akan menghapus penukaran lain.
             */
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "Tukar barang dengan id " + id + " sudah ada");
        }

        Swap swap = new Swap();
        swap.setId(id);
        swap.setQuotation(quotation);
        swap.setOutletId(activity.getOutletId());
        swap.setTripId(activity.getTripId());
        swap.setActivity(activity);
        swap.setNotes(request.notes());
        swap.setCreatedTz(request.createdTz());
        swap.setCreatedByUserId(salesUserId);
        /*
         * Hasil `save()` yang dipakai, bukan objek yang dirakit: id DITETAPKAN (§3.1a), jadi
         * Spring Data memanggil `merge()` dan mengembalikan salinan managed yang baru. Baris
         * anak yang menunjuk objek asli ditolak sebagai transient — 500 tanpa keterangan, dan
         * hanya pada dokumen yang punya baris anak.
         *
         * `saveAndFlush`, bukan `save`: `@CreationTimestamp` baru terisi saat flush, dan
         * `createdAt` yang null di response membuat layar riwayat memajang dokumen tanpa
         * waktu — persis field yang dipakainya mengurutkan.
         */
        Swap saved = swapRepository.saveAndFlush(swap);

        List<SwapItem> rows = new ArrayList<>();
        List<StockClient.MoveCommand> moves = new ArrayList<>();
        for (CreateSwapRequest.Item item : request.items()) {
            rows.add(toItem(saved, item));
        }
        for (Map.Entry<UUID, Integer> entry : merged.entrySet()) {
            moves.addAll(swapMoves(saved, trip, entry.getKey(), entry.getValue(),
                    conditionOf(request.items(), entry.getKey()), salesUserId));
        }

        swapItemRepository.saveAll(rows);
        savePhotos(saved, request.photoUrls());
        // SATU panggilan untuk seluruh gerakan: kegagalan di baris ke-3 wajib membatalkan dua
        // sebelumnya juga. Penukaran yang separuh berpindah tak punya dokumen yang mencatat
        // separuh itu, dan saldo van berhenti cocok dengan barang di dalamnya.
        stockClient.moveAll(moves);

        log.info("Tukar barang {} atas slip {} — {} baris, {} foto", saved.getId(),
                quotation.getDocNo(), rows.size(), request.photoUrls().size());

        return toResponse(saved, quotation, rows, request.photoUrls());
    }

    /**
     * Pagar bersama ({@link VisitGuard}) DITAMBAH satu syarat khas swap: kunjungannya harus
     * punya outlet.
     *
     * <p>Penjualan WALK-IN tak punya rak siapa pun — pembeli perorangan membawa pulang
     * barangnya saat itu juga, dan tumpukan yang bisa ditukar tak pernah ada di sana.
     * Outletnya DITURUNKAN dari kunjungan, bukan dikirim klien, jadi {@code outletId} ke guard
     * sengaja {@code null}: tak ada sisi kedua untuk dicocokkan.</p>
     */
    private Activity requireOpenOutletActivity(UUID activityId, UUID salesUserId) {
        Activity activity = visitGuard.requireOpenActivity(activityId, null, salesUserId);
        if (activity.getOutletId() == null) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Tukar barang hanya untuk kunjungan outlet, bukan penjualan walk-in");
        }
        return activity;
    }

    /**
     * Slip asal barangnya — wajib milik outlet yang sedang dikunjungi.
     *
     * <p><b>Slip yang sudah di-balance DITERIMA</b>, berbeda dari balance stock yang menolaknya
     * ({@code QUOTATION_ALREADY_RETURNED}). Justru itu bentuk yang paling lazim: barang yang
     * bisa ditukar adalah barang yang SUDAH tertagih, dan yang tertagih adalah yang
     * perhitungannya sudah selesai. Menuntut slip terbuka di sini akan menutup pintu tepat
     * pada kasus yang melahirkan menu ini.</p>
     *
     * <p>Kepemilikan outlet tetap diperiksa: tanpa itu sales bisa menukar barang toko LAIN
     * dari kunjungan mana pun, dan barangnya masuk van tanpa asal-usul.</p>
     */
    private Quotation requireOutletQuotation(UUID quotationId, UUID outletId) {
        Quotation quotation = quotationRepository.findById(quotationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Stock in slip " + quotationId + " tidak ditemukan"));
        if (!outletId.equals(quotation.getOutletId())) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Slip ini milik outlet lain");
        }
        if (quotation.getStatus() == QuotationStatus.VOID) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Slip " + quotation.getDocNo() + " sudah dibatalkan");
        }
        return quotation;
    }

    /**
     * Produk yang ditukar WAJIB ada di slip yang ditunjuk — tetapi QTY-nya tidak dibatasi
     * (keputusan pemilik proyek 29 Agu 2026).
     *
     * <p><b>Kenapa hanya produknya.</b> Berapa banyak barang tertagih yang masih berdiri di
     * rak toko adalah angka yang hanya diketahui orang yang sedang berdiri di depannya; server
     * tak punya satu pun sumber untuk membandingkannya, sebab barang itu sudah lama keluar
     * ledger. Yang MASIH bisa dijaga adalah asal-usulnya: produk yang tak pernah diserahkan
     * lewat slip ini tidak mungkin menjadi barang yang ditukar darinya, dan menerimanya berarti
     * membuat barang masuk van tanpa dokumen yang menerangkan dari mana.</p>
     */
    private void requireEveryProductOnSlip(Quotation quotation, Set<UUID> productIds) {
        Set<UUID> onSlip = quotationItemRepository.findByQuotationIdIn(List.of(quotation.getId()))
                .stream().map(QuotationItem::getProductId).collect(Collectors.toSet());
        List<UUID> asing = productIds.stream().filter(id -> !onSlip.contains(id)).toList();
        if (!asing.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                    "Produk berikut tidak ada di slip " + quotation.getDocNo() + ": " + asing);
        }
    }

    /**
     * Qty per produk, baris ganda DIJUMLAHKAN.
     *
     * <p>Klien yang mengirim dua baris untuk produk yang sama memang bermaksud keduanya —
     * memilih salah satu berarti barang yang benar-benar ditukar hilang tanpa jejak. Pola yang
     * sama dengan {@code BalanceStockServiceImpl.index}.</p>
     */
    private static Map<UUID, Integer> merge(List<CreateSwapRequest.Item> items) {
        Map<UUID, Integer> merged = new LinkedHashMap<>();
        for (CreateSwapRequest.Item item : items) {
            merged.merge(item.productId(), item.qty(), Integer::sum);
        }
        return merged;
    }

    /**
     * Kondisi retur untuk sebuah produk — yang PERTAMA disebut bila barisnya lebih dari satu.
     *
     * <p>Kondisi campuran untuk satu produk memang mungkin diketik klien, tetapi layar tidak
     * menawarkannya dan gerakan stoknya diagregasi per produk. Memilih yang pertama membuat
     * hasilnya dapat diperkirakan; barisnya sendiri tersimpan apa adanya di
     * {@code swap_items}, jadi tak ada keterangan yang hilang dari dokumennya.</p>
     */
    private static StockCondition conditionOf(List<CreateSwapRequest.Item> items, UUID productId) {
        return items.stream()
                .filter(item -> item.productId().equals(productId))
                .map(CreateSwapRequest.Item::returnedCondition)
                .findFirst()
                .orElse(StockCondition.GOOD);
    }

    /**
     * Sepasang gerakan per produk: barang lama MASUK van, barang baru KELUAR van.
     *
     * <p>Keduanya menyentuh van dan tak satu pun menyentuh lokasi outlet — lihat catatan
     * kelas. {@code docNo} {@code null}: swap memang tak punya nomor dokumen, dan
     * {@code MoveCommand} sudah menerima null untuk mutasi tanpa nomor.</p>
     */
    private List<StockClient.MoveCommand> swapMoves(Swap swap, TripClientResponse trip,
                                                    UUID productId, int qty,
                                                    StockCondition returnedCondition,
                                                    UUID salesUserId) {
        return List.of(
                move(swap, productId, null, trip.vanLocationId(), qty, returnedCondition,
                        StockMovementType.IN, salesUserId),
                move(swap, productId, trip.vanLocationId(), null, qty, StockCondition.GOOD,
                        StockMovementType.OUT, salesUserId));
    }

    private StockClient.MoveCommand move(Swap swap, UUID productId, UUID from, UUID to, int qty,
                                         StockCondition condition, StockMovementType type,
                                         UUID salesUserId) {
        return new StockClient.MoveCommand(productId, from, to, qty, condition, type,
                StockMovementRef.SWAP, swap.getId(), null, salesUserId, null,
                // Zona DIWARISI dokumennya — server berjalan UTC, jadi membacanya di sana
                // membuat mutasinya tampil meleset dari swap yang melahirkannya.
                swap.getCreatedTz());
    }

    /* ─────────────────────────────────────────────────────────────── penyimpan ── */

    private SwapItem toItem(Swap swap, CreateSwapRequest.Item item) {
        SwapItem row = new SwapItem();
        row.setSwap(swap);
        row.setProductId(item.productId());
        row.setQty(item.qty());
        row.setReturnedCondition(item.returnedCondition());
        return row;
    }

    private void savePhotos(Swap swap, List<String> urls) {
        swapPhotoRepository.saveAll(urls.stream().map(url -> {
            SwapPhoto photo = new SwapPhoto();
            photo.setSwap(swap);
            photo.setPhotoUrl(url);
            return photo;
        }).toList());
    }

    private SwapResponse toResponse(Swap swap, Quotation quotation, List<SwapItem> rows,
                                    List<String> photoUrls) {
        Map<UUID, ProductClientResponse> products = labeler.products(
                rows.stream().map(SwapItem::getProductId).collect(Collectors.toSet()));
        return new SwapResponse(
                swap.getId(),
                quotation.getId(),
                quotation.getDocNo(),
                swap.getOutletId(),
                labeler.outletName(swap.getOutletId()),
                swap.getTripId(),
                swap.getActivity() == null ? null : swap.getActivity().getId(),
                swap.getNotes(),
                swap.getCreatedAt(),
                swap.getCreatedTz(),
                rows.stream()
                        .map(row -> new SwapResponse.Item(row.getProductId(),
                                SalesLabeler.productName(products, row.getProductId()),
                                row.getQty(), row.getReturnedCondition()))
                        .toList(),
                photoUrls);
    }
}
