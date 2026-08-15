package com.anekasnack.trip.model;

import jakarta.validation.constraints.NotBlank;

/**
 * Request POST /topup-requests/{id}/reject (API_CONTRACT §6.3).
 *
 * <p>{@code reason} WAJIB. Menolak tanpa alasan tidak berguna bagi sales yang sedang
 * berdiri di lapangan dengan van menipis: yang dia butuhkan bukan kata "ditolak",
 * melainkan apakah harus menunggu, meminta lebih sedikit, atau melanjutkan rute tanpa
 * tambahan. Aturan yang sama sudah dipakai penolakan outlet (§4.5).</p>
 */
public record RejectTopupRequest(
        @NotBlank String reason
) {
}
