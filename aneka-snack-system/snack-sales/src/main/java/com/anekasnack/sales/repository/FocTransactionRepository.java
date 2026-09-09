package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.FocReason;
import com.anekasnack.sales.entity.FocTransaction;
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
 * FOC (pemberian barang gratis) — SISI BACA saja (API_CONTRACT §10.A.2). Penerbitannya
 * hanya lewat {@code POST /checkout}, tidak pernah dari layar back-office.
 */
public interface FocTransactionRepository extends JpaRepository<FocTransaction, UUID> {

    /**
     * Seluruh FOC satu trip — muatan {@code GET /sync/pull} (§15.1), 24 Agu 2026.
     *
     * <p>Sengaja TIDAK menumpang {@link #search}: yang itu mengembalikan {@code Page}, dan
     * cacah totalnya adalah query kedua yang tak dipakai siapa pun di sini. Paket sinkron
     * memang membawa SELURUH dokumen trip berjalan, bukan sehalaman — perangkat yang menerima
     * separuh riwayat tak punya cara mengetahui bahwa separuhnya hilang.</p>
     *
     * <p><b>Yang DIBATALKAN tidak ikut</b> (§7.4, 1 Sep 2026), dan itu cukup untuk
     * menghapusnya dari perangkat: muatan sinkron adalah potret PENUH trip berjalan, jadi
     * dokumen yang absen dari paket akan hilang sendiri dari cache saat paketnya dipasang.
     * Kunjungannya sendiri TETAP dikirim berstatus {@code CANCELED} (§7.5), sehingga sales
     * melihat kunjungan yang batal — bukan kunjungan yang dokumennya raib tanpa keterangan.</p>
     */
    @Query("""
            select f from FocTransaction f
            where f.tripId = :tripId
              and f.canceledAt is null
            order by f.givenAt asc
            """)
    List<FocTransaction> findByTripIdOrderByGivenAtAsc(@Param("tripId") UUID tripId);

    /**
     * Daftar berfilter — SELURUH filternya opsional, termasuk lingkupnya.
     *
     * <p>Sengaja TANPA lingkup wajib, berbeda dari {@code InvoiceRepository.search} dan
     * {@code ActivityRepository.search} yang menuntut {@code outletId} ATAU
     * {@code tripId}. Keduanya adalah lensa per-outlet/per-trip; ini LAPORAN. "Berapa
     * banyak barang gratis keluar bulan ini" memang pertanyaan se-perusahaan, dan
     * mewajibkan lingkup membuat laporan itu mustahil tanpa menyebut trip satu per
     * satu.</p>
     *
     * <p>{@code f.activity.id} — {@code activity} adalah relasi {@code @ManyToOne}, bukan
     * UUID polos seperti {@code outletId}/{@code tripId} di sebelahnya.</p>
     *
     * <p><b>Batas waktunya di-{@code cast} eksplisit.</b> Ditulis polos sebagai
     * {@code :from is null or …}, PostgreSQL menolak SELURUH query dengan
     * {@code could not determine data type of parameter} begitu batasnya null: parameter
     * yang hanya muncul di sisi kiri {@code is null} tidak punya konteks tipe apa pun.
     * UUID dan enum di atasnya lolos karena driver mengirimkan tipenya sendiri; timestamp
     * tidak. Alasan yang sama sudah dicatat di {@code TripExpenseRepository.search}.</p>
     *
     * <p>{@code givenAt desc} ditetapkan di query: tanpa urutan eksplisit PostgreSQL bebas
     * mengembalikan baris berbeda antar panggilan, dan paginasi jadi tidak stabil —
     * sebuah baris bisa muncul dua kali atau tidak sama sekali saat pengguna berpindah
     * halaman.</p>
     */
    @Query("""
            select f from FocTransaction f
            where (:activityId is null or f.activity.id = :activityId)
              and (:tripId is null or f.tripId = :tripId)
              and (:outletId is null or f.outletId = :outletId)
              and (:reason is null or f.reason = :reason)
              and (cast(:from as LocalDateTime) is null or f.givenAt >= :from)
              and (cast(:to as LocalDateTime) is null or f.givenAt < :to)
            order by f.givenAt desc
            """)
    Page<FocTransaction> search(@Param("activityId") UUID activityId,
                                @Param("tripId") UUID tripId,
                                @Param("outletId") UUID outletId,
                                @Param("reason") FocReason reason,
                                @Param("from") LocalDateTime from,
                                @Param("to") LocalDateTime to,
                                Pageable pageable);

