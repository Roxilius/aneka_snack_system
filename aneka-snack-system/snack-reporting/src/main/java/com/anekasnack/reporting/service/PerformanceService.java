package com.anekasnack.reporting.service;

import com.anekasnack.reporting.model.SalesPerformanceDetailResponse;
import com.anekasnack.reporting.model.SalesPerformanceListResponse;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Performance per sales (API_CONTRACT §14.5, UC-O-23).
 *
 * <p>Seluruh angkanya AGREGAT LINTAS MODUL yang dirakit dari interface {@code -client}
 * milik auth, trip, sales, dan master — reporting tidak memiliki satu pun tabel yang
 * dijumlahkan di sini, sama seperti {@link DashboardService}.</p>
 *
 * <p><b>Atribusi "per sales" seragam lewat {@code trip.trips.sales_user_id}</b> (K2),
 * bukan {@code created_by_user_id} pada dokumennya. Dokumen lapangan bisa dibuat siapa
 * saja yang kebetulan memegang perangkat; yang dinilai adalah orang yang membawa trip
 * itu. Konsekuensinya seluruh angka di sini berjalan lewat "trip milik siapa" dulu, dan
 * itulah sebabnya {@code TripPerformanceClient.salesUserIdByAllTrips} ada.</p>
 *
 * <p><b>Tidak berakhiran {@code QueryService}</b> meski hanya membaca: berbeda dengan
 * {@code InvoiceQueryService} dkk (conventions.md §3.2), "performance" tidak punya sisi
 * tulis yang kelak akan menuntut namanya kembali — tidak ada yang pernah MENULIS sebuah
 * performance. Nama polos di sini tidak merebut apa pun.</p>
 */
public interface PerformanceService {

    /**
     * GET /performance/sales — daftar seluruh sales aktif + rekapnya.
     *
     * <p>{@code period}, {@code sortBy}, dan {@code order} diterima sebagai String mentah
     * dari query, bukan enum: nilai tak dikenal sengaja jatuh ke bakunya
     * ({@code month}/{@code totalSales}/{@code desc}) alih-alih menolak permintaan, pola
     * yang sama dengan {@code DashboardPeriodRange.Period.parse}. Yang MENOLAK hanya satu
     * hal — rentang custom yang terbalik — sebab rentang terbalik selalu kosong dan daftar
     * kosong di layar ini terbaca sebagai "tidak ada penjualan".</p>
     *
     * <p>{@code dateFrom}/{@code dateTo} MENGALAHKAN {@code period} bila keduanya terisi;
     * salah satu saja diabaikan (§2.1).</p>
     *
     * <p><b>Pengurutan dilakukan di sini, atas daftar PENUH</b> — bukan di layar. Layar
     * yang mengurutkan sendiri akan mengurutkan baris yang sudah dipilihkan server, dan
     * begitu daftar ini kelak dipotong keduanya akan menjawab berbeda.</p>
     */
    SalesPerformanceListResponse listSalesPerformance(String period, LocalDate dateFrom,
                                                      LocalDate dateTo, String sortBy,
                                                      String order);

    /**
     * GET /performance/sales/{userId} — KPI + daftar trip + tiga daftar dokumen.
     *
     * <p>{@code userId} yang bukan sales AKTIF menjadi 404 {@code RESOURCE_NOT_FOUND},
     * bukan halaman ber-nol: halaman ini menilai seseorang, dan menampilkan kartu kosong
     * untuk id yang bukan sales (atau untuk staf yang sudah keluar) menyiratkan orang itu
     * ada dan kebetulan tidak menjual apa-apa.</p>
     */
    SalesPerformanceDetailResponse salesPerformanceDetail(UUID userId, String period,
                                                          LocalDate dateFrom, LocalDate dateTo);
}
