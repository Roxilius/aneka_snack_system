package com.anekasnack.master.repository;

import com.anekasnack.master.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** @SQLRestriction pada Product otomatis menyaring baris ter-soft-delete. */
public interface ProductRepository extends JpaRepository<Product, UUID> {

    /**
     * Cek SKU terpakai yang MENEMBUS soft delete.
     *
     * <p>Native, dan itu bukan selera: {@code sku} punya UNIQUE global di DB (termasuk
     * baris ter-soft-delete, API_CONTRACT §4.4), sedangkan derived query JPA apa pun
     * ikut disaring {@code @SQLRestriction("deleted_at IS NULL")} milik entity. Versi
     * JPA-nya membuat SKU produk yang sudah dihapus LOLOS guard service lalu menabrak
     * constraint DB — muncul sebagai 500, bukan 409 yang bisa dijelaskan ke pengguna.</p>
     */
    @Query(value = "select exists(select 1 from master.products where lower(sku) = lower(:sku))",
            nativeQuery = true)
    boolean skuTaken(@Param("sku") String sku);

    /** Varian untuk update: SKU milik produk yang sedang diubah tidak dihitung bentrok. */
    @Query(value = """
            select exists(select 1 from master.products
                          where lower(sku) = lower(:sku) and id <> :exceptId)
            """, nativeQuery = true)
    boolean skuTakenByOther(@Param("sku") String sku, @Param("exceptId") UUID exceptId);

    /**
     * Nomor urut tertinggi yang sudah dipakai untuk sebuah awalan, mis. {@code KRP-0018}
     * → 18. Ikut membaca baris ter-soft-delete DAN kode yang diketik manual, sehingga
     * nomor berikutnya tidak pernah menabrak keduanya.
     *
     * <p>Sengaja TANPA tabel counter: counter akan menyimpang begitu ada satu SKU manual
     * yang kebetulan mengikuti pola yang sama, dan penyimpangan itu baru terasa sebagai
     * 409 misterius berbulan-bulan kemudian. Membaca max selalu memberi nomor bebas.</p>
     */
    @Query(value = """
            select coalesce(max(substring(sku from '^' || :prefix || '-([0-9]{4})$')::int), 0)
            from master.products
            """, nativeQuery = true)
    int highestSkuSeq(@Param("prefix") String prefix);

    /**
     * Kunci transaksi per awalan SKU. Dilepas otomatis saat commit/rollback.
     *
     * <p>Tanpa ini, dua permintaan bersamaan sama-sama membaca max yang sama lalu
     * mengusulkan nomor identik — satu di antaranya gagal di constraint. Advisory lock
     * dipilih daripada mengunci baris karena yang perlu diserialkan adalah PENOMORAN,
     * bukan sebuah baris tertentu.</p>
     */
    @Query(value = """
            select 1 from (select pg_advisory_xact_lock(hashtext('sku:' || :prefix))) locked
            """, nativeQuery = true)
    int lockSkuSequence(@Param("prefix") String prefix);

    /** Guard: kategori yang masih dipakai produk aktif tidak boleh dihapus. */
    boolean existsByCategoryId(UUID categoryId);

    Optional<Product> findBySku(String sku);

    /**
     * List berfilter (API_CONTRACT §4.4) — join fetch category agar
     * categoryName terisi tanpa N+1; countQuery terpisah tanpa fetch agar
     * penghitungan tidak meng-hydrate entity. Filter selaras index
     * idx_products_category_id / idx_products_active.
     *
     * <p>{@code searchPattern} sudah lowercase + berpola {@code %...%} dari
     * service — lihat catatan OutletRepository soal lower(bytea).</p>
     */
    @Query(value = """
            select p from Product p join fetch p.category c
            where (:categoryId is null or c.id = :categoryId)
              and (:searchPattern is null
                   or lower(p.name) like :searchPattern
                   or lower(p.sku) like :searchPattern)
              and (:isActive is null or p.isActive = :isActive)
            """,
            countQuery = """
            select count(p) from Product p
            where (:categoryId is null or p.category.id = :categoryId)
              and (:searchPattern is null
                   or lower(p.name) like :searchPattern
                   or lower(p.sku) like :searchPattern)
              and (:isActive is null or p.isActive = :isActive)
            """)
    Page<Product> search(@Param("categoryId") UUID categoryId,
                         @Param("searchPattern") String searchPattern,
                         @Param("isActive") Boolean isActive,
                         Pageable pageable);

    /** Produk aktif (soft-deleted tersaring @SQLRestriction) — dasar forecast §14.4. */
    List<Product> findByIsActiveTrue();

    /** Join fetch category untuk response tunggal tanpa query kedua. */
    @Query("select p from Product p join fetch p.category where p.id = :id")
    Optional<Product> findByIdWithCategory(@Param("id") UUID id);
}
