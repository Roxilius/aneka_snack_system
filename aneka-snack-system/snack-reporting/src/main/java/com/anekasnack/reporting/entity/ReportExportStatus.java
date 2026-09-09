package com.anekasnack.reporting.entity;

/**
 * Keadaan sebuah job ekspor (UC-O-26 §19).
 *
 * <p><b>{@code SUCCEEDED} ber-{@code rowCount} nol adalah hasil yang SAH</b>, bukan kegagalan
 * yang menyamar: berkasnya tetap dirakit dan berisi keterangan bahwa periodenya kosong
 * (skenario E1). Berkas kosong tanpa keterangan tak bisa dibedakan dari perakitan yang gagal,
 * dan owner yang menerimanya akan mengulang ekspor yang sebenarnya sudah benar.</p>
 *
 * <p>Tidak ada {@code CANCELED}. Job ekspor selesai dalam hitungan detik dan tak menyentuh
 * satu pun data — tombol batal yang menang berpacu dengan poller hanya akan menghentikan
 * pekerjaan yang toh sudah selesai, dan yang kalah tak menghentikan apa pun.</p>
 */
public enum ReportExportStatus {
    /** Mengantre; belum diambil poller. */
    PENDING,
    /** Sudah diklaim SATU poller — klaim bersyarat status yang menjaganya, bukan lock. */
    RUNNING,
    SUCCEEDED,
    FAILED
}
