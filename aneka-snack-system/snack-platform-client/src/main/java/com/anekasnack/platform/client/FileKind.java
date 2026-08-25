package com.anekasnack.platform.client;

/**
 * Jenis berkas bukti lapangan — menentukan awalan key objek di penyimpanan
 * (API_CONTRACT §17, keputusan 21 Agu 2026).
 *
 * <p>Enum ini bagian dari KONTRAK, bukan detail implementasi: server menolak URL
 * yang key-nya tidak berawalan salah satu nilai di bawah, jadi menambah jenis baru
 * berarti mengubah apa yang diterima endpoint dokumen — bukan sekadar merapikan
 * penamaan folder.</p>
 *
 * <p>Awalannya sengaja HURUF KECIL dan berbeda dari nama enum: key objek dibaca
 * manusia di konsol MinIO dan tercetak di URL yang tersimpan di kolom
 * {@code photo_url}, sementara nama enum mengikuti gaya Java.</p>
 */
public enum FileKind {

    /** Foto bukti kunjungan outlet (§7.1, §7.2). */
    ACTIVITY("activity"),
    /** Foto bukti barang gratis, wajib bila FOC berisi barang (§10.A.1). */
    FOC("foc"),
    /**
     * Foto barang yang diserahkan lewat stock in slip (§8.1) — OPSIONAL.
     *
     * <p>Berdiri sebagai jenis SENDIRI, bukan menumpang {@link #ACTIVITY}, walau keduanya
     * lahir di kunjungan yang sama. Sebabnya ada di {@code validateUrls}: yang menolak
     * bukti asing adalah kecocokan awalan key, jadi jenis yang dipakai bersama membuat satu
     * URL foto sah untuk check-in, slip, MAUPUN balance — dan pagar yang tersisa hanya
     * {@code tripId}, yang sama untuk seluruh kunjungan hari itu.</p>
     */
    QUOTATION("quotation"),
    /** Foto bukti perhitungan sisa titipan di rak (§9.1) — OPSIONAL, alasan sama {@link #QUOTATION}. */
    BALANCE("balance"),
    /** Bukti transfer/QRIS, wajib bila {@code transferAmount > 0} (§8.5). */
    RECEIPT("receipt"),
    /** Foto barang yang ditukar, wajib (§11.5). */
    SWAP("swap"),
    /** Foto struk biaya trip (§12.1) — melunasi TECH_DEBT T-17. */
    EXPENSE("expense");

    private final String prefix;

    FileKind(String prefix) {
        this.prefix = prefix;
    }

    /** Segmen pertama key objek, mis. {@code foc} pada {@code foc/{tripId}/…}. */
    public String prefix() {
        return prefix;
    }
}
