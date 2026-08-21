package com.anekasnack.reporting.model;

import java.util.UUID;

/**
 * Satu baris tabel Performance per Sales (API_CONTRACT §14.5, UC-O-23).
 *
 * <p><b>Baris = SETIAP sales aktif, termasuk yang seluruh angkanya nol.</b> Ini layar
 * PENILAIAN: sales yang belum menjual apa pun periode ini justru yang paling perlu
 * terlihat, dan membuang barisnya membuat daftar hanya berisi kabar baik.</p>
 *
 * <p>{@code marginTrip} BOLEH negatif — biaya trip yang melebihi penjualannya adalah
 * keadaan nyata, dan tipe yang menolaknya akan gagal persis pada baris yang paling perlu
 * dibaca. Karena itu {@code long}, bukan "rupiah non-negatif".</p>
 *
 * <p>{@code avgActivityDurationMinutes} BOLEH null: null berarti tidak ada satu pun
 * kunjungan yang selesai, sedangkan 0 berarti kunjungan yang selesai seketika. Keduanya
 * keadaan berbeda, dan meratakannya jadi 0 membuat sales yang tidak pernah keluar tampil
 * sebagai yang tercepat.</p>
 *
 * <p>{@code outstandingReceivable} adalah SALDO tanpa batas periode (K6) — piutang bulan
 * lalu yang belum dibayar tetap piutang hari ini, jadi ia satu-satunya kolom di baris ini
 * yang tidak mengikuti rentang {@code ?period=}.</p>
 */
public record SalesPerformanceResponse(
        UUID salesUserId,
        String salesName,
        long tripCount,
        long totalSales,
        int invoiceCount,
        int outletVisited,
        long focValue,
        long expenseTotal,
        long marginTrip,
        Integer avgActivityDurationMinutes,
        long outstandingReceivable
) {
}
