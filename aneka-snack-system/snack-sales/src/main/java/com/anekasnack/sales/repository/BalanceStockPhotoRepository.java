package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.BalanceStockPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Foto bukti balance stock.
 *
 * <p><b>Disaring per KUNJUNGAN, lalu dikelompokkan pemanggil per (kunjungan, slip).</b>
 * Menyaring langsung dengan pasangannya menuntut {@code where (activity_id, quotation_id) in
 * ((…),(…))} — bentuk yang tidak punya padanan JPQL, dan yang lebih menentukan:
 * {@code quotation_id} boleh null, sehingga pasangan ber-null tak pernah cocok dengan
 * {@code IN} mana pun. Satu kunjungan paling banyak memuat segelintir balance, jadi
 * menyaring per kunjungan tidak membawa baris berlebih yang berarti.</p>
 */
public interface BalanceStockPhotoRepository extends JpaRepository<BalanceStockPhoto, UUID> {

    /** Urut {@code capturedAt asc} — alasan sama {@code QuotationPhotoRepository}. */
    @Query("""
            select p from BalanceStockPhoto p
            where p.activity.id in :activityIds
            order by p.capturedAt asc
            """)
    List<BalanceStockPhoto> findByActivityIdIn(@Param("activityIds") Collection<UUID> activityIds);
}
