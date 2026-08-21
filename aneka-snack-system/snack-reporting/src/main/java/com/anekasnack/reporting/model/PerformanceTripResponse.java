package com.anekasnack.reporting.model;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Satu trip pada halaman drill-down performance (API_CONTRACT §14.5).
 *
 * <p>Daftar ini TIDAK dipotong: seorang sales menjalani belasan trip per periode, dan
 * memotongnya membuat jumlah trip di KPI tidak cocok dengan barisnya sendiri.</p>
 *
 * <p>{@code routeName} {@code "—"} bila rutenya sudah hilang — barisnya tetap ada, yang
 * hilang cuma labelnya. Pola yang sama dengan {@code recentOrders} (§14.1): trip yang
 * pernah terjadi tidak berhenti pernah terjadi hanya karena rutenya dihapus.</p>
 *
 * @param status         status trip apa adanya ({@code PLANNED}/{@code IN_PROGRESS}/
 *                       {@code CLOSED}) sebagai String — enum milik modul trip tidak
 *                       dibocorkan ke pemanggilnya (pola {@code TripClient.isInProgress}).
 * @param actualEndAt    null selama tripnya belum ditutup, bukan tanda data rusak.
 * @param createdTz      zona (id IANA) tempat trip dibuat; {@code actualStartAt}/
 *                       {@code actualEndAt} UTC. Baris ini memajang JAM, jadi zonanya ikut
 *                       supaya trip dari WITA/WIT tidak tampil meleset (conventions §3.9).
 * @param marginTrip     {@code totalSales − expenseTotal}, BOLEH negatif. Dihitung backend
 *                       (K12) agar tidak ada dua tempat yang bisa menjawab berbeda untuk
 *                       pertanyaan uang yang sama.
 */
public record PerformanceTripResponse(
        UUID tripId,
        UUID routeId,
        String routeName,
        String status,
        LocalDate plannedStartDate,
        Instant actualStartAt,
        Instant actualEndAt,
        String createdTz,
        long totalSales,
        int invoiceCount,
        long expenseTotal,
        long marginTrip
) {
}
