package com.anekasnack.master.model;

import java.util.UUID;

/**
 * Satu harga produk di dalam sebuah price code (API_CONTRACT §4.6).
 *
 * <p>Identitas price code IKUT dibawa meski di dalam {@link PriceCodeResponse} ia
 * mengulang induknya. Alasannya: bentuk yang sama juga dipakai
 * {@code GET /price-codes/items?productId=}, tempat pertanyaannya justru terbalik —
 * "produk ini muncul di price code mana saja, berapa". Satu bentuk berarti satu skema
 * boundary di frontend dan satu jalur yang bisa salah, bukan dua yang mirip.</p>
 *
 * <p>{@code productSku}/{@code productName} didenormalisasi seperti
 * {@code provinceName} pada {@link OutletResponse}: halaman detail price code
 * menampilkan seluruh produk, dan tanpa ini setiap baris butuh panggilan sendiri.</p>
 */
public record PriceCodeItemResponse(
        UUID priceCodeId,
        String priceCodeCode,
        String priceCodeName,
        UUID productId,
        String productSku,
        String productName,
        long price
) {
}
