package com.anekasnack.master.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/**
 * Request POST/PUT /products (API_CONTRACT §4.4). Harga Rupiah utuh.
 *
 * <p><b>{@code sku} OPSIONAL pada POST.</b> Kosong berarti "buatkan kodenya" —
 * service menurunkannya dari {@code sku_prefix} kategori lalu menomorinya. Nomor
 * ditetapkan SAAT SIMPAN, bukan dipesan lebih dulu: form yang ditinggal pengguna
 * akan meninggalkan lubang nomor, dan dua owner yang membuka form bersamaan bisa
 * mendapat nomor yang sama. Pada PUT, {@code sku} kosong berarti kode lama
 * dipertahankan — bukan permintaan penomoran ulang.</p>
 *
 * <p>Batas {@code @Size} mengikuti DDL {@code products} (V001). Tanpa ini, input
 * kepanjangan lolos validasi lalu muncul sebagai 500 dari lapisan DB, bukan 400
 * yang bisa diperbaiki pengguna.</p>
 */
public record ProductRequest(
        @Size(max = 50) String sku,
        @NotBlank @Size(max = 200) String name,
        @NotNull UUID categoryId,
        @NotNull @PositiveOrZero Long basePrice,
        @Size(max = 20) String unit,
        @PositiveOrZero Integer lowStockThreshold,
        String description
) {
}
