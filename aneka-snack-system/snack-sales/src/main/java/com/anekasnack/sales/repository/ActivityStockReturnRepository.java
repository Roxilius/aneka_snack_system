package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.ActivityStockReturn;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Baris retur balance stock (§9.1) — apa yang benar-benar dihitung ulang di rak toko.
 *
 * <p>Barisnya tersimpan walau seluruh qty-nya NOL, dan itu bukan pemborosan: nol yang
 * tercatat berarti "produk ini sudah dihitung dan memang habis", sedangkan barisnya yang
 * absen berarti "tidak ada yang pernah menghitungnya". Perbedaan itu satu-satunya bahan yang
 * dipunyai owner bila kelak outlet menyanggah tagihannya.</p>
 */
public interface ActivityStockReturnRepository extends JpaRepository<ActivityStockReturn, UUID> {

    /** Seluruh baris retur milik satu slip — dipakai layar riwayat balance. */
    @Query("""
            select r from ActivityStockReturn r
            where r.quotationId = :quotationId
            order by r.createdAt asc
            """)
    List<ActivityStockReturn> findByQuotationId(@Param("quotationId") UUID quotationId);

    /**
     * Halaman DOKUMEN balance stock (§9.2) — satu baris hasil per
     * {@code (activity_id, quotation_id)}, bukan per baris produk.
     *
     * <p><b>Kenapa yang dipaginasi grup, bukan baris.</b> Satu balance menulis sebanyak
     * produk-slip baris sekaligus. Memaginasi baris membelah dokumen di batas halaman: sales
     * yang menarik halaman berikutnya melihat balance yang sama muncul dua kali, masing-masing
     * dengan separuh produknya — dua dokumen yang keduanya berbentuk sah, jadi tak ada yang
     * terlihat salah. Barisnya diambil terpisah lewat {@link #findByActivityIdIn}.</p>
     *
     * <p><b>Native, bukan JPQL.</b> Jumlah halamannya adalah cacah GRUP, dan JPQL tidak punya
     * cara menghitungnya: {@code count(distinct …)} hanya menerima satu ekspresi, sedangkan
     * kuncinya dua kolom yang salah satunya boleh null — menggabungkannya jadi satu teks akan
     * MENELAN grup ber-{@code quotation_id} null, sebab penggabungan apa pun dengan null
     * menghasilkan null dan {@code COUNT} melewati null. Subquery di {@code FROM} hanya
     * tersedia di SQL.</p>
     *
     * <p><b>Setiap parameter opsional dibungkus {@code CAST}</b> — tanpa itu Postgres tidak
     * punya apa pun untuk menyimpulkan tipe parameter yang bernilai null dan menolak query
     * dengan {@code could not determine data type}, persis pada pemanggilan yang paling umum
     * (menyaring per trip saja). Alasan yang sama dicatat di
     * {@link ReceivableRepository#searchAging}.</p>
     *
     * <p><b>Keempat saringannya bertumpu pada index yang SUDAH ADA</b>, tak satu pun menuntut
     * index baru (V011: {@code idx_activity_stock_returns_activity},
     * {@code idx_activity_stock_returns_quotation}, {@code idx_activities_trip_status},
     * {@code idx_activities_outlet}). Saya sempat menduga {@code tripId} tak tertopang karena
     * kolomnya berada di tabel seberang; dugaan itu KELIRU — {@code trip_id} adalah kolom
     * DEPAN {@code idx_activities_trip_status}, jadi jalurnya "saring activities per trip lalu
     * ambil returnnya lewat index activity_id". Dicatat di sini supaya tidak diperiksa ulang
     * dari nol.</p>
     *
     * <p><b>Urutan ditetapkan di sini, bukan lewat {@code Pageable}</b> (alasan yang sama
     * seperti {@link ReceivableRepository#searchAging}: Spring menempelkan sort klien ke ekor
     * SQL native apa adanya). Terbaru dulu, sama dengan daftar quotation & invoice. Dua kolom
     * kunci ikut jadi pemecah seri supaya urutannya STABIL: layar mobile menariknya sebagai
     * infinite scroll, dan dua dokumen ber-timestamp sama yang bertukar tempat antar-tarikan
     * membuat satu dokumen terlewat sementara yang lain tampil dua kali.</p>
     */
    @Query(value = """
            SELECT r.activity_id      AS "activityId",
                   r.quotation_id     AS "quotationId",
                   MIN(r.created_at)  AS "createdAt",
                   a.created_tz       AS "activityCreatedTz"
            FROM sales.activity_stock_returns r
            JOIN sales.activities a ON a.id = r.activity_id
            WHERE (CAST(:activityId AS uuid) IS NULL OR r.activity_id = CAST(:activityId AS uuid))
              AND (CAST(:tripId AS uuid) IS NULL OR a.trip_id = CAST(:tripId AS uuid))
              AND (CAST(:outletId AS uuid) IS NULL OR a.outlet_id = CAST(:outletId AS uuid))
              AND (CAST(:quotationId AS uuid) IS NULL OR r.quotation_id = CAST(:quotationId AS uuid))
            GROUP BY r.activity_id, r.quotation_id, a.created_tz
            ORDER BY MIN(r.created_at) DESC, r.activity_id DESC, r.quotation_id DESC NULLS LAST
            """,
            countQuery = """
            SELECT COUNT(*)
            FROM (
                SELECT 1
                FROM sales.activity_stock_returns r
                JOIN sales.activities a ON a.id = r.activity_id
                WHERE (CAST(:activityId AS uuid) IS NULL OR r.activity_id = CAST(:activityId AS uuid))
                  AND (CAST(:tripId AS uuid) IS NULL OR a.trip_id = CAST(:tripId AS uuid))
                  AND (CAST(:outletId AS uuid) IS NULL OR a.outlet_id = CAST(:outletId AS uuid))
                  AND (CAST(:quotationId AS uuid) IS NULL OR r.quotation_id = CAST(:quotationId AS uuid))
                GROUP BY r.activity_id, r.quotation_id
            ) t
            """,
            nativeQuery = true)
    Page<BalanceStockDocumentRow> searchDocuments(@Param("activityId") UUID activityId,
                                                  @Param("tripId") UUID tripId,
                                                  @Param("outletId") UUID outletId,
                                                  @Param("quotationId") UUID quotationId,
                                                  Pageable pageable);

