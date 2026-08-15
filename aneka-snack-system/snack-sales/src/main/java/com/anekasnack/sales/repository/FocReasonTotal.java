package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.FocReason;

/**
 * Nilai &amp; cacah FOC per alasan (constructor expression JPQL) — bahan
 * {@code FocListSummary} (API_CONTRACT §10.A.2).
 *
 * <p>Ada supaya rekap laporan FOC benar-benar dihitung DATABASE atas seluruh hasil
 * filter, bukan dijumlahkan dari halaman yang sedang tampil (conventions.md §1).
 * Laporan FOC dipaginasi: menjumlahkan di layar berarti periode dengan 300 FOC
 * melaporkan angka 20 baris pertama, dan tak ada yang terlihat salah.</p>
 *
 * <p>Membawa DUA angka sekaligus supaya {@code totalValue}, {@code totalTransactions},
 * dan {@code byReason} lahir dari SATU query. Cacahnya {@code long} mengikuti
 * {@code count()} JPQL; pemanggil yang memampatkannya ke {@code int} milik kontrak.</p>
 */
public record FocReasonTotal(FocReason reason, long totalValue, long transactionCount) {
}
