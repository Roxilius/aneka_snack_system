package com.anekasnack.sales.service;

import com.anekasnack.sales.client.SalesPerformanceClient;

/**
 * Sisi BACA agregat penjualan untuk penilaian PERFORMA SALES (UC-O-23) — impl kontrak
 * {@link SalesPerformanceClient}; pola yang sama dengan
 * {@link SalesDashboardQueryService} {@code extends SalesDashboardClient}.
 *
 * <p>Terpisah dari {@link SalesDashboardQueryService} karena kontrak yang diimplementasikan
 * memang dua: yang di sana menjawab pertanyaan se-perusahaan, yang di sini menjawab
 * pertanyaan tentang ORANG lewat sekumpulan trip miliknya. Menggabungkannya membuat satu
 * interface punya dua audiens dengan aturan lingkup yang berlawanan — alasan yang sama
 * yang sudah memisahkan {@code SalesDashboardQueryService} dari service baca per-dokumen
 * ({@link InvoiceQueryService} dan tetangganya).</p>
 */
public interface SalesPerformanceQueryService extends SalesPerformanceClient {
}
