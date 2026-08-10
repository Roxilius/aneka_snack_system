package com.anekasnack.master.client;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Kontrak baca produk untuk modul lain (stock/trip/sales) — mis. validasi
 * item quotation atau ambang low-stock. Produk soft-deleted tidak pernah
 * dikembalikan.
 */
public interface ProductClient {

    Optional<ProductClientResponse> getProduct(UUID productId);

    /**
     * Ambil banyak produk sekaligus (anti N+1 lintas modul) — dipakai stock
     * saat mengisi productName sehalaman balance / low-stock. Kunci map =
     * productId; produk soft-deleted atau id tak dikenal tidak muncul di map
     * (pemanggil memperlakukannya sebagai tak ada).
     */
    Map<UUID, ProductClientResponse> getProducts(Collection<UUID> productIds);

    /**
     * Seluruh produk AKTIF — dipakai reporting menghitung forecast saat pemanggil tidak
     * menyaring satu produk tertentu (API_CONTRACT §14.4).
     *
     * <p>Sengaja tanpa paging: forecast memang menilai seluruh katalog sekaligus, dan
     * katalog Aneka berukuran puluhan produk. Bila kelak menembus ribuan, yang berubah
     * adalah kontrak ini — bukan pemanggil yang diam-diam kehilangan sebagian produk.</p>
     */
    List<ProductClientResponse> listActiveProducts();
}
