package com.anekasnack.master.model;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response price code (API_CONTRACT §4.6).
 *
 * <p>{@code itemCount} & {@code outletCount} dihitung BACKEND dalam satu query agregat
 * per halaman (conventions.md §1 — angka agregat selalu dari BE). Menghitungnya di
 * layar mustahil benar: daftar hanya memuat satu halaman, dan outlet yang memakai
 * sebuah code tidak pernah ikut dikirim.</p>
 *
 * <p>{@code items} hanya terisi pada {@code GET /price-codes/{id}}; pada daftar ia
 * {@code null} — mengirim seluruh isi setiap code di halaman berarti mengirim ratusan
 * baris untuk menampilkan satu angka.</p>
 */
public record PriceCodeResponse(
        UUID id,
        String code,
        String name,
        String description,
        boolean isActive,
        /** Berapa produk yang punya harga khusus di sini. Sisanya memakai harga dasar. */
        long itemCount,
        /** Berapa outlet memakai code ini. 0 = satu-satunya yang aman dihapus. */
        long outletCount,
        LocalDateTime createdAt,
        List<PriceCodeItemResponse> items
) {
}
