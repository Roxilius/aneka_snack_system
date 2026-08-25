package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.QuotationPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Foto bukti slip — diambil BATCH untuk sekumpulan slip sekaligus (anti N+1), pola yang
 * sama dengan {@code ActivityPhotoRepository.findByActivityIdIn}.
 */
public interface QuotationPhotoRepository extends JpaRepository<QuotationPhoto, UUID> {

    /**
     * Urut {@code capturedAt asc} — foto bukti dibaca sebagai urutan kejadian, dan tanpa
     * urutan eksplisit PostgreSQL bebas menukar susunannya antar panggilan sehingga
     * "foto pertama" berarti foto berbeda tiap kali dokumennya dibuka.
     */
    @Query("""
            select p from QuotationPhoto p
            where p.quotation.id in :quotationIds
            order by p.capturedAt asc
            """)
    List<QuotationPhoto> findByQuotationIdIn(@Param("quotationIds") Collection<UUID> quotationIds);
}
