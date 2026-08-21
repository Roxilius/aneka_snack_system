package com.anekasnack.reporting.model;

import java.time.Instant;
import java.util.UUID;

/**
 * Biaya trip pada halaman drill-down performance (API_CONTRACT §14.5) — 20 terbaru.
 *
 * <p>Ia sisi lain dari {@code marginTrip}: KPI hanya menyebut totalnya, dan daftar ini
 * yang membuat total itu bisa ditelusuri. Tanpa daftarnya, margin yang anjlok hanya bisa
 * dipercaya, tidak bisa diperiksa.</p>
 *
 * <p>Tidak ber-{@code outletName}: biaya melekat pada TRIP, bukan pada perhentian —
 * bensin dan tol tidak dikeluarkan atas nama satu outlet.</p>
 *
 * @param category  kategori biaya apa adanya sebagai String ({@code FUEL}, {@code TOLL},
 *                  …) — enum milik modul trip tidak dibocorkan ke pemanggilnya.
 * @param createdTz zona pembuatan; {@code spentAt} UTC.
 */
public record PerformanceExpenseResponse(
        UUID id,
        String docNo,
        String category,
        long amount,
        Instant spentAt,
        String createdTz
) {
}
