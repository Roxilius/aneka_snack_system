package com.anekasnack.sales.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.client.FileKind;
import com.anekasnack.platform.client.FileStorageClient;
import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import com.anekasnack.sales.entity.FocItem;
import com.anekasnack.sales.entity.FocPhoto;
import com.anekasnack.sales.entity.FocTransaction;
import com.anekasnack.sales.model.CheckoutRequest;
import com.anekasnack.sales.model.CheckoutResponse;
import com.anekasnack.sales.model.FocTransactionResponse;
import com.anekasnack.sales.repository.FocItemRepository;
import com.anekasnack.sales.repository.FocPhotoRepository;
import com.anekasnack.sales.repository.FocTransactionRepository;
import com.anekasnack.sales.repository.InvoiceRepository;
import com.anekasnack.sales.service.CheckoutService;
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

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Checkout — langkah terakhir kunjungan, sekaligus satu-satunya penerbit FOC
 * (API_CONTRACT §10.A.1).
 *
 * <h2>Tiga hal yang membentuk kelas ini</h2>
 *
 * <ol>
 *   <li><b>Harga FOC ditetapkan SERVER dari harga dasar produk, klien tak mengirimnya</b>
 *       (keputusan pemilik proyek, 24 Agu 2026). Berbeda dari slip, yang harganya dihitung
 *       ulang dari price code lalu DICOCOKKAN dengan angka klien (D4). Bedanya bukan
 *       kelonggaran: {@code total_value} FOC adalah angka informasi yang tak pernah
 *       ditagihkan ke siapa pun (§8.4b, §14.1), jadi menolak checkout demi selisihnya berarti
 *       menahan kunjungan di lapangan atas angka yang tidak menagih apa-apa. Harga DASAR,
 *       bukan harga golongan outlet, dan berlaku sama untuk FOC walk-in — yang memang tak
 *       punya outlet untuk ditanyakan golongannya.</li>
 *   <li><b>Foto tanpa barang DITOLAK, bukan diabaikan.</b> Kebalikannya — barang tanpa foto —
 *       sudah dijaga {@code FOC_PHOTO_REQUIRED}. Yang ini dijaga karena foto tanpa barang
 *       adalah bukti atas sesuatu yang tak pernah diberikan; menerimanya diam-diam
 *       meninggalkan berkas di penyimpanan yang tak akan pernah bisa ditelusuri ke dokumen
 *       mana pun.</li>
 *   <li><b>Kunjungan yang sudah tertutup ditolak, bukan dijawab no-op</b> (keputusan pemilik
 *       proyek). Penolakannya datang gratis dari {@link VisitGuard}. Menjawab "sudah tertutup,
 *       tidak apa-apa" akan MEMBUANG FOC yang menyertainya tanpa suara — dan sales mengira
 *       barang gratisnya tercatat padahal tidak.</li>
 * </ol>
 *
 * <p><b>Checkout tanpa FOC tetap berarti.</b> Ia tidak melahirkan dokumen apa pun; yang
 * terjadi hanya kunjungan berpindah ke {@code COMPLETED}. Itulah sebabnya id dari klien (J8)
 * duduk di dalam {@code foc}, bukan di akar permintaan.</p>
 *
 * <p><b>SATU bentuk untuk kunjungan outlet maupun walk-in</b> (26 Agu 2026). Field
 * {@code context} dicabut: sejak penjualan di depan van punya kunjungannya sendiri
 * ({@code kind = WALK_IN}), yang membedakan keduanya adalah kunjungan yang ditunjuk — bukan
 * sesuatu yang disebut pemanggil. Dua akibatnya di kelas ini: {@code walkIn} DITURUNKAN dari
 * {@code activity.getKind()}, dan walk-in kini benar-benar DITUTUP seperti kunjungan lain
 * alih-alih dibiarkan menggantung. Pagar tambahannya satu — {@link #requireWalkInSettled}.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CheckoutServiceImpl implements CheckoutService {

    /** §8.2 — prefiks dokumen FOC. */
    private static final String FOC_PREFIX = "FC";

    private final FocTransactionRepository focTransactionRepository;
    private final FocItemRepository focItemRepository;
    private final FocPhotoRepository focPhotoRepository;
    private final InvoiceRepository invoiceRepository;
    private final DocumentNumberClient documentNumberClient;
    private final FileStorageClient fileStorageClient;
    private final StockClient stockClient;
    private final SalesLabeler labeler;
    private final VisitGuard visitGuard;

    @Override
    @Transactional
    public CheckoutResponse checkout(CheckoutRequest request, UUID salesUserId) {
        /*
         * Kunjungan dibaca LEBIH DULU, sebab tripnya diturunkan dari sana — bukan diterima
         * dari klien. Trip yang bisa diketik pemanggil membuat foto milik trip lain bisa lolos
         * validasi key (§17.2), yang justru satu-satunya pagar yang mengikat berkas ke
         * perjalanan yang melahirkannya.
         */
        Activity activity = visitGuard.requireOpenActivity(request.activityId(), null,
                salesUserId);
        boolean walkIn = activity.getKind() == ActivityKind.WALK_IN;
        TripClientResponse trip = visitGuard.requireOwnActiveTrip(activity.getTripId(),
                salesUserId, "kunjungan tidak bisa ditutup");

        if (walkIn) {
            requireWalkInSettled(activity);
        }

        FocTransaction foc = createFoc(request, trip, activity, walkIn, salesUserId);

        activity.setStatus(ActivityStatus.COMPLETED);
        activity.setCompletedAt(LocalDateTime.now());
        log.info("Kunjungan {} ({}) ditutup lewat checkout — FOC {}", activity.getId(),
                activity.getKind(), foc == null ? "tidak ada" : foc.getDocNo());

        return new CheckoutResponse(
                activity.getId(),
                activity.getKind(),
                activity.getStatus(),
                foc == null ? null : toResponse(foc));
    }

    /* ────────────────────────────────────────────────────────────────── pagar ── */

    /**
     * Penjualan WALK-IN tidak boleh ditutup selama tagihannya belum lunas (W8, 26 Agu 2026).
     *
     * <p><b>Kenapa penutupannya yang dijaga, bukan cukup kuitansinya.</b> Pagar di
     * {@code ReceiptServiceImpl} menuntut setiap kuitansi walk-in melunasi sekaligus — tetapi
     * ia hanya berlaku pada kuitansi yang BENAR-BENAR dikirim. Yang tidak dijaganya adalah
     * penjualan yang tak pernah dibayar sama sekali: slipnya terbit, barangnya keluar van, dan
     * sales menutup kunjungannya begitu saja. Yang tertinggal adalah tagihan {@code UNPAID}
     * tanpa outlet — piutang yang melekat pada TIDAK SIAPA-SIAPA, sebab penagihan berjalan
     * lewat outlet dan pembeli walk-in tidak meninggalkan alamat untuk didatangi lagi.</p>
     *
     * <p>Pesannya menyebut sisa tagihannya, bukan sekadar bahwa ada yang kurang: sales sedang
     * berdiri di depan pembeli, dan yang dibutuhkannya adalah angka yang harus diterimanya.</p>
     */
    private void requireWalkInSettled(Activity activity) {
        long outstanding = invoiceRepository.sumOutstandingByActivity(activity.getId());
        if (outstanding > 0) {
            throw new BusinessException(ErrorCode.WALK_IN_NOT_SETTLED,
                    "Penjualan walk-in belum lunas; sisa tagihan " + outstanding
                            + ". Terima pembayarannya dulu sebelum menutup penjualan ini");
        }
    }

    /* ──────────────────────────────────────────────────────────────────── FOC ── */

    /**
     * Terbitkan dokumen FOC; {@code null} bila checkout ini memang tak memberikan apa pun.
     *
     * <p>Urutannya disengaja: seluruh penolakan berdiri SEBELUM baris pertama tersimpan, dan
     * gerakan stok berdiri PALING AKHIR. Dokumen yang terbit lalu barangnya gagal bergerak
     * akan di-rollback seluruhnya oleh transaksi; kebalikannya — barang bergerak lalu
     * dokumennya gagal — tidak punya jejak yang bisa menerangkan saldo van yang berkurang.</p>
     */
    private FocTransaction createFoc(CheckoutRequest request, TripClientResponse trip,
                                     Activity activity, boolean walkIn, UUID salesUserId) {
        CheckoutRequest.FocPayload payload = request.foc();
        List<CheckoutRequest.FocPayload.Item> items = payload == null || payload.items() == null
                ? List.of() : payload.items();
        List<String> photoUrls = payload == null || payload.photoUrls() == null
                ? List.of() : payload.photoUrls();

        if (items.isEmpty()) {
            /*
             * Foto tanpa barang ditolak, bukan dibuang diam-diam — lihat catatan kelas.
             * Diperiksa walau `payload` null: klien yang mengirim blok foc kosong berisi foto
             * saja sedang melakukan kesalahan yang perlu diketahuinya.
             */
            if (!photoUrls.isEmpty()) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Foto FOC dikirim tanpa satu pun barang; pilih barangnya atau buang fotonya");
            }
            return null;
        }
        if (photoUrls.isEmpty()) {
            throw new BusinessException(ErrorCode.FOC_PHOTO_REQUIRED);
        }

        // Foto diperiksa SEBELUM apa pun tersimpan: URL yang bukan terbitan kita tidak boleh
        // sempat menempel pada dokumen, walau sesaat. Pola `ActivityServiceImpl.checkIn`.
        fileStorageClient.validateUrls(FileKind.FOC, trip.id(), photoUrls);

        UUID id = payload.id() == null ? UUID.randomUUID() : payload.id();
        if (focTransactionRepository.existsById(id)) {
            /*
             * Id dari klien yang sudah terpakai. Ini BUKAN percobaan ulang yang wajar — retry
             * membawa `X-Idempotency-Key` yang sama dan sudah dijawab filter idempotency
             * sebelum sampai ke sini. Yang sampai ke sini adalah id yang benar-benar dipakai
             * dua kali, dan menimpanya akan menghapus pemberian lain.
             */
            throw new BusinessException(ErrorCode.DUPLICATE_RESOURCE,
                    "FOC dengan id " + id + " sudah ada");
        }

        List<PricedItem> priced = priceItems(items);
        long totalValue = priced.stream().mapToLong(PricedItem::subtotal).sum();
        LocalDateTime givenAt = LocalDateTime.now();

        FocTransaction foc = new FocTransaction();
        foc.setId(id);
        foc.setDocNo(documentNumberClient.next(FOC_PREFIX));
        foc.setActivity(activity);
        /*
         * DDL memaksanya: `foc_walk_in_or_outlet` menolak walk-in yang punya outlet, dan
         * sebaliknya. Outletnya DITURUNKAN dari kunjungan, tidak pernah diterima dari klien —
         * dan sejak 26 Agu 2026 tak ada lagi ternary di sini, sebab kunjungan walk-in memang
         * SUDAH ber-`outletId` null (CHECK `activities_walk_in_or_outlet`). Kedua CHECK itu
         * karena itu tak bisa lagi berselisih.
         */
        foc.setOutletId(activity.getOutletId());
        foc.setTripId(trip.id());
        foc.setWalkIn(walkIn);
        foc.setRecipientName(request.recipientName());
        foc.setRecipientPhone(request.recipientPhone());
        foc.setReason(payload.reason());
        foc.setTotalValue(totalValue);
        foc.setNotes(payload.notes());
        foc.setGivenByUserId(salesUserId);
        foc.setGivenAt(givenAt);
        foc.setCreatedTz(payload.createdTz());
        /*
         * Hasil `save()` yang DIPAKAI, bukan objek yang tadi dirakit — konsekuensi langsung
         * dari id yang ditetapkan klien (§3.1a). Spring Data melihat id tidak null,
         * menyimpulkan entity ini DETACHED, lalu memanggil `merge()`; yang dikembalikan merge
         * adalah salinan MANAGED yang baru, sementara objek asli tetap transient. Baris anak
         * yang menunjuk objek asli karena itu ditolak `TransientPropertyValueException` —
         * 500 tanpa keterangan, dan hanya muncul pada dokumen yang punya baris anak.
         */
        FocTransaction saved = focTransactionRepository.save(foc);

        for (PricedItem item : priced) {
            FocItem row = new FocItem();
            row.setFocTransaction(saved);
            row.setProductId(item.productId());
            row.setQty(item.qty());
            row.setUnitPrice(item.unitPrice());
            focItemRepository.save(row);
        }

        focPhotoRepository.saveAll(photoUrls.stream().map(url -> {
            FocPhoto photo = new FocPhoto();
            photo.setFocTransaction(saved);
            photo.setPhotoUrl(url);
            photo.setCapturedAt(givenAt);
            return photo;
        }).toList());

        moveStockOutOfVan(saved, trip, priced, salesUserId);

        log.info("FOC {} terbit — {} baris, nilai {} ({})", saved.getDocNo(), priced.size(),
                totalValue, walkIn ? "walk-in" : "kunjungan outlet");
        return saved;
    }

    /**
     * Harga barang gratis = {@code products.base_price}, ditetapkan SERVER.
     *
     * <p>Satu panggilan lintas modul untuk seluruh baris (anti N+1, conventions §3.5). Produk
     * yang tak dikenal DITOLAK, tidak dilewati: melewatinya berarti barang benar-benar keluar
     * dari van tanpa satu baris pun yang mencatat apa yang keluar.</p>
     */
    private List<PricedItem> priceItems(List<CheckoutRequest.FocPayload.Item> items) {
        // Baris ganda untuk produk yang sama DIJUMLAHKAN — klien yang mengirim dua baris
        // memang bermaksud keduanya, dan memilih salah satunya membuang barang yang
        // benar-benar diserahkan. Pola `BalanceStockServiceImpl.index`.
        Map<UUID, Integer> qtyByProduct = items.stream().collect(Collectors.toMap(
                CheckoutRequest.FocPayload.Item::productId,
                CheckoutRequest.FocPayload.Item::qty,
                Integer::sum, LinkedHashMap::new));

        Map<UUID, ProductClientResponse> products = labeler.products(qtyByProduct.keySet());
        List<PricedItem> priced = new ArrayList<>();
        for (Map.Entry<UUID, Integer> entry : qtyByProduct.entrySet()) {
            ProductClientResponse product = products.get(entry.getKey());
            if (product == null) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "Produk " + entry.getKey() + " tidak ada di katalog; segarkan lalu ulangi");
            }
            priced.add(new PricedItem(entry.getKey(), entry.getValue(), product.basePrice()));
        }
        return priced;
    }

    /**
     * Barang gratis KELUAR dari ledger, bukan pindah lokasi.
     *
     * <p>{@code toLocationId} null: barangnya sudah menjadi milik penerima, sama seperti qty
     * yang laku pada balance stock. Kondisinya selalu {@code GOOD} (J14) — barang OBBF/rusak
     * tidak diserahkan sebagai contoh maupun bonus.</p>
     *
     * <p>{@code moveAll}, bukan perulangan {@code move}: kegagalan di baris ketiga wajib
     * membatalkan dua baris sebelumnya juga.</p>
     */
    private void moveStockOutOfVan(FocTransaction foc, TripClientResponse trip,
                                   List<PricedItem> items, UUID salesUserId) {
        List<StockClient.MoveCommand> commands = items.stream()
                .map(item -> new StockClient.MoveCommand(
                        item.productId(), trip.vanLocationId(), null, item.qty(),
                        StockCondition.GOOD, StockMovementType.OUT,
                        StockMovementRef.FOC, foc.getId(), foc.getDocNo(),
                        salesUserId, null,
                        // Zona DIWARISI dokumennya — server berjalan UTC, jadi mutasi yang
                        // membaca zona server tampil meleset dari FOC yang melahirkannya.
                        foc.getCreatedTz()))
                .toList();
        stockClient.moveAll(commands);
    }

    /* ─────────────────────────────────────────────────────────────── response ── */

    /**
     * Bentuk response FOC yang baru terbit.
     *
     * <p><b>{@code subtotal} DIHITUNG di sini, tidak dibaca dari entity.</b>
     * {@code foc_items.subtotal} adalah kolom {@code GENERATED ALWAYS} — nilainya baru ada
     * setelah baris kembali dibaca dari database, sementara objek yang baru disimpan masih
     * memegang null. Membacanya apa adanya akan mengirim {@code subtotal: null} pada
     * satu-satunya response yang pasti dilihat sales, yaitu jawaban atas kirimannya
     * sendiri.</p>
     */
    private FocTransactionResponse toResponse(FocTransaction foc) {
        List<FocItem> items = focItemRepository.findByFocTransactionIdIn(List.of(foc.getId()));
        List<FocPhoto> photos = focPhotoRepository.findByFocTransactionIdIn(List.of(foc.getId()));
        Map<UUID, ProductClientResponse> products = labeler.products(
                items.stream().map(FocItem::getProductId).collect(Collectors.toSet()));

        return new FocTransactionResponse(
                foc.getId(), foc.getDocNo(),
                foc.getActivity() == null ? null : foc.getActivity().getId(),
                foc.getOutletId(),
                foc.getOutletId() == null ? null : labeler.outletName(foc.getOutletId()),
                foc.getTripId(), foc.isWalkIn(), foc.getRecipientName(), foc.getReason(),
                foc.getTotalValue(), foc.getNotes(), foc.getGivenAt(),
                items.stream()
                        .map(item -> new FocTransactionResponse.Item(
                                item.getProductId(),
                                SalesLabeler.productName(products, item.getProductId()),
                                item.getQty(), item.getUnitPrice(),
                                (long) item.getQty() * item.getUnitPrice()))
                        .toList(),
                photos.stream()
                        .map(photo -> new FocTransactionResponse.Photo(
                                photo.getId(), photo.getPhotoUrl()))
                        .toList(),
                foc.getGivenByUserId(),
                labeler.userNames(Set.of(foc.getGivenByUserId())).get(foc.getGivenByUserId()),
                foc.getCreatedTz());
    }

    /** Baris yang harganya SUDAH ditetapkan server — bukan lagi angka kiriman klien. */
    private record PricedItem(UUID productId, int qty, long unitPrice) {
        long subtotal() {
            return (long) qty * unitPrice;
        }
    }
}
