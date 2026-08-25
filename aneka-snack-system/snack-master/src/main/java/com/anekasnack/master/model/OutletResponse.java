package com.anekasnack.master.model;

import com.anekasnack.master.entity.OutletStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Response outlet (API_CONTRACT §4.5).
 *
 * <p>{@code provinceName} ikut hasil join — sama seperti {@code categoryName} pada
 * {@link ProductResponse}. Tanpanya setiap baris daftar dan setiap panel Ubah harus
 * memanggil {@code /provinces/{id}} sendiri hanya untuk menampilkan satu label.
 * {@code priceCodeName} mengikuti alasan yang sama.</p>
 *
 * <p>{@code priceCodeId}/{@code priceCodeName} boleh KOSONG: outlet tanpa price code
 * memakai harga dasar untuk seluruh produk (§4.6). Daftar menuliskannya "Harga dasar",
 * bukan sel kosong yang terbaca sebagai kolom gagal muat.</p>
 */
public record OutletResponse(
        UUID id,
        String code,
        String name,
        String address,
        String city,
        UUID provinceId,
        String provinceName,
        UUID priceCodeId,
        String priceCodeName,
        String contactPerson,
        String contactPhone,
        /** Termin pembayaran (hari) — sumber `due_date` invoice outlet ini (D3). */
        Integer paymentTermDays,
        BigDecimal latitude,
        BigDecimal longitude,
        OutletStatus status,
        LocalDateTime createdAt,
        LocalDateTime approvedAt,
        String approvalNotes
) {
}
