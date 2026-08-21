package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Kunjungan sales ke outlet — SISI BACA saja (API_CONTRACT §7). Check-in/checkout
 * dilakukan aplikasi mobile, bukan layar back-office.
 */
public interface ActivityRepository extends JpaRepository<Activity, UUID> {

    /**
     * Riwayat kunjungan, terbaru dulu. Ketiga filter OPSIONAL — {@code null} berarti
     * "jangan saring menurut dimensi itu".
     *
     * <p>Kunjungan CANCELED ikut: pembatalan adalah bagian dari riwayat lapangan yang
     * justru perlu dilihat owner (sales datang tapi toko tutup), bukan baris rusak
     * yang pantas disembunyikan. Layar yang membedakannya lewat status.</p>
     *
     * <p><b>Kenapa {@code outletId} tidak lagi wajib.</b> Sejak 12 Agu 2026 walk-in
     * JUGA sebuah activity, dan CHECK di DDL memaksa {@code kind = 'WALK_IN'} punya
     * {@code outlet_id IS NULL}. Predikat lama {@code a.outletId = :outletId} tidak
     * pernah benar untuk baris itu — {@code NULL = ?} selalu unknown di SQL — sehingga
     * seluruh penjualan walk-in mustahil terbaca lewat endpoint mana pun, berapa pun
     * nilai yang dikirim. Menyaringnya lewat {@code :outletId is null or …} membuat
     * "satu lini masa per trip" — kunjungan outlet dan walk-in berdampingan — benar-benar
     * bisa dirakit.</p>
     */
    @Query("""
            select a from Activity a
            where (:outletId is null or a.outletId = :outletId)
              and (:tripId is null or a.tripId = :tripId)
              and (:kind is null or a.kind = :kind)
              and (:status is null or a.status = :status)
            order by a.checkInAt desc
            """)
    Page<Activity> search(@Param("outletId") UUID outletId,
                          @Param("tripId") UUID tripId,
                          @Param("kind") ActivityKind kind,
                          @Param("status") ActivityStatus status,
                          Pageable pageable);

    /**
     * Cacah outlet UNIK yang dilayani sekumpulan trip pada {@code [from, to)}, beserta
     * rata-rata lama kunjungannya — dua KPI performa sales (UC-O-23 §2.1).
     *
     * <p><b>Dipanggil PER GRUP, dan itu memang bentuk yang benar</b> (K3).
     * {@code COUNT(DISTINCT …)} tidak bisa dilipat dari hasil per-trip: outlet yang
     * dikunjungi pada dua trip milik sales yang sama akan tercacah dua kali, dan angkanya
     * membesar tanpa satu pun tanda bahwa ia salah. Perulangannya ada DI DALAM modul ini —
     * yang dilarang adalah memanggil modul tetangga di dalam loop (conventions.md §3.5),
     * bukan mengulang query lokal.</p>
     *
     * <p><b>Ketiga predikat status adalah DEFINISI "kunjungan", bukan sekadar filter</b>
     * (V011 baris 37–41 + TECH_DEBT T-11): {@code kind = 'OUTLET_VISIT'} membuang walk-in
     * yang memang tak punya outlet, {@code service_type = 'NORMAL'} membuang kunjungan yang
     * tokonya tutup, dan {@code status = 'COMPLETED'} membuang yang ditinggal setengah
     * jalan. Melonggarkan salah satunya membuat sales yang berkeliling tanpa melayani
     * siapa pun tampak sama produktifnya dengan yang melayani.</p>
     *
     * <p>Penyaring waktunya {@code check_in_at} — stempel kunjungan itu sendiri, sejalan
     * dengan dokumen lain yang disaring oleh {@code issued_at}/{@code given_at}. Batas atas
     * EKSKLUSIF supaya periode berurutan tidak menghitung ganda kunjungan yang jatuh persis
     * di perbatasan tengah malam.</p>
     *
     * <p><b>Native, bukan JPQL</b>, dengan alasan yang sama seperti
     * {@code InvoiceRepository.sumByDayBetween}: selisih dua timestamp tidak punya bentuk
     * portabel di JPQL. Rata-ratanya dikembalikan dalam DETIK dan dibulatkan SEKALI di
     * service — merata-ratakan angka yang sudah dibulatkan menggeser hasilnya. Hasil
     * {@code AVG} di-cast eksplisit ke {@code double precision} supaya tipenya tidak
     * bergantung pada versi PostgreSQL ({@code EXTRACT(EPOCH …)} mengembalikan
     * {@code numeric} sejak PG 14, {@code double precision} sebelumnya).</p>
     *
     * <p>Agregat tanpa {@code GROUP BY} selalu membalas TEPAT satu baris — juga ketika tak
     * satu pun kunjungan cocok. Baris itu berisi {@code 0} dan {@code null}, dan {@code null}
     * di sana BERMAKNA: "belum ada kunjungan selesai", bukan 0 menit.</p>
     */
    @Query(value = """
            SELECT COUNT(DISTINCT a.outlet_id)                                          AS visited_outlets,
                   CAST(AVG(EXTRACT(EPOCH FROM (a.completed_at - a.check_in_at)))
                        AS double precision)                                            AS avg_duration_seconds
            FROM sales.activities a
            WHERE a.trip_id IN (:tripIds)
              AND a.kind = 'OUTLET_VISIT'
              AND a.service_type = 'NORMAL'
              AND a.status = 'COMPLETED'
              AND a.check_in_at >= :from
              AND a.check_in_at < :to
            """, nativeQuery = true)
    ActivityVisitRow summarizeVisits(@Param("tripIds") Collection<UUID> tripIds,
                                     @Param("from") LocalDateTime from,
                                     @Param("to") LocalDateTime to);

