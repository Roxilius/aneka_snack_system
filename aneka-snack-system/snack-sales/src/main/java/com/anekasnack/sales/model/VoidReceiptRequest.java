package com.anekasnack.sales.model;

import jakarta.validation.constraints.NotBlank;

/**
 * Request {@code POST /receipts/{id}/void} (API_CONTRACT §8.8, UC-O-28).
 *
 * @param reason WAJIB, dan bukan formalitas: void adalah SATU-SATUNYA jalan koreksi uang
 *               masuk yang tersisa (refund dicabut 14 Agu 2026), sehingga alasannya adalah
 *               satu-satunya keterangan yang tertinggal tentang kenapa sebuah penerimaan
 *               dihapus dari perhitungan. Keharusannya ditegakkan sampai CHECK di DDL
 *               ({@code status = 'ACTIVE' OR void_reason IS NOT NULL}), bukan hanya di
 *               sini — {@code @NotBlank} membuat galatnya 400 yang menyebut fieldnya,
 *               CHECK-nya yang menjamin tak ada jalur lain yang bisa melewatinya.
 */
public record VoidReceiptRequest(
        @NotBlank String reason
) {
}
