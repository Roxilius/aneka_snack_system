package com.anekasnack.sales.service;

import com.anekasnack.sales.client.SalesDashboardClient;

/**
 * Sisi BACA agregat penjualan yang dipakai modul lain — impl kontrak
 * {@link SalesDashboardClient}; pola yang sama dengan
 * {@code TripQueryService extends TripClient} (snack-trip) dan
 * {@code OutletService extends OutletClient} (snack-master).
 *
 * <p>Sengaja terpisah dari {@link OutletSalesService}: yang di sana melayani LAYAR
 * penjualan satu outlet (daftar berhalaman, ringkasan satu outlet), yang di sini
 * melayani modul tetangga dengan angka se-perusahaan. Menyatukannya membuat satu
 * interface punya dua audiens dengan aturan lingkup yang berlawanan.</p>
 */
public interface SalesDashboardQueryService extends SalesDashboardClient {
}
