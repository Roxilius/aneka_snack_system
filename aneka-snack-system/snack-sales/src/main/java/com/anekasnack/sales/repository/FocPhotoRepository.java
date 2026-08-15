package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.FocPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Foto bukti FOC — diambil BATCH untuk sehalaman transaksi sekaligus (anti N+1), pola
 * yang sama dengan {@code ActivityPhotoRepository.findByActivityIdIn}.
 */
public interface FocPhotoRepository extends JpaRepository<FocPhoto, UUID> {

    /**
     * Urut {@code capturedAt asc} — foto bukti dibaca sebagai urutan kejadian, dan tanpa
     * urutan eksplisit PostgreSQL bebas menukar susunannya antar panggilan sehingga
     * "foto pertama" berarti foto berbeda tiap kali halaman dimuat ulang.
     */
    @Query("""
            select p from FocPhoto p
            where p.focTransaction.id in :focTransactionIds
            order by p.capturedAt asc
            """)
    List<FocPhoto> findByFocTransactionIdIn(
            @Param("focTransactionIds") Collection<UUID> focTransactionIds);
}
