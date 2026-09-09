package com.anekasnack.trip.client;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Satu baris Laporan Trip Closure (UC-O-26 §19) — potret yang dibekukan saat trip ditutup.
 *
 * <p><b>{@code cashVariance} TIDAK ikut di sini</b> walau ia angka yang paling dicari.
 * Selisih setoran dihitung {@code @anekasnack/calc} di satu tempat untuk seluruh sistem, dan
 * membawanya di record ini melahirkan sumber kedua yang bisa menyimpang dari yang dipajang
 * layar Trip — dua angka selisih yang berbeda adalah cacat yang paling mahal di laporan
 * keuangan. Perakit berkas menghitungnya dari {@code totalCashCollected}, {@code totalExpense},
 * dan {@code cashDeposited} yang ketiganya ada di sini.</p>
 *
 * <p>Nama sales & rute tidak ikut (milik modul auth/master) — perakit melabelinya secara
 * BATCH untuk seluruh daftar.</p>
 *
 * @param createdTz zona (id IANA) tempat penutupan dicatat: trip ditutup di lapangan, jadi
 *                  zonanya tidak bisa diasumsikan WIB.
 */
public record TripClosureExportRow(
        UUID id,
        String docNo,
        UUID tripId,
        UUID salesUserId,
        UUID routeId,
        LocalDate plannedStartDate,
        Instant actualStartAt,
        Instant actualEndAt,
        long totalSales,
        long totalCashCollected,
        long totalTransferCollected,
        long totalOutstandingReceivable,
        long totalExpense,
        long cashDeposited,
        String notes,
        UUID closedByUserId,
        Instant closedAt,
        String createdTz
) {
}
