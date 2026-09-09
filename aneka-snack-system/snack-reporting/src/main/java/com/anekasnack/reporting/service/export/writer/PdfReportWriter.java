package com.anekasnack.reporting.service.export.writer;

import com.anekasnack.reporting.entity.ReportFormat;
import com.anekasnack.reporting.service.export.ReportCellType;
import com.anekasnack.reporting.service.export.ReportColumn;
import com.anekasnack.reporting.service.export.ReportContent;
import com.anekasnack.reporting.service.export.ReportHeader;
import com.anekasnack.reporting.service.export.ReportSheet;
import com.anekasnack.reporting.service.export.ReportWriter;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/**
 * Perakit berkas {@code .pdf} (OpenPDF, UC-O-26 §19, FR-EXPORT-02/04).
 *
 * <p>OpenPDF, SENGAJA bukan iText 7 yang AGPL — lihat catatan lisensi di pom induk. Paketnya
 * masih {@code com.lowagie} karena ia fork iText 4.</p>
 *
 * <p>Lima keputusan yang membentuk kelas ini:</p>
 *
 * <p><b>1. LANDSCAPE.</b> Tabel laporan penjualan punya sebelas kolom; potret memaksa
 * lebarnya menyusut sampai nomor dokumen terpotong, dan nomor dokumen adalah kolom yang
 * paling sering dicari pembacanya.</p>
 *
 * <p><b>2. Kepala berulang di SETIAP halaman</b> ({@code setHeaderRows}), plus nomor halaman
 * "x dari y". Laporan tiga puluh halaman yang kepala kolomnya hanya ada di halaman pertama
 * memaksa pembacanya bolak-balik untuk tahu kolom keempat itu apa.</p>
 *
 * <p><b>3. Rupiah DIFORMAT ber-pemisah ribuan</b>, kebalikan dari .xlsx yang menulis angka
 * telanjang. PDF dibaca MANUSIA dan tidak akan pernah dijumlahkan rumus; angka tujuh digit
 * tanpa pemisah adalah angka yang salah dibaca.</p>
 *
 * <p><b>4. Logo disematkan bila ada, dan kegagalannya TIDAK menggagalkan berkas.</b> MinIO
 * yang sedang tidak sehat tidak boleh mengubah laporan yang datanya sempurna menjadi job
 * gagal — yang hilang cuma gambar di pojok kiri atas.</p>
 *
 * <p><b>5. Keadaan kosong (E1) ditangani di sini</b>, sekali untuk ketujuh laporan — lihat
 * {@link ReportWriter}.</p>
 */
@Slf4j
@Component
public class PdfReportWriter implements ReportWriter {

