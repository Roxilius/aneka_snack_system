package com.anekasnack.stock.client;

/**
 * Cacah pergerakan stok per tipe pada sebuah rentang waktu.
 *
 * <p>Yang dihitung BANYAKNYA KEJADIAN, bukan jumlah barang: kartu "Pergerakan Hari Ini"
 * menjawab seberapa sibuk gudang, dan satu kiriman 500 bungkus bukan berarti gudang
 * bekerja 500 kali.</p>
 *
 * <p>{@code TRANSFER} tidak punya kolomnya sendiri — perpindahan antar lokasi internal
 * bukan barang masuk maupun keluar, dan API_CONTRACT §14.2 hanya menyebut tiga angka.</p>
 */
public record MovementCounts(int in, int out, int adjustment) {

    public static MovementCounts zero() {
        return new MovementCounts(0, 0, 0);
    }
}
