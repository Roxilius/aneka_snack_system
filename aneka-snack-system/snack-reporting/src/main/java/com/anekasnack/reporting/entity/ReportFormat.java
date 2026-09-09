package com.anekasnack.reporting.entity;

/**
 * Format berkas ekspor (UC-O-26 §19, FR-EXPORT-02).
 *
 * <p>Keduanya merakit {@code ReportContent} yang SAMA — pemisahan builder (data) dari writer
 * (byte) itulah yang membuat tujuh laporan kali dua format bukan empat belas kelas.</p>
 *
 * <p>{@code contentType} dan {@code extension} hidup di sini, bukan di controller: nama berkas
 * dan tipe kontennya harus lahir dari satu tempat, sebab keduanya dibaca browser bersamaan dan
 * berkas {@code .xlsx} yang bertipe PDF akan dibuka Excel sebagai berkas rusak.</p>
 */
public enum ReportFormat {

    XLSX("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    PDF("pdf", "application/pdf");

    private final String extension;
    private final String contentType;

    ReportFormat(String extension, String contentType) {
        this.extension = extension;
        this.contentType = contentType;
    }

    public String extension() {
        return extension;
    }

    public String contentType() {
        return contentType;
    }
}