    private static final Font TITLE_FONT = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14);
    private static final Font HEADING_FONT = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11);
    private static final Font SUBTLE_FONT =
            FontFactory.getFont(FontFactory.HELVETICA, 8, Color.DARK_GRAY);
    private static final Font TABLE_HEADER_FONT =
            FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8);
    private static final Font CELL_FONT = FontFactory.getFont(FontFactory.HELVETICA, 8);
    private static final Font EMPTY_FONT =
            FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 9, Color.DARK_GRAY);

    private static final Color HEADER_BG = new Color(0xE5, 0xE5, 0xE5);

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_TIME =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    /** Pemisah ribuan gaya Indonesia — titik, bukan koma. */
    private static final DecimalFormat MONEY = money();

    @Override
    public ReportFormat format() {
        return ReportFormat.PDF;
    }

    @Override
    public byte[] write(ReportHeader header, ReportContent content) {
        Document doc = new Document(PageSize.A4.rotate(), 28, 28, 28, 32);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            PdfWriter writer = PdfWriter.getInstance(doc, out);
            writer.setPageEvent(new PageNumberFooter());
            doc.open();

            renderHeader(doc, header);
            renderSheet(doc, header, content.data());
            // Ringkasan mulai di halaman baru: ia dokumen yang berbeda sifatnya dari
            // daftarnya, dan penerima yang mencetak hanya lembar terakhir memang mencari
            // rekapnya — bukan dua puluh baris terakhir tabel yang kebetulan sehalaman.
            doc.newPage();
            renderSheet(doc, header, content.summary());

            doc.close();
            return out.toByteArray();
        } catch (DocumentException e) {
            throw new IllegalStateException("Gagal merakit berkas .pdf laporan", e);
        } finally {
            if (doc.isOpen()) {
                doc.close();
            }
        }
    }

    private void renderHeader(Document doc, ReportHeader header) throws DocumentException {
        if (header.logo() != null && header.logo().length > 0) {
            try {
                Image logo = Image.getInstance(header.logo());
                logo.scaleToFit(90, 45);
                logo.setAlignment(Element.ALIGN_LEFT);
                doc.add(logo);
            } catch (Exception e) {
                // Berkas yang datanya sempurna tidak boleh gagal karena satu gambar.
                log.warn("Logo UMKM gagal disematkan ke PDF laporan, dilewati: {}",
                        e.getMessage());
            }
        }
        doc.add(paragraph(header.umkmName(), TITLE_FONT));
        String identity = joinNonBlank(header.umkmAddress(), header.umkmPhone());
        if (!identity.isEmpty()) {
            doc.add(paragraph(identity, SUBTLE_FONT));
        }
        Paragraph title = paragraph(header.reportTitle(), HEADING_FONT);
        title.setSpacingBefore(8f);
        doc.add(title);
        doc.add(paragraph(header.periodLabel() + "  ·  dirakit " + header.generatedAtLabel(),
                SUBTLE_FONT));
    }

    private void renderSheet(Document doc, ReportHeader header, ReportSheet sheet)
            throws DocumentException {
        Paragraph name = paragraph(sheet.name(), HEADING_FONT);
        name.setSpacingBefore(12f);
        name.setSpacingAfter(6f);
        doc.add(name);

        if (sheet.rows().isEmpty()) {
            // Skenario E1 — berkasnya TETAP dibuat dan MENYEBUT periodenya. Berkas kosong
            // tanpa keterangan tak bisa dibedakan dari perakitan yang gagal.
            doc.add(paragraph("Tidak ada data pada periode " + header.periodLabel() + ".",
                    EMPTY_FONT));
            return;
        }

        PdfPTable table = new PdfPTable(relativeWidths(sheet.columns()));
        table.setWidthPercentage(100f);
        // Kepala kolom diulang di setiap halaman — laporan tiga puluh halaman yang kepalanya
        // hanya ada di halaman pertama memaksa pembacanya bolak-balik.
        table.setHeaderRows(1);

        for (ReportColumn col : sheet.columns()) {
            PdfPCell cell = new PdfPCell(new Phrase(col.header(), TABLE_HEADER_FONT));
            cell.setBackgroundColor(HEADER_BG);
            cell.setPadding(4f);
            cell.setBorderWidth(0.5f);
            table.addCell(cell);
        }

        for (List<Object> row : sheet.rows()) {
            for (int c = 0; c < sheet.columns().size(); c++) {
                ReportColumn col = sheet.columns().get(c);
                Object value = c < row.size() ? row.get(c) : null;
                PdfPCell cell = new PdfPCell(new Phrase(render(value, col.type()), CELL_FONT));
                cell.setPadding(3f);
                cell.setBorderWidth(0.25f);
                cell.setBorderColor(Color.LIGHT_GRAY);
                // Angka rata kanan: kolom uang yang rata kiri tidak bisa dibandingkan
                // sekilas, dan membandingkan besaran antar baris adalah alasan laporan
                // ini dicetak.
                if (col.type() == ReportCellType.RUPIAH || col.type() == ReportCellType.INTEGER) {
                    cell.setHorizontalAlignment(Element.ALIGN_RIGHT);
                }
                table.addCell(cell);
            }
        }
        doc.add(table);
    }

    /**
     * {@code widthChars} dipakai sebagai BOBOT relatif, bukan lebar mutlak.
     *
     * <p>Halaman punya lebar tetap; kolom yang menuntut lebar mutlak akan mendorong kolom
     * terakhir keluar halaman tanpa satu pun tanda — kolom yang HILANG dari laporan, dan
     * pembacanya mengira datanya memang tak ada.</p>
     */
    private static float[] relativeWidths(List<ReportColumn> columns) {
        float[] widths = new float[columns.size()];
        for (int i = 0; i < columns.size(); i++) {
            widths[i] = Math.max(columns.get(i).widthChars(), 4);
        }
        return widths;
    }

    private static String render(Object value, ReportCellType type) {
        // null berarti sel KOSONG — bukan nol. Menulis "0" pada kolom uang yang datanya
        // memang tidak ada membuat pembaca menjumlahkan angka yang tak pernah dicatat.
        if (value == null) {
            return "";
        }
        return switch (type) {
            case RUPIAH -> MONEY.format(((Number) value).longValue());
            case INTEGER -> MONEY.format(((Number) value).longValue());
            case DATE -> DATE.format((LocalDate) value);
            case DATETIME -> DATE_TIME.format((LocalDateTime) value);
            case TEXT -> String.valueOf(value);
        };
    }

    private static Paragraph paragraph(String text, Font font) {
        Paragraph p = new Paragraph(text == null ? "" : text, font);
        p.setAlignment(Element.ALIGN_LEFT);
        return p;
    }

    /**
     * Nilai setelan yang KOSONG dilewati, tidak diganti placeholder — UMKM yang belum
     * mengisi alamatnya lebih baik menerbitkan berkas tanpa baris alamat daripada berkas
     * ber-baris {@code "-"} yang terbaca seperti data yang hilang.
     */
    private static String joinNonBlank(String a, String b) {
        boolean hasA = a != null && !a.isBlank();
        boolean hasB = b != null && !b.isBlank();
        if (hasA && hasB) {
            return a + "  ·  " + b;
        }
        return hasA ? a : (hasB ? b : "");
    }

    private static DecimalFormat money() {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(Locale.ROOT);
        symbols.setGroupingSeparator('.');
        return new DecimalFormat("#,##0", symbols);
    }

    /**
     * Nomor halaman "x dari y" di kaki tiap halaman.
     *
     * <p>Ada karena berkas ini DICETAK dan diserahkan sebagai tumpukan kertas: lembar yang
     * tercecer tanpa nomor tidak bisa dikembalikan ke tempatnya, dan pembacanya tak punya
     * cara tahu apakah ia menerima laporan yang utuh.</p>
     */
    private static final class PageNumberFooter
            extends com.lowagie.text.pdf.PdfPageEventHelper {

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            Rectangle page = document.getPageSize();
            com.lowagie.text.pdf.ColumnText.showTextAligned(
                    writer.getDirectContent(),
                    Element.ALIGN_RIGHT,
                    new Phrase("Halaman " + writer.getPageNumber(), SUBTLE_FONT),
                    page.getWidth() - 28,
                    16,
                    0);
        }
    }
}
