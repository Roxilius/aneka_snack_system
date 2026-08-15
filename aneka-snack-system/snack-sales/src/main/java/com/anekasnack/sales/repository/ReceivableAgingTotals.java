package com.anekasnack.sales.repository;

/**
 * Proyeksi hasil {@link ReceivableRepository#summarizeAging} — rekap piutang atas
 * SELURUH hasil filter (API_CONTRACT §13.1a).
 *
 * <p>Ada supaya rekapnya benar-benar dihitung DATABASE, bukan dijumlahkan dari halaman
 * yang sedang tampil (conventions.md §1) — alasan yang sama persis dengan
 * {@link FocReasonTotal}. Daftar aging dipaginasi: menjumlahkan di layar berarti
 * perusahaan dengan 300 outlet berpiutang melaporkan angka 20 baris pertama, dan tak ada
 * yang terlihat salah.</p>
 *
 * <p>SELALU mengembalikan satu baris, termasuk ketika saringannya tidak menyisakan outlet
 * mana pun: agregat tanpa {@code GROUP BY} menghasilkan satu baris, dan nolnya datang
 * dari {@code COALESCE} di SQL. Pemanggil karena itu tidak perlu menangani "tidak ada
 * baris" sebagai kasus terpisah.</p>
 *
 * <p>Alias kolomnya camelCase berkutip dengan alasan yang dijelaskan di
 * {@link ReceivableAgingRow}.</p>
 */
public interface ReceivableAgingTotals {

    /** Cacah outlet yang masih punya tagihan beredar DAN lolos saringan. */
    int getOutletCount();

    long getTotalOutstanding();

    long getDays0To30();

    long getDays31To60();

    long getDays61To90();

    long getOver90();
}
