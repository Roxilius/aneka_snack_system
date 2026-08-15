package com.anekasnack.sales.model;

/**
 * Status piutang yang bisa muncul di {@code GET /receivables/aging} (API_CONTRACT
 * §13.1a) — sekaligus nilai yang diterima penyaring {@code ?status=}.
 *
 * <p><b>Sengaja TANPA {@code PAID}, berbeda dari §13.1.</b> Daftar aging adalah daftar
 * PEKERJAAN: outlet tanpa tagihan beredar tidak menjadi baris sama sekali (UC-O-20
 * Exception E1), sehingga grup hanya lahir bila ada sisa yang ditagih — dan sisa yang
 * ditagih tidak pernah berstatus lunas. Mencantumkan {@code PAID} di sini berarti
 * menawarkan penyaring yang dijamin membalas nol baris.</p>
 *
 * <p>Aturan penentuannya sendiri TIDAK ditulis di Java: ia hidup di satu SQL
 * {@code ReceivableRepository} bersama ambang OVERDUE 30 hari, persis seperti pada
 * {@code summarize}. Enum ini hanya kosakata yang dipakai URL dan respons.</p>
 */
public enum ReceivableAgingStatus {

    /** Ada tagihan beredar, belum ada yang dibayar sebagian, belum lewat 30 hari. */
    PENDING,

    /** Setidaknya satu invoice sudah dibayar sebagian. */
    PARTIAL,

    /** Jatuh tempo TERLAMA sudah lewat lebih dari 30 hari. */
    OVERDUE
}
