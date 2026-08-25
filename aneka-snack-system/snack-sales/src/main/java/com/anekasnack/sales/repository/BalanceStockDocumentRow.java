package com.anekasnack.sales.repository;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Satu DOKUMEN balance stock — hasil pengelompokan
 * {@link ActivityStockReturnRepository#searchDocuments} atas baris
 * {@code sales.activity_stock_returns} per {@code (activity_id, quotation_id)}.
 *
 * <p><b>Yang dipaginasi adalah baris ini, bukan baris produknya</b> (keputusan 23 Agu
 * 2026). Satu balance melahirkan sebanyak-produk-slip baris di tabel; memaginasi baris
 * berarti dokumen yang barisnya jatuh di batas halaman tampil sebagai DUA dokumen yang
 * masing-masing tak lengkap — dan tak satu pun dari keduanya terlihat salah di layar,
 * sebab keduanya berbentuk balance yang sah.</p>
 *
 * <p>Interface projection, bukan {@code record}: query-nya native — {@code COUNT} atas
 * hasil {@code GROUP BY} dua kolom yang salah satunya boleh null tidak punya padanan
 * JPQL ({@code count(distinct …)} hanya menerima SATU ekspresi, dan menggabungkan dua
 * kolom jadi satu teks akan menelan grup ber-{@code quotation_id} null karena
 * penggabungan dengan null menghasilkan null) — dan native query tidak bisa memakai
 * constructor expression. Alasan yang sama sudah dicatat di {@link ReceivableAgingRow}.</p>
 *
 * <p>Alias kolomnya ditulis camelCase BERKUTIP di SQL, alasan yang sama seperti
 * {@link ReceivableAgingRow}.</p>
 */
public interface BalanceStockDocumentRow {

    UUID getActivityId();

    /**
     * Slip yang ditutup dokumen ini, atau {@code null}.
     *
     * <p>Null hanya mungkin dari data lama atau sisipan manual: satu-satunya penulis tabel
     * ini ({@code BalanceStockServiceImpl}) SELALU mengisinya, dan mengisinya dengan nilai
     * yang sama untuk seluruh baris satu balance. Kolomnya sendiri nullable di DDL (V011
     * §3.6). Grup null tetap dikembalikan, tidak dibuang — baris yang hilang dari layar
     * terbaca sebagai dokumen yang tak pernah ada.</p>
     */
    UUID getQuotationId();

    /**
     * Waktu baris PERTAMA dokumen ini ({@code MIN}), bukan yang terakhir.
     *
     * <p>Seluruh barisnya lahir dalam satu transaksi, jadi selisihnya paling banyak
     * mikrodetik — tetapi yang dicari pembaca adalah saat dokumennya TERCATAT, dan yang
     * terakhir adalah saat baris penutupnya tersimpan. Memakai {@code MAX} membuat urutan
     * dua balance yang dicatat beruntun bisa bertukar hanya karena yang satu punya lebih
     * banyak produk.</p>
     */
    LocalDateTime getCreatedAt();

    /**
     * Zona kunjungannya — CADANGAN untuk {@code createdTz} response, dipakai hanya bila
     * slipnya tak bisa dibaca (grup ber-{@code quotationId} null, atau slip yang sudah
     * hilang). Zona utamanya diwarisi dari slip, sama seperti invoice dan mutasi stok yang
     * lahir dari balance yang sama.
     *
     * <p>Selalu terisi: {@code activities.created_tz} {@code NOT NULL} di DDL.</p>
     */
    String getActivityCreatedTz();
}
