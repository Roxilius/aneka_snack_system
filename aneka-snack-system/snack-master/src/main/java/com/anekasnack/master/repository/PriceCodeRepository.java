package com.anekasnack.master.repository;

import com.anekasnack.master.entity.PriceCode;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

/** @SQLRestriction pada PriceCode otomatis menyaring baris ter-soft-delete. */
public interface PriceCodeRepository extends JpaRepository<PriceCode, UUID> {

    /**
     * Cek duplikat kode antar baris AKTIF (partial unique index V001).
     *
     * <p>Sama seperti awalan SKU kategori dan BERBEDA dari SKU produk: kode milik
     * price code terhapus memang boleh dipakai lagi, karena index-nya partial
     * ({@code WHERE deleted_at IS NULL}).</p>
     */
    Optional<PriceCode> findByCodeIgnoreCase(String code);

    /**
     * Pencarian daftar & dropdown (API_CONTRACT §4.6) — kode ATAU nama, karena owner
     * menyebut daftar ini dengan keduanya ("A" maupun "grosir").
     *
     * <p>{@code pattern} sudah lowercase + berpola {@code %...%} dari service — lihat
     * catatan OutletRepository soal lower(bytea).</p>
     */
    @Query("""
            select pc from PriceCode pc
            where (:pattern is null
                   or lower(pc.code) like :pattern
                   or lower(pc.name) like :pattern)
            """)
    Page<PriceCode> search(@Param("pattern") String pattern, Pageable pageable);
}
