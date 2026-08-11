package com.anekasnack.reporting.service;

import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;

/**
 * Dashboard ringkasan (API_CONTRACT §14.1–§14.2).
 *
 * <p>Seluruh angkanya AGREGAT LINTAS MODUL yang dirakit dari interface {@code -client}
 * milik masing-masing domain — reporting tidak memiliki satu pun tabel yang dijumlahkan
 * di sini.</p>
 */
public interface DashboardService {

    /**
     * GET /dashboard/owner — ringkasan uang, piutang, kas, trip, produk, dan stok.
     *
     * <p>{@code period} diterima sebagai String mentah dari query, bukan enum: nilai tak
     * dikenal sengaja jatuh ke jendela baku alih-alih menolak permintaan (lihat
     * {@code DashboardPeriodRange.Period.parse}).</p>
     */
    OwnerDashboardResponse owner(String period);

    /** GET /dashboard/warehouse — ringkasan persediaan & kesibukan gudang hari ini. */
    WarehouseDashboardResponse warehouse();
}
