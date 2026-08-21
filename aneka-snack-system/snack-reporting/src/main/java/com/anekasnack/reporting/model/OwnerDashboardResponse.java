package com.anekasnack.reporting.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response GET /dashboard/owner?period=today|month|year (API_CONTRACT §14.1).
 * Agregat lintas modul — data diambil via interface -client tiap domain,
 * sehingga item di sini berdiri sendiri (PDD §2.4.2).
 *
 * <p>{@code salesComparison} BOLEH null: ia tidak punya arti bila periode pembanding tidak
 * punya satu pun transaksi ("vs bulan lalu" saat bulan lalu kosong), dan persennya menjadi
 * pembagian nol. Layar sudah menerima null dengan menyembunyikan chip-nya.</p>
 *
 * <p>{@code topSales} ditambahkan 15 Agu 2026 (UC-O-23 K9) dan sengaja diletakkan di
 * AKHIR: menyisipkannya di tengah mengubah arity constructor bagi setiap pemanggil
 * sekaligus menggeser arti argumen posisional yang sudah ada. Ia memakai periode dashboard
 * ({@code today|month|year}), BUKAN periode layar Performance — dua layar dengan pemilih
 * periode yang berbeda tidak boleh diam-diam saling meminjam jendelanya.</p>
 */
public record OwnerDashboardResponse(
        long totalSales,
        SalesComparison salesComparison,
        long totalReceivables,
        long totalCashOnHand,
        int activeTrips,
        List<TopProduct> topProducts,
        List<TrendPoint> salesTrend,
        int lowStockCount,
        List<LowStockItem> lowStockItems,
        List<RecentOrder> recentOrders,
        List<TopSalesResponse> topSales
) {

    /**
     * Pembanding terhadap periode sebelumnya — chip "vs bulan lalu" di layar.
     *
     * <p>SELURUH angkanya dihitung di sini, bukan di frontend: selisih yang dihitung ulang
     * di layar akan menyimpang dari selisih di laporan begitu salah satu sisi berubah
     * aturan (conventions.md §1, angka agregat selalu dari backend).</p>
     *
     * <p>{@code deltaAmount} dan {@code deltaPercent} BOLEH negatif — penjualan yang turun
     * adalah kondisi normal, dan tipe yang menolaknya akan gagal persis di bulan yang
     * paling perlu dilihat.</p>
     *
     * <p>{@code direction} berupa String {@code UP}/{@code DOWN}/{@code FLAT} (sepadan
     * {@code TrendDirection} di frontend), pola yang sama dengan
     * {@code ForecastProductResponse.ReorderSuggestion.urgency}.</p>
     */
    public record SalesComparison(
            long previousTotalSales, long deltaAmount, double deltaPercent, String direction) {
    }

    public record TopProduct(UUID productId, String productName, long totalQty, long totalRevenue) {
    }

    public record TrendPoint(LocalDate date, long amount) {
    }

    public record LowStockItem(UUID productId, String name, int qty, int threshold) {
    }

    /**
     * @param createdTz zona (id IANA) tempat invoice dibuat; {@code issuedAt} UTC.
     *                  Kartu ini memajang JAM, jadi zonanya ikut supaya invoice dari
     *                  WITA/WIT tidak tampil meleset dari struknya.
     */
    public record RecentOrder(
            UUID id, String docNo, String outletName, long totalAmount, LocalDateTime issuedAt,
            String createdTz) {
    }
}
