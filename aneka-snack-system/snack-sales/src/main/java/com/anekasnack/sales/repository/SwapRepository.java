package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Swap;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

/** Tukar barang (API_CONTRACT §11.5) — sisi baca & muatan {@code /sync/pull}. */
public interface SwapRepository extends JpaRepository<Swap, UUID> {

    /**
     * Swap dalam satu lingkup. Keempat penyaring opsional di JPQL dan dijaga service
     * ("salah satu wajib"), pola yang sama dengan {@code QuotationRepository.search} —
     * tanpa penjagaan itu, permintaan tanpa lingkup mengembalikan SELURUH swap
     * se-perusahaan lewat endpoint yang dirancang untuk satu kunjungan.
     *
     * <p>{@code createdAt desc}: terbaru dulu, dan urutan eksplisit itu yang membuat
     * paginasinya stabil — tanpanya PostgreSQL bebas menukar susunan antar panggilan.</p>
     */
    @Query("""
            select s from Swap s
            where (:activityId is null or s.activity.id = :activityId)
              and (:tripId is null or s.tripId = :tripId)
              and (:outletId is null or s.outletId = :outletId)
              and (:quotationId is null or s.quotation.id = :quotationId)
            order by s.createdAt desc
            """)
    Page<Swap> search(@Param("activityId") UUID activityId,
                      @Param("tripId") UUID tripId,
                      @Param("outletId") UUID outletId,
                      @Param("quotationId") UUID quotationId,
                      Pageable pageable);

    /**
     * Swap yang dicatat pada sebuah trip — bahan {@code /sync/pull} (§15.1).
     *
     * <p>Cukup {@code trip_id}, tanpa himpunan kedua seperti
     * {@code QuotationRepository.findVisitDocumentsByTrip}: swap TUNTAS SEKETIKA, jadi ia
     * tak pernah menutup dokumen milik trip lain — yang ditutupnya adalah dirinya sendiri,
     * pada saat ia dibuat.</p>
     *
     * <p><b>Yang DIBATALKAN tidak ikut</b> (§7.4, 1 Sep 2026) — alasan yang sama dengan
     * {@code FocTransactionRepository.findByTripIdOrderByGivenAtAsc}: paket sinkron adalah
     * potret PENUH trip berjalan, jadi dokumen yang absen dari paket hilang sendiri dari
     * cache perangkat.</p>
     */
    @Query("""
            select s from Swap s
            where s.tripId = :tripId
              and s.canceledAt is null
            order by s.createdAt asc
            """)
    List<Swap> findByTrip(@Param("tripId") UUID tripId);

    /**
     * Seluruh swap yang dicatat di sebuah kunjungan — bahan pembatalan (§7.4).
     *
     * <p>Sengaja bukan {@link #search}: pembatalan butuh seluruh barisnya sekaligus, dan
     * halaman kedua yang terlewat berarti swap yang stoknya tak ikut dibalik sementara
     * kunjungannya sudah dinyatakan batal.</p>
     *
     * <p>Yang sudah batal ikut terjaring — penyaringnya ada di service, yang memang harus
     * bisa membedakan "tak ada swap" dari "swap-nya sudah dibatalkan sebelumnya".</p>
     */
    @Query("select s from Swap s where s.activity.id = :activityId")
    List<Swap> findByActivityId(@Param("activityId") UUID activityId);
}
