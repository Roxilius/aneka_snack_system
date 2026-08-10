package com.anekasnack.stock.client;

import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Kontrak baca stok untuk perhitungan forecast (API_CONTRACT §14.4).
 *
 * <p><b>Kenapa client, bukan view database.</b> Modul reporting bisa saja membaca
 * {@code stock_balances} lewat view, tetapi view semacam itu mengunci kedua modul ke satu
 * database — dan sejak 9 Agu 2026 tidak ada lagi view agregat di sistem ini sama sekali.
 * Lewat interface ini, forecast
 * tetap benar bila kelak {@code snack-stock} dipindah ke schema, database, atau service
 * tersendiri: yang berubah hanya implementasinya, bukan pemanggilnya.</p>
 *
 * <p>Semua method BATCH (Map by productId), bukan per-produk: forecast dihitung untuk
 * banyak produk sekaligus, dan versi per-produk akan menjadi N+1 lintas modul — persis
 * yang dihindari {@code ProductClient.getProducts}.</p>
 */
public interface StockForecastClient {

    /**
     * Stok yang masih boleh dijual per produk: {@code GOOD} + {@code OBBF}.
     *
     * <p>{@code OBBF} IKUT dihitung karena ia sudah lewat best-before tapi belum
     * kedaluwarsa — masih layak konsumsi, hanya perlu diprioritaskan (PRD §206).
     * Mengeluarkannya membuat owner memproduksi ulang barang yang masih ada di gudang.
     * {@code SPOILED} tidak pernah ikut.</p>
     *
     * <p>Produk tanpa satu pun baris saldo tidak muncul di map — pemanggil
     * memperlakukannya sebagai nol, bukan sebagai kesalahan.</p>
     */
    Map<UUID, Long> sellableQtyByProduct(Collection<UUID> productIds);

    /**
     * Total barang yang KELUAR ke outlet sejak {@code since}, per produk — proxy
     * permintaan pasar.
     *
     * <p><b>Batas ketelitiannya perlu diketahui pemanggil:</b> selama modul sales belum
     * ada, tidak ada baris invoice untuk dihitung, jadi yang diukur adalah stok keluar
     * ({@code movement_type = OUT}, {@code ref_type} QUOTATION/FOC). Konsekuensinya
     * konsinyasi yang dititipkan tapi belum laku ikut terhitung, dan retur belum
     * mengurangi — angkanya cenderung LEBIH BESAR dari permintaan sebenarnya. Saat modul
     * sales jadi, implementasinya harus pindah ke baris invoice (lihat DEV_TASKS).</p>
     */
    Map<UUID, Long> outflowQtyByProduct(Collection<UUID> productIds, LocalDate since);
}
