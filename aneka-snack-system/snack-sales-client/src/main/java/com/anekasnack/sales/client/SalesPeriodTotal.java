package com.anekasnack.sales.client;

/**
 * Total penjualan satu rentang waktu — record standalone, tidak membocorkan entity JPA.
 *
 * <p>Total dan jumlah invoice datang BERSAMA dalam satu query, bukan dua: dashboard
 * menampilkan keduanya berdampingan, dan dua query terpisah bisa jatuh pada dua keadaan
 * database yang berbeda.</p>
 */
public record SalesPeriodTotal(long totalAmount, long invoiceCount) {

    public static SalesPeriodTotal zero() {
        return new SalesPeriodTotal(0L, 0L);
    }
}
