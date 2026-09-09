package com.anekasnack.reporting.service.export;

import java.util.List;

/**
 * Isi sebuah laporan dalam bentuk NETRAL — nol pengetahuan tentang xlsx maupun pdf.
 *
 * <p><b>Inilah sendi yang membuat tujuh laporan kali dua format bukan empat belas kelas.</b>
 * {@code ReportBuilder} menghasilkan bentuk ini dan tidak pernah menyentuh POI atau OpenPDF;
 * {@code ReportWriter} menerima bentuk ini dan tidak pernah tahu apa itu invoice. Akibatnya
 * aturan tampilan yang berlaku untuk SEMUA laporan — kepala UMKM, format Rupiah, keterangan
 * periode kosong — hidup di satu tempat, bukan tujuh; dan laporan kedelapan cukup menambah
 * satu builder tanpa menyentuh satu baris pun kode format berkas.</p>
 *
 * <p><b>{@code summary} WAJIB ADA, bukan opsional.</b> Berkas ini diserahkan kepada orang yang
 * tidak melihat layar yang membuatnya — berkas yang tidak menyatakan cakupannya sendiri hanya
 * bisa ditebak. Laporan yang agregatnya tipis pun tetap punya bagian kedua berisi blok
 * "Parameter laporan"; membuatnya opsional berarti tujuh berkas yang sebagiannya punya dan
 * sebagiannya tidak, dan penerimanya harus tahu yang mana.</p>
 */
public record ReportContent(String title, ReportSheet data, ReportSheet summary) {

    public ReportContent {
        if (data == null || summary == null) {
            throw new IllegalArgumentException(
                    "ReportContent wajib punya bagian Data DAN Ringkasan — lihat Javadoc.");
        }
    }

    /** Jumlah baris data; inilah yang tersimpan sebagai {@code row_count} pada job. */
    public int rowCount() {
        return data.rows().size();
    }

    /**
     * Baris blok "Parameter laporan" yang dipakai SETIAP builder di bagian Ringkasan.
     *
     * <p>Ada di sini, bukan disalin ke tujuh builder, dengan alasan yang sama seperti
     * keterangan periode kosong: aturan yang disalin tujuh kali akan menyimpang pada salinan
     * keenam, dan yang menyimpang adalah keterangan tentang apa isi berkasnya.</p>
     */
    public static List<Object> parameterRow(String label, String value) {
        return List.of(label, value == null || value.isBlank() ? "Semua" : value);
    }
}
