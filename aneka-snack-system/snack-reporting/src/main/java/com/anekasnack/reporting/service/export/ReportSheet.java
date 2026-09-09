package com.anekasnack.reporting.service.export;

import java.util.List;

/**
 * Satu tabel laporan: nama, definisi kolom, dan barisnya (UC-O-26 §19).
 *
 * <p>{@code rows} berisi nilai MENTAH — {@code Long} untuk Rupiah, {@code LocalDate} untuk
 * tanggal, {@code String} untuk teks — bukan teks yang sudah diformat. Itu yang membuat kolom
 * uang di .xlsx bisa dijumlahkan Excel: berkas ini dibuat untuk DIANALISA, dan kolom teks
 * berisi {@code "Rp 1.200.000"} tidak bisa dijumlahkan siapa pun. Writer yang memformatnya,
 * masing-masing menurut mediumnya — PDF dibaca manusia dan memang memakai pemisah ribuan,
 * Excel dibaca rumus dan tidak.</p>
 *
 * <p>Nilai {@code null} di dalam baris berarti sel KOSONG, bukan nol dan bukan tanda hubung.
 * Writer yang memutuskan bagaimana menampilkannya, sehingga tujuh builder tidak perlu
 * sepakat sendiri-sendiri tentang cara menulis "tidak ada".</p>
 */
public record ReportSheet(String name, List<ReportColumn> columns, List<List<Object>> rows) {

    public ReportSheet {
        if (columns == null || columns.isEmpty()) {
            throw new IllegalArgumentException(
                    "Sheet tanpa kolom tidak bisa dirender: kepala kolomnya yang menjelaskan "
                            + "isi berkas, termasuk ketika barisnya nol.");
        }
        rows = rows == null ? List.of() : rows;
    }
}
