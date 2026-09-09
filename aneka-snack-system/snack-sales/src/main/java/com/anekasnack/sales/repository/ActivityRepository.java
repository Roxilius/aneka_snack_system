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

    /**
     * Kunjungan satu trip beserta koordinat check-in-nya, urut waktu — bahan monitor trip
     * ({@code SalesTripClient.activitiesByTrip}, UC-O-18b).
     *
     * <p><b>JPQL, bukan native</b> — berbeda dari {@link #summarizeVisits}. Yang di sana
     * terpaksa native karena selisih dua timestamp tidak punya bentuk portabel di JPQL; di
     * sini tidak ada satu pun ekspresi seperti itu, hanya proyeksi kolom apa adanya, dan
     * native tanpa alasan berarti kehilangan pemeriksaan nama field saat kompilasi pada
     * query yang menyebut sepuluh kolom sekaligus.</p>
     *
     * <p><b>Constructor expression, bukan {@code List<Activity>}.</b> Yang dibutuhkan hanya
     * sepuluh kolom, sementara entity membawa serta relasi malasnya — dan pemanggilnya ada
     * di modul LAIN, sehingga baris yang lolos sebagai entity akan menyentuh proxy di luar
     * session dan melahirkan query per baris pada layar yang justru dibuka berulang kali
     * untuk memantau satu trip.</p>
     *
     * <p><b>Ketiga predikat "definisi kunjungan" milik {@link #findVisitedOutletIds}
     * sengaja TIDAK dipakai di sini</b>, dan itu bukan kelalaian. Yang di sana menjawab
     * "outlet mana yang sudah DILAYANI" — pertanyaan penilaian, yang harus membuang
     * kunjungan setengah jalan dan toko yang tutup. Yang di sini menjawab "di mana sales
     * sudah berhenti" — pertanyaan pemantauan, dan justru kunjungan yang belum selesai
     * ({@code STARTED}) adalah posisi TERKINI yang paling dicari owner. Menyaringnya
     * dengan {@code status = 'COMPLETED'} membuat peta selalu tertinggal satu perhentian.</p>
     *
     * <p><b>Yang DIBUANG hanya kunjungan batal</b> ({@code canceledAt is not null}, §7.4):
     * seluruh dokumennya sudah dibalik, dan titiknya yang tetap berdiri di peta membuat
     * owner menelepon sales tentang toko yang pembatalannya justru sudah tercatat.</p>
     *
     * <p>Urutan {@code checkInAt} MENAIK ditetapkan di sini, bukan di service: pemanggil
     * mencari posisi berkoordinat terakhir dengan menelusuri larik dari belakang, dan
     * urutan yang ditentukan di dua tempat pasti menyimpang di salah satunya.</p>
     *
     * <p><b>Cacah foto ikut sebagai SUBQUERY berkorelasi di dalam select, bukan pembacaan
     * kedua.</b> Monitor hanya perlu MENCACAH bukti, tidak merendernya (UC-O-18 E2), dan
     * cacah itu satu-satunya hal dari {@code sales.activity_photos} yang dibutuhkan. Bentuk
     * ini menghasilkan SATU pernyataan SQL untuk seluruh trip — database mengerjakan
     * subquery-nya sebagai bagian dari rencana yang sama (indeks
     * {@code idx_activity_photos_activity} sudah ada, V011:84) — sedangkan menanyakan
     * cacahnya per kunjungan menjadi N+1 pada layar yang disegarkan berulang kali selama
     * sales di jalan. {@code LEFT JOIN} + {@code GROUP BY} akan menjawab hal yang sama,
     * tetapi menuntut kesembilan kolom lain ikut disebut di {@code group by} — daftar yang
     * harus dijaga tetap sinkron dengan constructor expression di atasnya, dan yang lupa
     * disinkronkan tidak gagal melainkan menggandakan baris.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.TripActivityRow(
                       a.id, a.outletId, a.kind, a.serviceType, a.status,
                       a.checkInAt, a.completedAt, a.checkInLat, a.checkInLng, a.createdTz,
                       (select count(p) from ActivityPhoto p where p.activity.id = a.id))
            from Activity a
            where a.tripId = :tripId
              and a.canceledAt is null
            order by a.checkInAt asc
            """)
    List<TripActivityRow> findByTripOrderByCheckIn(@Param("tripId") UUID tripId);

    /**
     * Outlet mana saja dari {@code outletIds} yang sudah punya kunjungan pada
     * {@code tripIds} — bahan guard "outlet yang sedang dikunjungi tak boleh dikeluarkan
     * dari rute" ({@code SalesTripClient.outletIdsWithActivityInTrips}).
     *
     * <p>{@code distinct}: satu outlet bisa dikunjungi beberapa kali dalam satu trip, dan
     * yang ditanyakan hanya ADA atau TIDAK.</p>
     *
     * <p><b>Kunjungan batal tidak dihitung</b> ({@code canceledAt is null}, §7.4) — alasan
     * yang sama dengan {@link #findByTripOrderByCheckIn}: seluruh dokumennya sudah dibalik,
     * jadi tak ada apa pun yang rusak bila outletnya dikeluarkan dari rute.</p>
     *
     * <p>Walk-in tak pernah ikut dengan sendirinya: {@code outletId}-nya null, sehingga ia
     * mustahil cocok dengan id mana pun di {@code outletIds}.</p>
     */
    @Query("""
            select distinct a.outletId from Activity a
            where a.outletId in :outletIds
              and a.tripId in :tripIds
              and a.canceledAt is null
            """)
    List<UUID> findOutletIdsWithActivity(@Param("outletIds") Collection<UUID> outletIds,
                                         @Param("tripIds") Collection<UUID> tripIds);
}
