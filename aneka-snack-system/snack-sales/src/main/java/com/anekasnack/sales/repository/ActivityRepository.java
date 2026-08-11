package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Activity;
import com.anekasnack.sales.entity.ActivityKind;
import com.anekasnack.sales.entity.ActivityStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

/**
 * Kunjungan sales ke outlet — SISI BACA saja (API_CONTRACT §7). Check-in/checkout
 * dilakukan aplikasi mobile, bukan layar back-office.
 */
public interface ActivityRepository extends JpaRepository<Activity, UUID> {

    /**
     * Riwayat kunjungan, terbaru dulu. Ketiga filter OPSIONAL — {@code null} berarti
     * "jangan saring menurut dimensi itu".
     *
     * <p>Kunjungan CANCELED ikut: pembatalan adalah bagian dari riwayat lapangan yang
     * justru perlu dilihat owner (sales datang tapi toko tutup), bukan baris rusak
     * yang pantas disembunyikan. Layar yang membedakannya lewat status.</p>
     *
     * <p><b>Kenapa {@code outletId} tidak lagi wajib.</b> Sejak 12 Agu 2026 walk-in
     * JUGA sebuah activity, dan CHECK di DDL memaksa {@code kind = 'WALK_IN'} punya
     * {@code outlet_id IS NULL}. Predikat lama {@code a.outletId = :outletId} tidak
     * pernah benar untuk baris itu — {@code NULL = ?} selalu unknown di SQL — sehingga
     * seluruh penjualan walk-in mustahil terbaca lewat endpoint mana pun, berapa pun
     * nilai yang dikirim. Menyaringnya lewat {@code :outletId is null or …} membuat
     * "satu lini masa per trip" — kunjungan outlet dan walk-in berdampingan — benar-benar
     * bisa dirakit.</p>
     */
    @Query("""
            select a from Activity a
            where (:outletId is null or a.outletId = :outletId)
              and (:tripId is null or a.tripId = :tripId)
              and (:kind is null or a.kind = :kind)
              and (:status is null or a.status = :status)
            order by a.checkInAt desc
            """)
    Page<Activity> search(@Param("outletId") UUID outletId,
                          @Param("tripId") UUID tripId,
                          @Param("kind") ActivityKind kind,
                          @Param("status") ActivityStatus status,
                          Pageable pageable);
}
