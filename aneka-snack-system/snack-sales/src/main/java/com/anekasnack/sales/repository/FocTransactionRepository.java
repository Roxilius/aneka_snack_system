package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.FocReason;
import com.anekasnack.sales.entity.FocTransaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * FOC (pemberian barang gratis) — SISI BACA saja (API_CONTRACT §10.A.2). Penerbitannya
 * hanya lewat {@code POST /checkout}, tidak pernah dari layar back-office.
 */
public interface FocTransactionRepository extends JpaRepository<FocTransaction, UUID> {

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
}
