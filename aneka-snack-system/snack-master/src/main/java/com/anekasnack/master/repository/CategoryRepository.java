package com.anekasnack.master.repository;

import com.anekasnack.master.entity.Category;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

/** @SQLRestriction pada Category otomatis menyaring baris ter-soft-delete. */
public interface CategoryRepository extends JpaRepository<Category, UUID> {

    /** Cek duplikat nama antar baris aktif (partial unique index V001). */
    Optional<Category> findByNameIgnoreCase(String name);

    /**
     * Cek awalan SKU antar baris AKTIF.
     *
     * <p>Berbeda dari {@code ProductRepository.skuTaken}, di sini penyaringan
     * {@code @SQLRestriction} justru BENAR: index-nya memang partial
     * ({@code WHERE deleted_at IS NULL}), jadi awalan milik kategori terhapus memang
     * boleh dipakai lagi. Yang tidak boleh didaur ulang adalah SKU produk, bukan
     * awalan kategori.</p>
     */
    Optional<Category> findBySkuPrefixIgnoreCase(String skuPrefix);

    /**
     * Pencarian dropdown & daftar (API_CONTRACT §4.3). Dropdown kategori menampilkan
     * 6 baris lalu mencari sisanya di server — mekanisme yang sama dengan provinsi dan
     * outlet, sehingga komponen combobox tidak perlu tahu berapa besar daftarnya.
     *
     * <p>{@code namePattern} sudah lowercase + berpola {@code %...%} dari service —
     * lihat catatan OutletRepository soal lower(bytea).</p>
     */
    @Query("""
            select c from Category c
            where (:namePattern is null
                   or lower(c.name) like :namePattern
                   or lower(c.skuPrefix) like :namePattern)
            """)
    Page<Category> search(@Param("namePattern") String namePattern, Pageable pageable);
}
