package com.anekasnack.reporting.model;

import java.time.Instant;
import java.util.UUID;

/**
 * Invoice pada halaman drill-down performance (API_CONTRACT §14.5) — 20 terbaru.
 *
 * <p>{@code outletName} sudah berupa LABEL, bukan id: {@code "Walk-in"} bila invoice-nya
 * tidak menunjuk outlet mana pun (DB_SCHEMA §3.7), {@code "—"} bila outletnya sudah
 * dihapus. Pelabelannya batch di reporting, bukan di modul sales — nama outlet milik modul
 * master, dan modul sales tidak boleh ikut memikul kontraknya (pola {@code recentOrders}
 * §14.1).</p>
 *
 * @param status    status invoice apa adanya sebagai String ({@code UNPAID}/{@code PARTIAL}/
 *                  {@code PAID}). Invoice {@code VOID} tidak pernah sampai ke sini —
 *                  invoice yang dibatalkan bukan penjualan.
 * @param createdTz zona pembuatan; {@code issuedAt} UTC. Daftar ini memajang JAM.
 */
public record PerformanceInvoiceResponse(
        UUID id,
        String docNo,
        String outletName,
        long totalAmount,
        long paidAmount,
        String status,
        Instant issuedAt,
        String createdTz
) {
}
