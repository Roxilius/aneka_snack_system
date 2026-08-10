package com.anekasnack.master.model;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Request POST/PUT /outlets (API_CONTRACT §4.5).
 * Status tidak dikirim klien: sales → PENDING_APPROVAL, owner → ACTIVE.
 *
 * <p>Batas panjang MENGIKUTI DDL V001 dan sebelumnya tidak ada sama sekali. Tanpanya
 * nilai kelewat panjang lolos Bean Validation lalu menabrak constraint kolom di
 * PostgreSQL — muncul sebagai 500 tanpa nama field, bukan 400 dengan peta field yang
 * bisa ditempelkan form ke isian yang salah.</p>
 *
 * <p>{@code latitude}/{@code longitude} dibatasi ke rentang koordinat yang sah dan ke
 * {@code DECIMAL(10,7)}: 7 angka di belakang koma sudah ~1 cm, dan nilai yang lebih
 * presisi hanya akan dibulatkan diam-diam oleh DB.</p>
 */
public record OutletRequest(
        @Size(max = 20) String code,
        @NotBlank @Size(max = 200) String name,
        @NotBlank String address,
        @NotBlank @Size(max = 100) String city,
        @NotNull UUID provinceId,
        /**
         * Daftar harga yang dipakai outlet ini (§4.6). OPSIONAL — {@code null} berarti
         * seluruh produk memakai harga dasar, dan mengirim {@code null} pada PUT memang
         * MELEPAS penetapan yang ada (bukan "biarkan seperti semula").
         */
        UUID priceCodeId,
        @Size(max = 100) String contactPerson,
        @Size(max = 20) String contactPhone,
        @DecimalMin("-90.0") @DecimalMax("90.0") @Digits(integer = 3, fraction = 7)
        BigDecimal latitude,
        @DecimalMin("-180.0") @DecimalMax("180.0") @Digits(integer = 3, fraction = 7)
        BigDecimal longitude
) {
}
