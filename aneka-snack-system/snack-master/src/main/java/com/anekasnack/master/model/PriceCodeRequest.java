package com.anekasnack.master.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request POST/PUT /price-codes (API_CONTRACT §4.6).
 *
 * <p>Batas panjang MENGIKUTI DDL V001. Tanpanya nilai kelewat panjang lolos Bean
 * Validation lalu menabrak constraint kolom di PostgreSQL — muncul sebagai 500 tanpa
 * nama field, bukan 400 dengan peta field yang bisa ditempelkan form ke isiannya.</p>
 *
 * <p>{@code isActive} TIDAK ada di sini. Isi price code (harga per produk) diubah lewat
 * {@code PUT /price-codes/{id}/items}, dan menonaktifkan sebuah daftar harga tanpa
 * memindahkan outletnya hanya menghasilkan pertanyaan "outlet ini sekarang pakai harga
 * apa?" — yang jawabannya harus jelas, bukan tergantung satu boolean.</p>
 */
public record PriceCodeRequest(
        @NotBlank @Size(max = 10) @Pattern(regexp = "^[A-Za-z0-9-]*$",
                message = "Kode hanya boleh huruf, angka, dan tanda hubung") String code,
        @NotBlank @Size(max = 100) String name,
        String description
) {
}
