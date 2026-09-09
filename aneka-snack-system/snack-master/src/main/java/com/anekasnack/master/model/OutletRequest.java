package com.anekasnack.master.model;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Request POST/PUT /outlets (API_CONTRACT §4.5).
 * Status tidak dikirim klien — server selalu menetapkan {@code ACTIVE}.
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
        /**
         * Id dari KLIEN (pola J8) — OPSIONAL, hanya dihormati pada POST; PUT mengabaikannya.
         *
         * <p>Perangkat sales menyuplai UUID v4-nya sendiri supaya outlet yang baru
         * didaftarkan offline bisa langsung dikunjungi di menit berikutnya: dokumen
         * kunjungan harus menunjuk sebuah id, dan id yang baru lahir di server belum ada di
         * perangkat yang sedang tanpa sinyal. Bentrok dibalas 409 {@code DUPLICATE_RESOURCE}.</p>
         *
         * <p>Berbeda dari {@code docNo} pada dokumen penjualan, yang tetap milik server:
         * nomor dokumen adalah deret berurut yang akan bertabrakan bila dua perangkat
         * offline bersamaan. Id acak tidak punya masalah itu.</p>
         */
        UUID id,
        /**
         * Trip yang sedang berjalan saat outlet ini didaftarkan — OPSIONAL, hanya dari
         * mobile, dan hanya berarti pada POST.
         *
         * <p>Bila terisi dan tripnya benar-benar {@code IN_PROGRESS}, outlet disisipkan
         * sebagai perhentian TERAKHIR pada rute trip itu sehingga langsung muncul di
         * Rencana kunjungan. Trip yang tidak ditemukan atau belum berjalan diabaikan
         * diam-diam — outletnya tetap sah tercatat.</p>
         */
        UUID tripId,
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
        /**
         * Termin pembayaran dalam HARI (D3, 21 Agu 2026) — invoice outlet ini mewarisinya
         * sebagai {@code due_date} saat terbit.
         *
         * <p>OPSIONAL di request: {@code null} berarti "pakai baku" (60 hari) pada outlet
         * baru, dan "biarkan seperti semula" pada PUT. Berbeda dari {@code priceCodeId} di
         * atas yang null-nya MELEPAS penetapan — di sini tidak ada keadaan "tanpa termin":
         * kolomnya NOT NULL, sebab termin yang tidak diketahui akan ditebak pemanggil
         * menjadi nol atau menjadi tanpa-jatuh-tempo.</p>
         *
         * <p>0 sah dan berarti tunai — jatuh tempo pada hari invoice terbit.</p>
         */
        @Min(0) @Max(365) Integer paymentTermDays,
        @DecimalMin("-90.0") @DecimalMax("90.0") @Digits(integer = 3, fraction = 7)
        BigDecimal latitude,
        @DecimalMin("-180.0") @DecimalMax("180.0") @Digits(integer = 3, fraction = 7)
        BigDecimal longitude
) {
}
