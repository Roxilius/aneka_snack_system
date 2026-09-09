package com.anekasnack.reporting.service.export.writer;

import com.anekasnack.reporting.entity.ReportFormat;
import com.anekasnack.reporting.service.export.ReportCellType;
import com.anekasnack.reporting.service.export.ReportColumn;
import com.anekasnack.reporting.service.export.ReportContent;
import com.anekasnack.reporting.service.export.ReportHeader;
import com.anekasnack.reporting.service.export.ReportSheet;
import com.anekasnack.reporting.service.export.ReportWriter;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Perakit berkas {@code .xlsx} (Apache POI, UC-O-26 §19).
 *
 * <p>Empat keputusan yang membentuk kelas ini:</p>
 *
 * <p><b>1. {@code SXSSFWorkbook} berjendela 100 baris, bukan {@code XSSFWorkbook}.</b> Yang
 * kedua menahan SELURUH isi workbook di heap sampai ditulis; pada 50.000 baris itu ratusan
 * megabyte untuk satu berkas, dan job ekspor kedua yang berjalan bersamaan menjatuhkan
 * seluruh backend. Konsekuensinya {@code dispose()} WAJIB dipanggil — SXSSF menulis berkas
 * sementara ke disk, dan yang tidak dibuang menumpuk di sana tanpa satu pun gejala di layar.</p>
 *
 * <p><b>2. {@code CellStyle} dibuat SEKALI per workbook, tidak per sel.</b> POI punya batas
 * keras 64.000 style, dan gaya yang dibuat di dalam perulangan baris menabraknya persis pada
 * laporan besar — yakni laporan yang paling lama dirakit dan paling mahal untuk diulang.</p>
 *
 * <p><b>3. Rupiah ditulis sebagai ANGKA ber-format {@code #,##0}, bukan teks "Rp 1.200.000".</b>
 * Berkas ini dibuat untuk DIANALISA akuntan, dan kolom teks tidak bisa dijumlahkan Excel.
 * Alasan yang sama untuk tanggal: nilai tanggal ber-{@code dataFormat}, bukan string, supaya
 * bisa diurutkan dan difilter.</p>
 *
 * <p><b>4. Keadaan kosong (E1) ditangani di sini</b>, sekali untuk ketujuh laporan — lihat
 * {@link ReportWriter}.</p>
 *
 * <p>Logo UMKM sengaja TIDAK disematkan: berkas kerja yang dibuka untuk dijumlahkan tidak
 * butuh gambar, dan menyematkannya berarti job perakitan mengunduh berkas dari MinIO —
 * sehingga MinIO yang sedang tidak sehat mengubah laporan yang datanya sempurna menjadi job
 * gagal. PDF yang memakainya, sebab di sana kepala surat memang bagian dari dokumennya.</p>
 */
@Component
public class ExcelReportWriter implements ReportWriter {

    /** Baris pertama data setelah blok kepala; dipakai juga oleh freeze pane. */
    private static final int HEADER_ROWS = 5;

    @Override
    public ReportFormat format() {
        return ReportFormat.XLSX;
    }

    @Override
    public byte[] write(ReportHeader header, ReportContent content) {
        SXSSFWorkbook workbook = new SXSSFWorkbook(100);
        try {
            Styles styles = new Styles(workbook);
            renderSheet(workbook, styles, header, content.data(), header.periodLabel());
            renderSheet(workbook, styles, header, content.summary(), header.periodLabel());

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("Gagal merakit berkas .xlsx laporan", e);
        } finally {
            // WAJIB: SXSSF menulis berkas sementara ke disk. Yang tidak dibuang menumpuk di
            // sana tanpa satu pun gejala yang terlihat di layar mana pun.
            workbook.dispose();
            try {
                workbook.close();
            } catch (IOException ignored) {
                // Menutup workbook yang byte-nya sudah terambil tidak mengubah hasil apa pun.
            }
        }
    }

    private void renderSheet(Workbook workbook, Styles styles, ReportHeader header,
                             ReportSheet sheet, String periodLabel) {
        Sheet s = workbook.createSheet(sheet.name());
        int lastCol = Math.max(sheet.columns().size() - 1, 1);

        text(s, 0, header.umkmName(), styles.title, lastCol);
        text(s, 1, joinNonBlank(header.umkmAddress(), header.umkmPhone()), styles.subtle, lastCol);
        text(s, 2, header.reportTitle(), styles.heading, lastCol);
        text(s, 3, periodLabel + "  ·  dirakit " + header.generatedAtLabel(), styles.subtle, lastCol);

        Row headerRow = s.createRow(HEADER_ROWS);
        for (int c = 0; c < sheet.columns().size(); c++) {
            ReportColumn col = sheet.columns().get(c);
            org.apache.poi.ss.usermodel.Cell cell = headerRow.createCell(c);
            cell.setCellValue(col.header());
            cell.setCellStyle(styles.tableHeader);
            // setColumnWidth WAJIB dipanggil SEBELUM baris data ditulis: SXSSF sudah
            // membuang baris yang keluar jendela, dan autoSizeColumn karena itu tidak bisa
            // dipakai sama sekali di sini.
            s.setColumnWidth(c, Math.min(col.widthChars(), 100) * 256);
        }

        if (sheet.rows().isEmpty()) {
            // Skenario E1 — berkasnya TETAP dibuat dan MENGATAKAN periodenya kosong.
            // Kalimatnya menyebut periodenya, bukan kata "kosong" telanjang: berkas kosong
            // tanpa keterangan tak bisa dibedakan dari perakitan yang gagal.
            text(s, HEADER_ROWS + 1,
                    "Tidak ada data pada periode " + periodLabel + ".",
                    styles.emptyNote, lastCol);
            return;
        }

        int r = HEADER_ROWS + 1;
        for (List<Object> row : sheet.rows()) {
            Row dataRow = s.createRow(r++);
            for (int c = 0; c < sheet.columns().size() && c < row.size(); c++) {
                writeCell(dataRow.createCell(c), row.get(c), sheet.columns().get(c).type(), styles);
            }
        }

        // Freeze pane + autofilter hanya untuk sheet yang benar-benar tabel. Sheet Ringkasan
        // berisi blok parameter yang bukan tabel; autofilter di atasnya menawarkan penyaringan
        // yang tak berarti apa-apa.
        s.createFreezePane(0, HEADER_ROWS + 1);
        if (sheet.rows().size() > 1) {
            s.setAutoFilter(new CellRangeAddress(HEADER_ROWS, HEADER_ROWS, 0,
                    sheet.columns().size() - 1));
        }
    }

    private void writeCell(org.apache.poi.ss.usermodel.Cell cell, Object value,
                           ReportCellType type, Styles styles) {
        // null berarti sel KOSONG — bukan nol, bukan tanda hubung. Menulis nol pada kolom uang
        // yang datanya memang tidak ada membuat pembaca menjumlahkan angka yang tak pernah
        // dicatat siapa pun.
        if (value == null) {
            return;
        }
        switch (type) {
            case RUPIAH -> {
                cell.setCellValue(((Number) value).doubleValue());
                cell.setCellStyle(styles.rupiah);
            }
            case INTEGER -> {
                cell.setCellValue(((Number) value).doubleValue());
                cell.setCellStyle(styles.integer);
            }
            case DATE -> {
                cell.setCellValue((LocalDate) value);
                cell.setCellStyle(styles.date);
            }
            case DATETIME -> {
                cell.setCellValue((LocalDateTime) value);
                cell.setCellStyle(styles.dateTime);
            }
            case TEXT -> {
                cell.setCellValue(String.valueOf(value));
                cell.setCellStyle(styles.text);
            }
        }
    }

    private void text(Sheet s, int rowIndex, String value, CellStyle style, int lastCol) {
        Row row = s.createRow(rowIndex);
        org.apache.poi.ss.usermodel.Cell cell = row.createCell(0);
        cell.setCellValue(value == null ? "" : value);
        cell.setCellStyle(style);
        if (lastCol > 0) {
            s.addMergedRegion(new CellRangeAddress(rowIndex, rowIndex, 0, lastCol));
        }
    }

    /**
     * Nilai setelan yang KOSONG dilewati, tidak diganti placeholder: UMKM yang belum mengisi
     * alamatnya lebih baik menerbitkan berkas tanpa baris alamat daripada berkas ber-baris
     * {@code "-"} yang terbaca seperti data yang hilang.
     */
    private static String joinNonBlank(String a, String b) {
        boolean hasA = a != null && !a.isBlank();
        boolean hasB = b != null && !b.isBlank();
        if (hasA && hasB) {
            return a + "  ·  " + b;
        }
        return hasA ? a : (hasB ? b : "");
    }

    /**
     * Seluruh gaya workbook, dibuat SEKALI di konstruktor.
     *
     * <p>Kelas dalam, bukan field statis: {@code CellStyle} terikat pada workbook yang
     * membuatnya, dan menyimpannya statis berarti gaya milik satu berkas dipakai berkas
     * lain — yang pada POI berakhir sebagai berkas rusak, bukan sebagai galat.</p>
     */
    private static final class Styles {
        private final CellStyle title;
        private final CellStyle heading;
        private final CellStyle subtle;
        private final CellStyle tableHeader;
        private final CellStyle text;
        private final CellStyle integer;
        private final CellStyle rupiah;
        private final CellStyle date;
        private final CellStyle dateTime;
        private final CellStyle emptyNote;

        Styles(Workbook wb) {
            Font bold = wb.createFont();
            bold.setBold(true);
            Font big = wb.createFont();
            big.setBold(true);
            big.setFontHeightInPoints((short) 14);
            Font grey = wb.createFont();
            grey.setColor(IndexedColors.GREY_50_PERCENT.getIndex());
            Font italicGrey = wb.createFont();
            italicGrey.setItalic(true);
            italicGrey.setColor(IndexedColors.GREY_50_PERCENT.getIndex());

            title = wb.createCellStyle();
            title.setFont(big);

            heading = wb.createCellStyle();
            heading.setFont(bold);

            subtle = wb.createCellStyle();
            subtle.setFont(grey);

            emptyNote = wb.createCellStyle();
            emptyNote.setFont(italicGrey);

            tableHeader = wb.createCellStyle();
            tableHeader.setFont(bold);
            tableHeader.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            tableHeader.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            tableHeader.setBorderBottom(BorderStyle.THIN);
            tableHeader.setAlignment(HorizontalAlignment.LEFT);

            text = wb.createCellStyle();

            integer = wb.createCellStyle();
            integer.setDataFormat(wb.createDataFormat().getFormat("#,##0"));

            // `#,##0` TANPA "Rp": nilainya tetap ANGKA yang bisa dijumlahkan Excel, dan
            // memberi awalan mata uang di format sel akan membuat kolomnya terbaca sebagai
            // teks oleh sebagian pembaca CSV.
            rupiah = wb.createCellStyle();
            rupiah.setDataFormat(wb.createDataFormat().getFormat("#,##0"));

            date = wb.createCellStyle();
            date.setDataFormat(wb.createDataFormat().getFormat("dd/mm/yyyy"));

            dateTime = wb.createCellStyle();
            dateTime.setDataFormat(wb.createDataFormat().getFormat("dd/mm/yyyy hh:mm"));
        }
    }
}
