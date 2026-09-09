package com.anekasnack.reporting.service.export;

/**
 * Jenis sel laporan — menentukan cara WRITER memformatnya, bukan cara builder mengisinya
 * (UC-O-26 §19).
 *
 * <p>Nilai di {@code ReportSheet.rows} selalu mentah; jenis inilah yang memberitahu writer
 * bagaimana menampilkannya, dan kedua writer boleh menjawabnya berbeda: {@code RUPIAH} di
 * .xlsx menjadi ANGKA ber-format {@code #,##0} yang bisa dijumlahkan rumus, sedangkan di .pdf
 * menjadi teks ber-pemisah ribuan yang dibaca manusia. Kalau formatnya ditetapkan builder,
 * salah satu dari dua medium itu pasti dirugikan.</p>
 */
public enum ReportCellType {
    TEXT,
    /** {@code Long}/{@code Integer} — cacah, qty. */
    INTEGER,
    /** {@code Long} Rupiah INTEGER, tanpa desimal (conventions.md §uang). */
    RUPIAH,
    /** {@code java.time.LocalDate}. */
    DATE,
    /**
     * {@code java.time.LocalDateTime} yang SUDAH dikonversi builder ke zona dokumennya.
     *
     * <p>Konversi zona milik builder, bukan writer: hanya builder yang tahu bahwa sebuah
     * baris punya {@code createdTz} sendiri (conventions.md §3.9), dan writer yang menebak
     * WIB akan menggeser jam setiap dokumen yang dibuat di WITA/WIT sejauh satu-dua jam —
     * meleset dari struk yang dipegang pelanggan.</p>
     */
    DATETIME
}
