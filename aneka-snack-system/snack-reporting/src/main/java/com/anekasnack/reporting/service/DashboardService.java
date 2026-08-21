package com.anekasnack.reporting.service;

import com.anekasnack.reporting.model.OwnerDashboardResponse;
import com.anekasnack.reporting.model.SalesDashboardResponse;
import com.anekasnack.reporting.model.WarehouseDashboardResponse;

import java.util.UUID;

/**
 * Dashboard ringkasan (API_CONTRACT §14.1–§14.3).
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

    /**
     * GET /dashboard/sales — POTRET TRIP YANG SEDANG DIJALANI seorang sales (§14.3).
     *
     * <p><b>{@code salesUserId} datang dari TOKEN, tidak pernah dari query.</b> Controller
     * mengambilnya dari {@code Authentication}, pola yang sama dengan
     * {@code GET /trips/current}. Menjadikannya parameter berarti setiap sales bisa membaca
     * capaian, piutang, dan pelanggan sales lain hanya dengan mengganti satu UUID di URL —
     * kebocoran yang tidak butuh satu pun bug untuk terjadi.</p>
     *
     * <p><b>TANPA {@code period}</b> — dihapus 19 Agu 2026 (keputusan owner proyek), berbeda
     * dari {@link #owner(String)}. Angka-angka di layar ini berlingkup TRIP, dan pemilih
     * periode di atasnya membuat seluruhnya terbaca sebagai laporan; yang paling merusak
     * adalah pecahan "sudah sekian dari sekian outlet rute", yang kedua sisinya berlingkup
     * berbeda begitu pembilangnya mengikuti periode.</p>
     *
     * <p>Sales yang sedang tidak bertrip TETAP mendapat respons yang sah — {@code
     * activeTrip} null, angka trip 0, piutang tetap terisi — bukan 404. Itu keadaan normal
     * setiap pergantian trip.</p>
     */
    SalesDashboardResponse sales(UUID salesUserId);
}
