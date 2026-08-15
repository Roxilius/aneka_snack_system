package com.anekasnack.sales.service;

import com.anekasnack.sales.client.SalesDashboardClient;

/**
 * Sisi BACA agregat penjualan yang dipakai modul lain — impl kontrak
 * {@link SalesDashboardClient}; pola yang sama dengan
 * {@code TripQueryService extends TripClient} (snack-trip) dan
 * {@code OutletService extends OutletClient} (snack-master).
 *
 * <p>Sengaja terpisah dari service baca per-dokumen ({@link InvoiceQueryService},
 * {@link ActivityQueryService}, dan tetangganya): yang di sana melayani LAYAR penjualan
 * dengan daftar berhalaman yang WAJIB ber-lingkup, yang di sini melayani modul tetangga
 * dengan angka se-perusahaan. Menyatukannya membuat satu interface punya dua audiens
 * dengan aturan lingkup yang berlawanan.</p>
 */
public interface SalesDashboardQueryService extends SalesDashboardClient {
}
