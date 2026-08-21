package com.anekasnack.reporting.model;

import java.time.Instant;
import java.util.UUID;

/**
 * Barang gratis (FOC) pada halaman drill-down performance (API_CONTRACT §14.5) —
 * 20 terbaru.
 *
 * <p>Dipajang berdampingan dengan invoice justru karena keduanya bercerita berlawanan:
 * {@code focValue} adalah barang yang keluar TANPA uang masuk, jadi sales dengan omzet
 * tinggi dan FOC tinggi bukan sales yang sama dengan yang omzetnya tinggi saja.</p>
 *
 * <p>{@code outletName} sudah berupa label — {@code "Walk-in"}/{@code "—"}, aturan yang
 * sama dengan {@link PerformanceInvoiceResponse}.</p>
 *
 * @param reason    alasan pemberian apa adanya sebagai String ({@code SAMPLE},
 *                  {@code COMPENSATION}, …) — enum milik modul sales tidak dibocorkan.
 * @param createdTz zona pembuatan; {@code givenAt} UTC.
 */
public record PerformanceFocResponse(
        UUID id,
        String docNo,
        String outletName,
        String reason,
        long totalValue,
        Instant givenAt,
        String createdTz
) {
}
