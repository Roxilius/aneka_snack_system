package com.anekasnack.sales.client;

import java.time.LocalDate;

/**
 * Penjualan satu HARI KALENDER pada zona yang diminta pemanggil.
 *
 * <p>{@code date} sudah berupa tanggal lokal — bukan timestamp UTC yang harus
 * diterjemahkan lagi. Pengelompokan hari terjadi di database (satu {@code group by}),
 * karena membaginya di Java berarti menarik seluruh baris invoice satu periode hanya
 * untuk dijumlahkan ulang.</p>
 *
 * <p>Hari tanpa transaksi sengaja ABSEN dari hasil — pemanggil yang mengisinya dengan
 * nol, sama seperti map {@code -Client} yang lain.</p>
 */
public record SalesDaySlice(LocalDate date, long amount) {
}
