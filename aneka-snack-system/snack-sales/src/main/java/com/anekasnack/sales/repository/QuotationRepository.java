package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Quotation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Sisi BACA quotation (Stock In Slip) — dibuka 14 Agu 2026 bersama halaman detail
 * kunjungan (UC-O-18a).
 */
public interface QuotationRepository extends JpaRepository<Quotation, UUID> {

    /**
     * Quotation dalam satu lingkup: {@code activityId} ATAU {@code tripId}.
     *
     * <p>Keduanya opsional di JPQL dan dijaga service ("salah satu wajib"), pola yang
     * sama dengan {@code ActivityRepository.search}. Tanpa penjagaan itu, query tanpa
     * lingkup mengembalikan SELURUH quotation se-perusahaan lewat endpoint yang
     * dirancang untuk satu kunjungan.</p>
     *
     * <p>{@code createdAt desc} — quotation terbaru dulu, sama dengan daftar invoice.
     * Tanpa urutan eksplisit PostgreSQL bebas mengembalikan baris berbeda antar
     * panggilan, dan paginasi jadi tidak stabil.</p>
     */
    @Query("""
            select q from Quotation q
            where (:activityId is null or q.activity.id = :activityId)
              and (:tripId is null or q.tripId = :tripId)
              and (:outletId is null or q.outletId = :outletId)
              and (:isReturned is null or q.isReturned = :isReturned)
            order by q.createdAt desc
            """)
    Page<Quotation> search(@Param("activityId") UUID activityId,
                           @Param("tripId") UUID tripId,
                           @Param("outletId") UUID outletId,
                           @Param("isReturned") Boolean isReturned,
                           Pageable pageable);

    /**
     * Quotation yang BELUM di-balance di sebuah outlet — bahan menu Balance stock (J10/J16),
     * dan penjaga "satu slip terbuka per outlet".
     *
     * <p><b>Sengaja LINTAS TRIP.</b> Konsinyasi ditinggal di trip lalu dan diselesaikan pada
     * kunjungan berikutnya, yang lazimnya trip yang berbeda (PRD §10.11 FR-SALES-02);
     * menyaringnya per trip akan menyembunyikan persis dokumen yang dicari sales saat ia
     * berdiri di depan rak.</p>
     *
     * <p>{@code VOID} dikecualikan: quotation yang dibatalkan bersama kunjungannya (§7.4)
     * bukan pekerjaan yang tertinggal, dan menahannya berarti outlet itu tak bisa dijualkan
     * apa pun lagi selamanya.</p>
     *
     * <p>Terlama dulu — bila invarian "satu terbuka" pernah terlanggar, yang ditawarkan
     * layar adalah yang paling lama menggantung.</p>
     */
    @Query("""
            select q from Quotation q
            where q.outletId = :outletId
              and q.isReturned = false
              and q.status <> com.anekasnack.sales.entity.QuotationStatus.VOID
            order by q.createdAt asc
            """)
    List<Quotation> findOpenByOutlet(@Param("outletId") UUID outletId);

    /**
     * Σ nilai surat jalan yang lahir dari sekumpulan trip — KPI "penjualan" dashboard
     * sales (API_CONTRACT §14.3), sejak 19 Agu 2026.
     *
     * <p><b>TANPA rentang waktu, dengan sengaja.</b> Dashboard sales adalah potret TRIP
     * YANG SEDANG DIJALANI, bukan laporan periode: yang ditanyakan "berapa yang sudah
     * keluar sepanjang perjalanan ini", dan menyaringnya per hari membuat barang yang
     * dititipkan kemarin lenyap dari capaian trip yang masih berjalan hari ini.</p>
     *
     * <p><b>Tak ada status yang dikecualikan</b>, dan itu bukan kelalaian:
     * {@code quotations.status} hanya mengenal {@code PENDING} dan {@code SUCCESS} (CHECK
     * constraint V011 §3.7) — tidak ada keadaan batal. Keduanya sama-sama barang yang sudah
     * keluar dari van. Bila status batal kelak ditambahkan ke skema, DI SINI tempatnya
     * dibuang, sebab di sinilah "mana yang dianggap barang keluar" didefinisikan.</p>
     *
     * <p>{@code coalesce} untuk kasus TIDAK ADA BARIS sama sekali: {@code SUM} atas
     * himpunan kosong bernilai null, dan null yang dibalas ke {@code long} melempar NPE
     * saat unboxing — persis keadaan trip yang baru berangkat, yang justru paling sering
     * membuka layar ini.</p>
     */
    @Query("""
            select coalesce(sum(q.subtotal), 0L) from Quotation q
            where q.tripId in :tripIds
            """)
    long sumSubtotalByTrips(@Param("tripIds") Collection<UUID> tripIds);

    /**
     * Slip milik sebuah trip DITAMBAH slip yang ditutup balance trip itu — bahan
     * {@code /sync/pull} (§15.1), 23 Agu 2026.
     *
     * <p><b>Dua himpunan, dan yang kedua yang mudah terlupa.</b> Balance pada trip berjalan
     * menutup slip konsinyasi yang lahir pada trip SEBELUMNYA — itu bentuk normalnya, sebab
     * titipan dihitung pada kunjungan berikutnya. Tanpa himpunan kedua, baris balance di
     * perangkat menyebut slip yang tak ada di sana, dan layar hanya bisa menulis "slip yang
     * tidak diketahui" tepat pada dokumen yang paling perlu ditelusuri.</p>
     *
     * <p>Termasuk slip yang SUDAH diretur — berbeda dari muatan sync yang lama. Yang terbuka
     * menjawab "apa yang masih tertinggal di toko"; yang ini menjawab "apa yang terjadi di
     * kunjungan itu", dan slip tertutup justru bagian terbesar dari jawaban kedua.</p>
     */
    @Query("""
            select distinct q from Quotation q
            where q.tripId = :tripId
               or q.id in (
                   select r.quotationId from ActivityStockReturn r
                   where r.activity.tripId = :tripId and r.quotationId is not null
               )
            order by q.createdAt asc
            """)
    List<Quotation> findVisitDocumentsByTrip(@Param("tripId") UUID tripId);
}
