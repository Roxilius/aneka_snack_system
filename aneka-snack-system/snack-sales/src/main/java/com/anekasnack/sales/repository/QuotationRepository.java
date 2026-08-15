package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Quotation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
}
