package com.anekasnack.stock.model;

import java.util.UUID;

/**
 * Ringkasan saldo satu produk lintas lokasi (API_CONTRACT §5.3).
 *
 * <p>Ada karena {@code GET /stock/balances} mengembalikan baris per (lokasi, kondisi),
 * sehingga totalnya hanya bisa didapat dengan menjumlahkan di klien — melanggar aturan
 * "angka agregat SELALU dari backend" (conventions.md §1). Penjumlahan di klien juga
 * mudah menyimpang: cukup satu layar lupa mengecualikan {@code SPOILED} dan owner
 * membaca stok jual lebih banyak daripada yang benar-benar ada.</p>
 *
 * <p>{@code sellableQty} = {@code GOOD} + {@code OBBF}. OBBF sudah lewat best-before
 * tapi BELUM kedaluwarsa — masih layak konsumsi, hanya perlu diprioritaskan (PRD §206).</p>
 */
public record StockSummaryResponse(
        UUID productId,
        long sellableQty,
        long spoiledQty,
        int locationCount
) {
}
