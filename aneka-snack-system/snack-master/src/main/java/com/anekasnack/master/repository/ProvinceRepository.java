package com.anekasnack.master.repository;

import com.anekasnack.master.entity.Province;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

/** Data referensi — tanpa soft delete, jadi tidak ada @SQLRestriction yang menyaring. */
public interface ProvinceRepository extends JpaRepository<Province, UUID> {

    /**
     * Pencarian dropdown (API_CONTRACT §4.8). Hanya provinsi aktif yang boleh MUNCUL
     * sebagai pilihan baru; yang sudah terlanjur dipakai outlet lama tetap terbaca
     * lewat {@code findById} pada jalur label.
     *
     * <p>{@code namePattern} sudah lowercase + berpola {@code %...%} dari service —
     * lihat catatan OutletRepository soal lower(bytea).</p>
     */
    @Query("""
            select p from Province p
            where p.isActive = true
              and (:namePattern is null or lower(p.name) like :namePattern)
            """)
    Page<Province> search(@Param("namePattern") String namePattern, Pageable pageable);

    /**
     * Seluruh provinsi aktif, terurut nama — bahan {@code ProvinceClient} untuk muatan
     * {@code /sync/pull}.
     *
     * <p>Tanpa paginasi dengan sengaja: 38 baris, dan perangkat lapangan membutuhkan
     * SELURUHNYA sekaligus supaya form outlet baru bisa diisi tanpa jaringan. Urutan
     * ditetapkan di sini, bukan di klien, agar dua perangkat memajang daftar yang sama.</p>
     */
    @Query("select p from Province p where p.isActive = true order by p.name asc")
    List<Province> findAllActive();
}
