package com.anekasnack.reporting.service.export;

import com.anekasnack.reporting.entity.ReportFormat;

/**
 * Perakit BYTE satu format berkas (UC-O-26 §19).
 *
 * <p>Satu implementasi per FORMAT, bukan per laporan: writer tidak tahu apa itu invoice, dan
 * builder tidak tahu apa itu sheet. Itulah yang membuat aturan tampilan yang berlaku untuk
 * SEMUA laporan hidup di satu tempat.</p>
 *
 * <p><b>Skenario E1 ditangani DI SINI, bukan di ketujuh builder.</b> Bila
 * {@code content.data().rows()} kosong, writer tetap menulis kepala UMKM dan baris kepala
 * kolom, lalu satu baris keterangan yang MENYEBUT periodenya — bukan kata "kosong" telanjang.
 * Berkasnya tetap sah dan job-nya tetap {@code SUCCEEDED}: berkas kosong tanpa keterangan tak
 * bisa dibedakan dari perakitan yang gagal, dan owner yang menerimanya akan mengulang ekspor
 * yang sebenarnya sudah benar.</p>
 */
public interface ReportWriter {

    ReportFormat format();

    /**
     * @return byte berkas yang siap dikirim ke browser. Tidak pernah {@code null}, dan tidak
     *         pernah kosong — bahkan untuk laporan tanpa satu baris pun.
     */
    byte[] write(ReportHeader header, ReportContent content);
}
