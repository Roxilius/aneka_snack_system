package com.anekasnack.reporting.service.export;

import com.anekasnack.reporting.entity.ReportType;
import com.anekasnack.reporting.model.ReportExportFilters;

import java.time.LocalDate;

/**
 * Perakit ISI satu jenis laporan (UC-O-26 §19).
 *
 * <p><b>Builder menghasilkan DATA; writer menghasilkan BYTE.</b> Tak satu pun implementasi
 * boleh menyentuh POI maupun OpenPDF — itulah yang membuat tujuh laporan kali dua format
 * bukan empat belas kelas, dan yang membuat laporan kedelapan cukup menambah satu kelas ini.</p>
 *
 * <p><b>Nama entitas di-resolve satu kali secara BATCH</b> atas himpunan id hasil query,
 * TIDAK pernah di dalam perulangan baris. Memanggil {@code OutletClient}/{@code ProductClient}
 * per baris adalah N+1 lintas modul — hal termahal di arsitektur ini (conventions.md §3.5) —
 * dan di sini ia terjadi 50.000 kali, bukan 20 seperti di layar.</p>
 *
 * <p><b>Keadaan kosong TIDAK ditangani di sini.</b> Bila hasil query nol baris, builder cukup
 * mengembalikan {@code ReportContent} ber-{@code rows} kosong; writer yang menulis keterangan
 * "tidak ada data pada periode …". Menaruhnya di builder berarti tujuh salinan aturan yang
 * sama, dan yang keenam pasti lupa — sehingga satu dari tujuh laporan menerbitkan berkas
 * kosong tanpa keterangan, yang tak bisa dibedakan dari kegagalan.</p>
 *
 * <p>Implementasi WAJIB {@code @Component}: {@code ReportBuilderRegistry} mengumpulkannya
 * lewat injeksi {@code List<ReportBuilder>} dan MENOLAK BOOT bila ada {@link ReportType} yang
 * tak punya perakitnya.</p>
 */
public interface ReportBuilder {

    ReportType type();

    /**
     * @param dateFrom untuk laporan berlingkup POSISI ({@code RECEIVABLE_AGING}, saldo stok)
     *                 nilainya sama dengan {@code dateTo} dan sengaja diabaikan — lihat
     *                 {@code CreateReportExportRequest}.
     * @param dateTo   batas akhir INKLUSIF sebagai tanggal; builder yang mengubahnya menjadi
     *                 batas atas eksklusif saat memanggil {@code *ExportClient}.
     */
    ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters filters);

    /**
     * Kalimat periode yang muncul di kepala berkas.
     *
     * <p>Dimiliki builder, bukan dirakit satu tempat untuk semua, sebab tidak semua laporan
     * berlingkup periode: laporan saldo berbunyi "Posisi per 5 Sep 2026", dan kalimat rentang
     * di atasnya akan membuat pembaca mengira angkanya berlaku untuk seluruh rentang itu.</p>
     */
    default String periodLabel(LocalDate dateFrom, LocalDate dateTo) {
        return ReportLabels.range(dateFrom, dateTo);
    }
}
