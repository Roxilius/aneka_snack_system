package com.anekasnack.sales.client;

/**
 * Nilai & cacah FOC untuk SATU alasan (UC-O-26 §19).
 *
 * <p>Alasan tanpa satu pun FOC TIDAK muncul sebagai baris — rekapnya memang PARSIAL, aturan
 * yang sama dengan {@code FocReasonTotal} di layar owner. Mengisinya nol memberi kesan pernah
 * ada padahal tidak.</p>
 */
public record FocReasonTotalRow(String reason, long totalValue, long transactionCount) {
}