    /**
     * Seluruh baris retur milik sekumpulan kunjungan — pengisi
     * {@link #searchDocuments} setelah halaman dokumennya ditetapkan.
     *
     * <p><b>Disaring per ACTIVITY, bukan per pasangan {@code (activity, quotation)}.</b>
     * Menyaring per pasangan menuntut {@code (a, b) IN ((…), (…))}, dan bentuk itu TIDAK
     * PERNAH cocok untuk pasangan yang komponennya null — grup ber-{@code quotationId} null
     * akan hilang barisnya sambil tetap tampil sebagai dokumen, yakni dokumen kosong yang
     * terbaca sebagai balance tanpa satu pun produk. Menyaring per activity mengambil sedikit
     * lebih banyak (balance LAIN di kunjungan yang sama, yang jumlahnya satu-dua), dan
     * kelebihannya dibuang di service.</p>
     *
     * <p>Urut {@code createdAt} lalu {@code id}: dua baris satu dokumen bisa berbagi timestamp
     * yang sama persis, dan tanpa pemecah seri urutan produk di dalam satu dokumen bebas
     * berubah antar-panggilan.</p>
     */
    @Query("""
            select r from ActivityStockReturn r
            where r.activity.id in :activityIds
            order by r.createdAt asc, r.id asc
            """)
    List<ActivityStockReturn> findByActivityIdIn(@Param("activityIds") Collection<UUID> activityIds);

    /**
     * Seluruh baris retur sebuah TRIP — bahan {@code /sync/pull} (§15.1), 23 Agu 2026.
     *
     * <p>Tanpa penyaring status maupun qty: baris ber-{@code 0/0/0} IKUT, sebab ia pernyataan
     * "produk ini sudah dihitung, ternyata laku habis" — berbeda dari produk yang tak pernah
     * dihitung, dan pembedaan itulah yang menopang aturan "yang tak dihitung ditagihkan
     * penuh". Menyaringnya di sini membuat perangkat tak bisa memajang pembedaan yang justru
     * dicari saat outlet menyanggah tagihannya.</p>
     *
     * <p>Urut {@code createdAt} lalu {@code id}: dua baris satu dokumen bisa berbagi timestamp
     * yang sama persis, dan tanpa pemecah seri urutan produk di dalam satu dokumen bebas
     * berubah antar-sinkron — yang terbaca sebagai dokumen yang "berubah sendiri".</p>
     *
     * <p><b>Yang DIBATALKAN tidak ikut</b> (§7.4, 1 Sep 2026), berpasangan dengan penyaring
     * {@code VOID} di {@code QuotationRepository.findVisitDocumentsByTrip}. Keduanya harus
     * disaring bersamaan: baris balance yang tertinggal sementara slipnya absen akan menunjuk
     * dokumen yang tak ada di perangkat.</p>
     */
    @Query("""
            select r from ActivityStockReturn r
            where r.activity.tripId = :tripId
              and r.canceledAt is null
            order by r.createdAt asc, r.id asc
            """)
    List<ActivityStockReturn> findByTripId(@Param("tripId") UUID tripId);
}