    /**
     * Rekap per alasan atas filter yang SAMA dengan {@link #search} — dihitung di
     * database, satu query untuk SELURUH hasil filter, bukan untuk satu halaman.
     *
     * <p>Inilah titik yang paling mudah salah di endpoint ini: menjumlahkan
     * {@code page.getContent()} membuat laporan bulan dengan 300 FOC melaporkan angka 20
     * baris pertama saja — dan tak ada yang terlihat salah di layar, sebab jumlahnya
     * memang cocok dengan baris yang terlihat.</p>
     *
     * <p>Nilai DAN cacah dibawa sekaligus supaya ketiga angka {@code FocListSummary}
     * ({@code totalValue}, {@code totalTransactions}, {@code byReason}) lahir dari satu
     * query yang sama — tiga query terpisah bisa menyimpang bila data berubah di
     * antaranya.</p>
     *
     * <p>Alasan tanpa satu pun FOC TIDAK muncul sebagai baris ({@code group by}); rekapnya
     * memang PARSIAL (§10.A.2). Mengisinya nol memberi kesan pernah ada padahal
     * tidak.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.FocReasonTotal(
                       f.reason, coalesce(sum(f.totalValue), 0L), count(f))
            from FocTransaction f
            where (:activityId is null or f.activity.id = :activityId)
              and (:tripId is null or f.tripId = :tripId)
              and (:outletId is null or f.outletId = :outletId)
              and (:reason is null or f.reason = :reason)
              and (cast(:from as LocalDateTime) is null or f.givenAt >= :from)
              and (cast(:to as LocalDateTime) is null or f.givenAt < :to)
            group by f.reason
            """)
    List<FocReasonTotal> sumByReason(@Param("activityId") UUID activityId,
                                     @Param("tripId") UUID tripId,
                                     @Param("outletId") UUID outletId,
                                     @Param("reason") FocReason reason,
                                     @Param("from") LocalDateTime from,
                                     @Param("to") LocalDateTime to);

    /**
     * Σ nilai FOC per TRIP pada {@code [from, to)} — komponen {@code focValue} performa
     * sales (UC-O-23 §2.1).
     *
     * <p>Batch dan {@code group by}, bukan satu query per trip: pemanggilnya merangkum
     * seluruh trip milik SETIAP sales aktif sekaligus, dan versi per-trip menjadi N+1 yang
     * tumbuh mengikuti jumlah sales dikali jumlah trip.</p>
     *
     * <p>Batasnya WAJIB terisi di sini, berbeda dari {@link #sumByReason} yang seluruh
     * filternya opsional — karena itu tanpa {@code cast(:from as LocalDateTime)}: parameter
     * yang muncul di sisi kiri {@code is null} yang butuh cast itu memang tidak ada.
     * Penyaringnya {@code given_at}, stempel waktu dokumen itu sendiri.</p>
     *
     * <p><b>Yang DIBATALKAN dikecualikan sejak 1 Sep 2026.</b> Catatan lama di sini berbunyi
     * "FOC tidak punya status batal, jadi tak ada yang perlu dikecualikan"; pembatalan
     * kunjungan (§7.4) mencabutnya. FOC yang batal barangnya sudah ditarik kembali ke van,
     * jadi menghitungnya membebani penilaian sales dengan barang gratis yang tak pernah
     * benar-benar diberikan. Trip tanpa FOC cukup ABSEN dari hasil.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.TripFocTotal(
                       f.tripId, coalesce(sum(f.totalValue), 0L))
            from FocTransaction f
            where f.tripId in :tripIds
              and f.givenAt >= :from
              and f.givenAt < :to
              and f.canceledAt is null
            group by f.tripId
            """)
    List<TripFocTotal> sumByTripsBetween(@Param("tripIds") Collection<UUID> tripIds,
                                         @Param("from") LocalDateTime from,
                                         @Param("to") LocalDateTime to);

    /**
     * FOC terbaru dari sekumpulan trip pada {@code [from, to)}, terbaru dulu — daftar
     * dokumen di halaman drill-down performa sales (§2.2).
     *
     * <p>Sengaja TIDAK menumpang {@link #search}: filter di sana melayani SATU trip dan
     * mengembalikan {@code Page}, sementara halaman ini merangkum beberapa trip sekaligus
     * dan hanya memajang beberapa baris terbaru — cacah total milik {@code Page} adalah
     * query kedua yang hasilnya tidak dipakai siapa pun.</p>
     *
     * <p>Jumlah baris dibatasi pemanggil lewat {@code Pageable}, dijalankan DB sebagai
     * {@code LIMIT}. Urutan {@code givenAt desc} ditetapkan di query, alasan yang sama
     * dengan {@link #search}: tanpa urutan eksplisit PostgreSQL bebas mengembalikan baris
     * berbeda antar panggilan, sehingga "20 terbaru" bisa berisi baris yang berbeda-beda
     * setiap kali halaman dibuka.</p>
     */
    @Query("""
            select f from FocTransaction f
            where f.tripId in :tripIds
              and f.givenAt >= :from
              and f.givenAt < :to
            order by f.givenAt desc
            """)
    List<FocTransaction> findRecentByTrips(@Param("tripIds") Collection<UUID> tripIds,
                                           @Param("from") LocalDateTime from,
                                           @Param("to") LocalDateTime to,
                                           Pageable pageable);

