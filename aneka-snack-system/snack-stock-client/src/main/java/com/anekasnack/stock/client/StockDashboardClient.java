package com.anekasnack.stock.client;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca stok untuk dashboard (API_CONTRACT §14.1 low-stock, §14.2 gudang).
 *
 * <p><b>Kenapa terpisah dari {@link StockForecastClient}.</b> Kontrak itu punya satu
 * penjelasan batas ketelitian yang khas forecast — "terjual" diukur dari stok keluar
 * selama modul sales belum ada. Menumpangkan method dashboard di sana membuat dua
 * kontrak dengan asumsi berbeda berbagi satu javadoc, dan pembaca berikutnya akan
 * menerapkan peringatan yang salah pada angka yang salah.</p>
 *
 * <p>Semua method AGREGAT atau BATCH — tidak satu pun dimaksudkan dipanggil di dalam
 * perulangan (conventions.md §3.5).</p>
 */
public interface StockDashboardClient {

    /**
     * Produk yang stoknya sudah di bawah ambang, sudah lengkap dengan nama & ambangnya.
     *
     * <p>Aturan "di bawah ambang" TIDAK diulang di sini — implementasinya mendelegasikan
     * ke jalur yang sama dengan {@code GET /stock/balances/low-stock}, sehingga daftar di
     * dashboard dan di layar stok tidak pernah berbeda isinya.</p>
     */
    List<LowStockSlice> lowStock();

    /**
     * Qty {@code GOOD} di seluruh lokasi WAREHOUSE, per produk — dasar nilai persediaan.
     *
     * <p>Hanya JUMLAH, tanpa nilai rupiah: harga milik modul master, dan mengalikannya di
     * sini berarti {@code snack-stock} memanggil {@code ProductClient} untuk angka yang
     * tidak dipakainya sendiri. Pemanggil mengalikannya dengan {@code basePrice}.</p>
     *
     * <p>Hanya {@code GOOD} dan hanya WAREHOUSE: barang rusak bukan persediaan yang bisa
     * diuangkan, dan stok yang sudah di van/cargo sedang dalam perjalanan menjadi
     * penjualan — memasukkannya membuat nilai persediaan gudang terbaca lebih besar dari
     * yang benar-benar ada di rak. Batasan yang sama dipakai perhitungan low-stock.</p>
     *
     * <p>Produk tanpa satu pun baris saldo tidak muncul di map — pemanggil
     * memperlakukannya sebagai nol.</p>
     */
    Map<UUID, Long> goodQtyInWarehouseByProduct();

    /**
     * Cacah pergerakan stok pada rentang {@code [from, to)}, dipecah per tipe.
     *
     * <p>Rentang diterima sebagai {@link Instant} — zona waktu adalah keputusan pemanggil
     * (dashboard menghitung batas "hari ini" di WIB), dan modul stok tidak boleh ikut
     * menebaknya.</p>
     *
     * <p>Satu query {@code group by movement_type}, bukan tiga query terpisah: tiga query
     * bisa jatuh pada tiga keadaan database yang berbeda dan menghasilkan tiga angka yang
     * tidak pernah benar-benar terjadi bersamaan.</p>
     */
    MovementCounts movementCountsBetween(Instant from, Instant to);

    /**
     * Pergerakan stok terbaru, terbaru dulu, paling banyak {@code limit} baris.
     *
     * <p>Urutan ditetapkan di dalam kontrak, bukan diserahkan pemanggil: "terbaru" harus
     * berarti hal yang sama di setiap layar yang menampilkannya.</p>
     */
    List<RecentMovementSlice> recentMovements(int limit);
}
