package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.SwapPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Foto bukti swap — diambil BATCH untuk sekumpulan swap sekaligus (anti N+1), pola yang
 * sama dengan {@code QuotationPhotoRepository.findByQuotationIdIn}.
 */
public interface SwapPhotoRepository extends JpaRepository<SwapPhoto, UUID> {

    /**
     * Urut {@code createdAt asc} — foto bukti dibaca sebagai urutan kejadian, dan tanpa
     * urutan eksplisit PostgreSQL bebas menukar susunannya antar panggilan sehingga
     * "foto pertama" berarti foto berbeda tiap kali dokumennya dibuka.
     */
    @Query("""
            select p from SwapPhoto p
            where p.swap.id in :swapIds
            order by p.createdAt asc
            """)
    List<SwapPhoto> findBySwapIdIn(@Param("swapIds") Collection<UUID> swapIds);
}