    /**
     * Seluruh FOC sebuah kunjungan — bahan pembatalan (§7.4).
     *
     * <p>Sengaja bukan {@link #search}: pembatalan butuh seluruh barisnya sekaligus, dan
     * halaman kedua yang terlewat berarti barang gratis yang tak ikut ditarik kembali ke van
     * sementara kunjungannya sudah dinyatakan batal.</p>
     *
     * <p>Yang sudah batal IKUT terjaring — penyaringnya di service, yang memang harus bisa
     * membedakan "tak ada FOC" dari "FOC-nya sudah dibatalkan sebelumnya".</p>
     */
    @Query("select f from FocTransaction f where f.activity.id = :activityId")
    List<FocTransaction> findByActivityId(@Param("activityId") UUID activityId);

    /**
     * Transaksi FOC pada {@code [from, to)} untuk ekspor Laporan FOC (UC-O-26 §19),
     * terlama dulu.
     *
     * <p><b>FOC yang DIBATALKAN IKUT</b> — menyimpang dari {@link #search} yang melayani
     * layar owner. Bedanya disengaja: layar menjawab "apa yang berlaku sekarang",
     * sedangkan berkas ini menjawab "apa yang pernah terjadi", dan nomor dokumen yang
     * bolong harus bisa dijelaskan ke pemeriksa. Perakit berkas WAJIB memajang kolom
     * {@code canceledAt}; baris batal yang tak bertanda akan dijumlahkan pembacanya
     * sebagai barang yang benar-benar diberikan.
     *
     * <p>Batas atas EKSKLUSIF dan urutan MENAIK — alasan yang sama seperti
     * {@code InvoiceRepository.searchForExport}.
     */
    @Query("""
            select f from FocTransaction f
            where f.givenAt >= :from
              and f.givenAt < :to
              and (:outletId is null or f.outletId = :outletId)
              and (:reason is null or f.reason = :reason)
            order by f.givenAt asc
            """)
    List<FocTransaction> searchForExport(@Param("from") LocalDateTime from,
                                         @Param("to") LocalDateTime to,
                                         @Param("outletId") UUID outletId,
                                         @Param("reason") FocReason reason,
                                         Pageable pageable);

    /**
     * Rekap FOC atas SELURUH hasil saringan, dengan pembatalan DIPISAH.
     *
     * <p>{@code canceledValue} tidak dikurangkan dari {@code totalValue}: pembaca yang
     * hanya melihat angka bersih tak bisa membedakan bulan tanpa pembatalan dari bulan
     * yang pembatalannya persis sebesar tambahannya.
     *
     * <p>Penyaringnya WAJIB tetap identik dengan {@link #searchForExport}.
     */
    @Query("""
            select new com.anekasnack.sales.repository.FocExportTotal(
                       count(f),
                       coalesce(sum(f.totalValue), 0L),
                       coalesce(sum(case when f.canceledAt is not null then 1L else 0L end), 0L),
                       coalesce(sum(case when f.canceledAt is not null then f.totalValue else 0L end), 0L))
            from FocTransaction f
            where f.givenAt >= :from
              and f.givenAt < :to
              and (:outletId is null or f.outletId = :outletId)
              and (:reason is null or f.reason = :reason)
            """)
    FocExportTotal sumForExport(@Param("from") LocalDateTime from,
                                @Param("to") LocalDateTime to,
                                @Param("outletId") UUID outletId,
                                @Param("reason") FocReason reason);

    /**
     * Pecahan rekap FOC per alasan, atas saringan yang SAMA dengan {@link #sumForExport}.
     *
     * <p>Alasan tanpa satu pun FOC TIDAK muncul sebagai baris ({@code group by}) —
     * rekapnya memang PARSIAL, aturan yang sama dengan {@link #sumByReason}. Mengisinya
     * nol memberi kesan pernah ada padahal tidak.
     */
    @Query("""
            select new com.anekasnack.sales.repository.FocReasonTotal(
                       f.reason, coalesce(sum(f.totalValue), 0L), count(f))
            from FocTransaction f
            where f.givenAt >= :from
              and f.givenAt < :to
              and (:outletId is null or f.outletId = :outletId)
              and (:reason is null or f.reason = :reason)
            group by f.reason
            """)
    List<FocReasonTotal> sumByReasonForExport(@Param("from") LocalDateTime from,
                                              @Param("to") LocalDateTime to,
                                              @Param("outletId") UUID outletId,
                                              @Param("reason") FocReason reason);
}
