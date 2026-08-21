package com.anekasnack.master.repository;

import com.anekasnack.master.client.PriceCodeItemClientResponse;
import com.anekasnack.master.entity.PriceCodeItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Isi price code. Tidak punya soft delete: menghapus item memang keras — artinya
 * produk itu kembali ke {@code products.base_price}.
 */
public interface PriceCodeItemRepository extends JpaRepository<PriceCodeItem, UUID> {

    /**
     * Isi satu price code, produk ikut di-fetch untuk nama & SKU di response.
     *
     * <p>{@code join fetch} (bukan left join) SENGAJA: {@code @SQLRestriction} pada
     * Product ikut berlaku, sehingga item milik produk yang sudah di-soft-delete tidak
     * ikut terhitung. Tanpa itu daftar menampilkan "4 dari 9" untuk price code yang
     * sebenarnya hanya memberi harga pada 3 produk yang masih ada.</p>
     */
    @Query("select i from PriceCodeItem i join fetch i.product p where i.priceCode.id = :priceCodeId")
    List<PriceCodeItem> findByPriceCodeId(@Param("priceCodeId") UUID priceCodeId);

    /**
     * Isi BEBERAPA price code sekaligus — bahan {@code PriceClient.itemsByPriceCodes}
     * untuk paket {@code GET /sync/pull} (§15.1).
     *
     * <p>Satu query untuk seluruh price code yang dipakai outlet yang ikut terkirim,
     * bukan {@link #findByPriceCodeId} di dalam perulangan: versi per-price-code adalah
     * N+1 yang baru terasa setelah golongan harga bertambah, dan pemanggilnya justru
     * jalur sinkron yang dipanggil setiap kali sales membuka aplikasi.</p>
     *
     * <p><b>{@code join} biasa, bukan {@code join fetch}</b> — berbeda dari
     * {@link #findByPriceCodeId} yang memang butuh nama &amp; SKU produk untuk response
     * layar. Di sini yang dikirim hanya {@code productId}, dan meng-hydrate seluruh
     * entity produk untuk itu hanya menambah pekerjaan. Join-nya tetap ada dengan alasan
     * yang sama seperti di sana: {@code @SQLRestriction} pada Product ikut berlaku,
     * sehingga item milik produk yang sudah di-soft-delete tidak ikut terkirim ke
     * perangkat — harga untuk barang yang tak lagi ada di katalog.</p>
     */
    @Query("""
            select new com.anekasnack.master.client.PriceCodeItemClientResponse(
                       i.priceCode.id, p.id, i.price)
            from PriceCodeItem i join i.product p
            where i.priceCode.id in :priceCodeIds
            """)
    List<PriceCodeItemClientResponse> findClientItemsByPriceCodeIds(
            @Param("priceCodeIds") Collection<UUID> priceCodeIds);

    /** Satu produk muncul di price code mana saja — sumber kartu harga di detail produk. */
    @Query("""
            select i from PriceCodeItem i
            join fetch i.priceCode pc
            join fetch i.product p
            where p.id = :productId
            """)
    List<PriceCodeItem> findByProductId(@Param("productId") UUID productId);

    /** Resolusi harga efektif: harga produk ini di dalam price code tersebut. */
    Optional<PriceCodeItem> findByPriceCodeIdAndProductId(UUID priceCodeId, UUID productId);

    /**
     * Jumlah produk berharga per price code — SATU query untuk seluruh halaman daftar,
     * bukan N query per baris. Produk ter-soft-delete tidak ikut (lihat findByPriceCodeId).
     */
    @Query("""
            select new com.anekasnack.master.repository.IdCount(i.priceCode.id, count(i))
            from PriceCodeItem i join i.product p
            where i.priceCode.id in :priceCodeIds
            group by i.priceCode.id
            """)
    List<IdCount> countByPriceCodeIds(@Param("priceCodeIds") Collection<UUID> priceCodeIds);

    /**
     * Kosongkan isi sebuah price code sebelum ditulis ulang (PUT /items = replace penuh).
     * Bukan {@code deleteBy…} turunan nama: yang itu memuat seluruh entity dulu.
     */
    @Modifying
    @Query("delete from PriceCodeItem i where i.priceCode.id = :priceCodeId")
    void deleteByPriceCodeId(@Param("priceCodeId") UUID priceCodeId);
}
