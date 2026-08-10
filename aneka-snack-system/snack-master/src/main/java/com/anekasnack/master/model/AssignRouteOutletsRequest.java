package com.anekasnack.master.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

/**
 * Request POST /routes/{id}/outlets — assign outlet + urutan kunjungan (API_CONTRACT §4.7).
 *
 * <p>Sengaja TANPA {@code @NotEmpty}, alasan yang sama dengan
 * {@code PriceCodeItemRequest.items}: endpoint ini bersemantik replace-penuh, sehingga
 * daftar kosong adalah perintah yang sah — "keluarkan seluruh outlet dari rute ini".
 * Selama {@code @NotEmpty} masih terpasang, mengosongkan rute mustahil lewat API.</p>
 *
 * <p>{@code @NotNull} tetap ada: {@code []} adalah perintah, sedangkan field yang
 * HILANG adalah body yang salah bentuk — keduanya tidak boleh diperlakukan sama.</p>
 */
public record AssignRouteOutletsRequest(
        @NotNull List<@Valid Item> outlets
) {

    public record Item(@NotNull UUID outletId, int sequenceOrder) {
    }
}
