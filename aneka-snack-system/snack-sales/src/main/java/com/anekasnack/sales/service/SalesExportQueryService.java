package com.anekasnack.sales.service;

import com.anekasnack.sales.client.SalesExportClient;

/**
 * Sisi BACA domain penjualan untuk ekspor laporan (UC-O-26) — impl kontrak
 * {@link SalesExportClient}; pola yang sama dengan {@link SalesPerformanceQueryService}
 * {@code extends SalesPerformanceClient}.
 *
 * <p>Terpisah dari {@link SalesDashboardQueryService} dan
 * {@link SalesPerformanceQueryService} karena kontraknya memang terpisah — dan di sini
 * pemisahannya bukan sekadar kerapian: kedua kontrak itu Javadoc-nya MELARANG method
 * berlingkup-baris, dan menumpangkan ekspor ke sana akan menghapus larangan itu untuk
 * seluruh pemakainya. Pembaca berikutnya yang menemukan method per-baris di dalam kontrak
 * dashboard akan menyimpulkan aturannya sudah dicabut, dan yang lahir dari kesimpulan itu
 * adalah N+1 lintas modul di layar yang dibuka setiap hari.</p>
 */
public interface SalesExportQueryService extends SalesExportClient {
}
