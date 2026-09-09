package com.anekasnack.reporting.service.export;

import java.time.Duration;

/**
 * Batas dan tenggat fitur ekspor laporan (UC-O-26 §19).
 *
 * <p>Konstanta di kode, sengaja BUKAN kunci {@code system_settings}: kelimanya adalah pagar
 * teknis yang menjaga backend tetap hidup, bukan kebijakan usaha. Kunci setelan yang bisa
 * diubah owner akan menawarkan {@code MAX_EXPORT_ROWS = 5.000.000} sebagai pilihan yang
 * kelihatannya sah — dan yang mati bukan job ekspornya, melainkan seluruh backend.</p>
 */
public final class ReportExportLimits {

    /**
     * Batas baris satu berkas. Hasil yang menyentuhnya ditolak
     * {@code REPORT_EXPORT_TOO_LARGE}, bukan dipotong diam-diam: berkas yang terpotong tanpa
     * keterangan adalah berkas yang totalnya salah, dan penerimanya tak punya cara tahu.
     */
    public static final int MAX_EXPORT_ROWS = 50_000;

    /**
     * Batas panjang rentang. Ditolak {@code REPORT_EXPORT_PERIOD_TOO_LONG} SEBELUM job
     * dibuat, sehingga owner tahu seketika alih-alih menunggu berkas yang tak akan datang.
     */
    public static final int MAX_EXPORT_DAYS = 366;

    /**
     * Umur berkas sebelum byte-nya disapu. Barisnya bertahan lebih lama
     * ({@link #HISTORY_RETENTION_DAYS}) — riwayat yang lenyap bersama berkasnya membuat owner
     * mengira ekspornya tak pernah dibuat.
     */
    public static final int FILE_RETENTION_DAYS = 7;

    /** Umur baris riwayat sebelum dibuang seluruhnya. */
    public static final int HISTORY_RETENTION_DAYS = 90;

    /**
     * Batas waktu sebuah job boleh berstatus {@code RUNNING}.
     *
     * <p>Melewatinya hampir selalu berarti server dimulai ulang di tengah perakitan. Tanpa
     * batas ini, job itu menggantung SELAMANYA dan layar owner memutar "sedang dirakit"
     * tanpa akhir untuk pekerjaan yang tak ada lagi yang mengerjakannya.</p>
     */
    public static final Duration RUNNING_TIMEOUT = Duration.ofMinutes(10);

    private ReportExportLimits() {
    }
}
