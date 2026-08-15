package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.StockTitip;
import com.anekasnack.trip.entity.StockTitipStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

/** Titip barang (API_CONTRACT §6.4). */
public interface StockTitipRepository extends JpaRepository<StockTitip, UUID> {

    /**
     * Daftar berfilter; selaras {@code idx_stock_titips_trip} (V009).
     *
     * <p><b>{@code tripId} opsional dengan sengaja</b>: {@code ?status=OPEN} tanpa
     * {@code tripId} adalah pertanyaan "apa saja yang masih dititipkan di mana pun",
     * dan jawabannya WAJIB memuat titip milik trip yang sudah {@code CLOSED}. Barang
     * yang belum diambil tidak berhenti menjadi milik perusahaan hanya karena
     * perjalanannya selesai (UC-O-17 Alt-A).</p>
     */
    @Query("""
            select t from StockTitip t
            where (:tripId is null or t.trip.id = :tripId)
              and (:status is null or t.status = :status)
            order by t.titipedAt desc
            """)
    Page<StockTitip> search(@Param("tripId") UUID tripId,
                            @Param("status") StockTitipStatus status,
                            Pageable pageable);

    /**
     * Kunci dokumen titip sebelum menaikkan {@code pickedQty} — dua pengambilan yang
     * tiba bersamaan sama-sama membaca sisa yang sama, lalu keduanya lolos guard
     * "tidak melebihi sisa" dan van menerima lebih banyak daripada yang pernah
     * dititipkan. Constraint {@code CHECK (picked_qty <= qty)} menangkap sebagian
     * kasusnya, tetapi sebagai 500 — bukan penolakan yang bisa dibaca sales.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from StockTitip t where t.id = :id")
    Optional<StockTitip> findForUpdate(@Param("id") UUID id);
}
