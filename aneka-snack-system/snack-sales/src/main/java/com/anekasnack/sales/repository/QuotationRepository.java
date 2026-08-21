package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Quotation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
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
            order by q.createdAt desc
            """)
    Page<Quotation> search(@Param("activityId") UUID activityId,
                           @Param("tripId") UUID tripId,
                           Pageable pageable);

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
}
