package com.anekasnack.sales.client;

/**
 * Agregat penjualan SATU trip — isi {@code TripDetailResponse.Summary} dan bahan
 * rekonsiliasi setoran saat trip ditutup (API_CONTRACT §6.1).
 *
 * <p><b>Tanpa komponen refund.</b> Keputusan 12 Agu 2026: refund DIKELUARKAN dari cakupan
 * MVP — retur penjualan langsung diselesaikan lewat swap (tukar barang), yang tidak
 * menyentuh uang sama sekali. Rumus setoran karenanya menyusut menjadi
 * {@code Σ tunai − Σ expense}. Sejak 14 Agu 2026 tabel {@code sales.refunds} pun ikut
 * dibuang (V011 §3.9), dan parameter {@code totalCashRefund} dicabut dari
 * {@code packages/calc/src/trip-deposit.ts}: pengurang yang selamanya bernilai 0 tetap
 * terbaca sebagai pengurang yang suatu saat akan terisi.</p>
 *
 * <p><b>Semua angka ini 0 selama sisi TULIS modul penjualan belum ada</b> (TECH_DEBT T-2),
 * kecuali {@code totalSales} yang sudah terisi dari invoice seed. Nol di sini berarti
 * "belum ada yang tercatat", bukan "gagal dibaca" — dan layar WAJIB mengatakannya, sebab
 * Rp 0 telanjang pada kartu ringkasan terbaca sebagai kerusakan.</p>
 *
 * @param totalSales                 Σ invoice trip ini, tanpa yang {@code VOID}.
 * @param totalCashCollected         Σ tunai diterima (receipt aktif), KOTOR.
 * @param totalTransferCollected     Σ transfer diterima (receipt aktif).
 * @param totalOutstandingReceivable sisa tagihan belum lunas dari invoice trip ini.
 */
public record TripSalesTotals(
        long totalSales,
        long totalCashCollected,
        long totalTransferCollected,
        long totalOutstandingReceivable
) {

    /** Trip yang belum punya satu pun dokumen penjualan — bukan galat, melainkan trip baru. */
    public static TripSalesTotals empty() {
        return new TripSalesTotals(0L, 0L, 0L, 0L);
    }
}
