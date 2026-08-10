package com.anekasnack.master.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.util.List;
import java.util.UUID;

/**
 * Request PUT /price-codes/{id}/items (API_CONTRACT §4.6) — GANTI SELURUH ISI.
 *
 * <p>Sengaja replace-penuh, bukan upsert per baris: layar menyunting beberapa harga
 * sekaligus lalu menyimpan satu kali, dan "hapus harga khusus" jadi sekadar
 * mengosongkan isian — tanpa endpoint delete tersendiri. Produk yang TIDAK ada di
 * payload berarti kembali memakai {@code products.base_price}.</p>
 *
 * <p>{@code items} boleh KOSONG (bukan {@code @NotEmpty}): mengosongkan seluruh daftar
 * adalah perintah yang sah — "price code ini tidak lagi mengubah harga apa pun".</p>
 */
public record PriceCodeItemRequest(
        @NotNull List<@Valid Item> items
) {
    public record Item(
            @NotNull UUID productId,
            /** Rupiah utuh. Nol SAH (barang promo), negatif tidak. */
            @NotNull @PositiveOrZero Long price
    ) {
    }
}