    /**
     * ID outlet yang sudah dilayani sekumpulan trip — HIMPUNANNYA, bukan cacahnya
     * (API_CONTRACT §14.3).
     *
     * <p><b>Kenapa daftar id, padahal {@link #summarizeVisits} sudah membalas angkanya.</b>
     * Dashboard sales menghitung "outlet rute yang belum disinggahi" sebagai SELISIH
     * HIMPUNAN, dan selisih itu tidak bisa diturunkan dari dua angka: kunjungan ke outlet
     * DI LUAR rute — outlet baru yang dibuka sales sendiri (UC-S-05) — akan mengurangi sisa
     * kunjungannya tanpa satu pun perhentian rute benar-benar dilayani. Angkanya tetap
     * masuk akal, hanya salah.</p>
     *
     * <p><b>Ketiga predikat statusnya SAMA PERSIS dengan {@link #summarizeVisits}</b>, dan
     * kesamaan itu wajib dijaga: keduanya tampil berdampingan di satu layar sebagai
     * "dikunjungi" dan "tersisa", dan definisi kunjungan yang berbeda membuat jumlah
     * keduanya tidak pernah cocok dengan isi rutenya.</p>
     *
     * <p><b>TANPA rentang waktu, dengan sengaja</b> — berbeda dari {@link #summarizeVisits}.
     * Yang ditanya "sudah pernah disinggahi selama trip ini", bukan "hari ini": outlet yang
     * dilayani kemarin tidak kembali menjadi pekerjaan hari ini hanya karena jendela
     * dashboard berpindah.</p>
     *
     * <p>{@code outletId is not null} ditulis eksplisit meski {@code kind = 'OUTLET_VISIT'}
     * sudah menjaminnya lewat CHECK di DDL: yang dikembalikan di sini adalah kunci untuk
     * dicocokkan, dan satu null yang lolos akan menjadi anggota himpunan yang tak pernah
     * cocok dengan outlet mana pun — sekaligus meledak di {@code Collectors.toSet} versi
     * mana pun yang menolak null.</p>
     */
    @Query("""
            select distinct a.outletId from Activity a
            where a.tripId in :tripIds
              and a.kind = com.anekasnack.sales.entity.ActivityKind.OUTLET_VISIT
              and a.serviceType = com.anekasnack.sales.entity.ActivityServiceType.NORMAL
              and a.status = com.anekasnack.sales.entity.ActivityStatus.COMPLETED
              and a.outletId is not null
            """)
    List<UUID> findVisitedOutletIds(@Param("tripIds") Collection<UUID> tripIds);
}
