package com.anekasnack.reporting.service.export;

/**
 * Definisi satu kolom laporan (UC-O-26 §19).
 *
 * @param header      judul kolom berbahasa Indonesia, dipajang apa adanya.
 * @param type        menentukan cara writer memformat selnya — bukan cara builder mengisinya.
 * @param widthChars  lebar kolom dalam satuan karakter. Ditetapkan builder karena hanya ia
 *                    yang tahu isi kolomnya: nama outlet butuh ruang, qty tidak. Writer PDF
 *                    memakainya sebagai BOBOT relatif, bukan lebar mutlak — halaman punya
 *                    lebar tetap, dan kolom yang menuntut lebar mutlak akan mendorong kolom
 *                    terakhir keluar halaman tanpa satu pun tanda.
 */
public record ReportColumn(String header, ReportCellType type, int widthChars) {

    /** Kolom teks dengan lebar lazim — bentuk yang paling sering dipakai builder. */
    public static ReportColumn text(String header, int widthChars) {
        return new ReportColumn(header, ReportCellType.TEXT, widthChars);
    }

    /** Kolom uang. Nilainya {@code Long} rupiah INTEGER, tanpa desimal (conventions.md). */
    public static ReportColumn rupiah(String header) {
        return new ReportColumn(header, ReportCellType.RUPIAH, 16);
    }

    public static ReportColumn integer(String header) {
        return new ReportColumn(header, ReportCellType.INTEGER, 10);
    }

    public static ReportColumn date(String header) {
        return new ReportColumn(header, ReportCellType.DATE, 12);
    }

    public static ReportColumn dateTime(String header) {
        return new ReportColumn(header, ReportCellType.DATETIME, 18);
    }
}
