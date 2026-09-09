package com.anekasnack.reporting.service.export.builder;

import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
import com.anekasnack.reporting.entity.ReportType;
import com.anekasnack.reporting.model.ReportExportFilters;
import com.anekasnack.reporting.service.export.ReportBuilder;
import com.anekasnack.reporting.service.export.ReportColumn;
import com.anekasnack.reporting.service.export.ReportContent;
import com.anekasnack.reporting.service.export.ReportExportLimits;
import com.anekasnack.reporting.service.export.ReportLabels;
import com.anekasnack.reporting.service.export.ReportSheet;
import com.anekasnack.sales.client.InvoiceExportRow;
import com.anekasnack.sales.client.ReceiptExportRow;
import com.anekasnack.sales.client.SalesExportClient;
import com.anekasnack.sales.client.SalesExportTotals;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Laporan Penjualan — invoice DAN kuitansi (UC-O-26 §19, FR-EXPORT-01b).
 *
 * <p><b>Kedua jenis dokumen berdiri di SATU sheet Data, berurutan menurut waktu.</b> Invoice
 * dan kuitansi adalah dua sisi transaksi yang sama, dan akuntan yang merekonsiliasinya
 * membaca keduanya berdampingan — dua sheet terpisah menuntutnya menggabungkan sendiri dua
 * garis waktu. Kolom "Jenis" yang membedakannya karena itu WAJIB ikut, dan kolom uangnya tidak
 * boleh dijumlahkan buta: nilai invoice dan uang diterima adalah dua besaran berbeda.</p>
 *
 * <p><b>Invoice {@code VOID} ikut bila saringan status membolehkannya</b>, dan kolom "Status"
 * selalu tercetak sekalipun saringannya hanya satu nilai — total yang tidak menyebut status
 * dokumennya membuat penerima menjumlahkan baris batal bersama yang sah. Ini penyimpangan
 * SADAR dari aturan modul penjualan; lihat {@code SalesExportClient}.</p>
 *
 * <p><b>Rekap kuitansi hanya menghitung yang {@code ACTIVE}</b>, sedangkan daftarnya memuat
 * yang {@code VOID}. Pembedaan itu disengaja — daftar menjawab "apa yang pernah tercatat",
 * rekap menjawab "berapa uang yang benar-benar masuk — dan sheet Ringkasan MENGATAKANNYA,
 * sebab pembaca yang menjumlahkan sendiri kolom daftarnya akan mendapat angka lain, dan
 * selisih yang tak dijelaskan pada laporan keuangan terbaca sebagai kesalahan.</p>
 */
@Component
@RequiredArgsConstructor
public class SalesReportBuilder implements ReportBuilder {

    private final SalesExportClient salesExportClient;
    private final OutletClient outletClient;

    @Override
    public ReportType type() {
        return ReportType.SALES;
    }

    @Override
    public ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters f) {
        Instant from = ExportSupport.startOf(dateFrom);
        Instant to = ExportSupport.endOf(dateTo);

        List<InvoiceExportRow> invoices = ExportSupport.requireWithinLimit(
                salesExportClient.invoices(from, to, f.outletId(), f.invoiceStatuses(),
                        ReportExportLimits.MAX_EXPORT_ROWS));
        List<ReceiptExportRow> receipts = ExportSupport.requireWithinLimit(
                salesExportClient.receipts(from, to, f.outletId(),
                        ReportExportLimits.MAX_EXPORT_ROWS));

        // Satu pelabelan untuk KEDUA daftar sekaligus — dua panggilan terpisah membayar dua
        // kali untuk outlet yang sama, dan kebanyakan outlet muncul di keduanya.
        Map<UUID, String> outletNames = outletNames(invoices, receipts);

        List<List<Object>> data = new ArrayList<>(invoices.size() + receipts.size());
        for (InvoiceExportRow r : invoices) {
            data.add(ExportSupport.row(
                    "Invoice",
                    r.docNo(),
                    ExportSupport.inDocZone(r.issuedAt(), r.createdTz()),
                    ReportLabels.nameOr(outletNames, r.outletId(), "Walk-in"),
                    invoiceStatusLabel(r.status()),
                    r.totalAmount(),
                    r.paidAmount(),
                    r.outstandingAmount(),
                    // Kolom tunai/transfer sengaja kosong pada baris invoice: invoice tidak
                    // menerima uang, dan mengisinya nol membuat kolomnya bisa dijumlahkan
                    // sebagai penerimaan yang tak pernah ada.
                    null,
                    null,
                    r.dueDate()));
        }
        for (ReceiptExportRow r : receipts) {
            data.add(ExportSupport.row(
                    "Kuitansi",
                    r.docNo(),
                    ExportSupport.inDocZone(r.receivedAt(), r.createdTz()),
                    ReportLabels.nameOr(outletNames, r.outletId(), "Walk-in"),
                    receiptStatusLabel(r.status()),
                    // Nilai/terbayar/sisa milik invoice — kosong di baris kuitansi.
                    null,
                    null,
                    null,
                    r.cashAmount(),
                    r.transferAmount(),
                    null));
        }
        // Urut menurut waktu, kolom ketiga. Dua daftar yang disambung apa adanya membuat
        // seluruh kuitansi berdiri di bawah seluruh invoice — bentuk yang justru menghalangi
        // rekonsiliasi yang jadi alasan berkas ini dibuka.
        data.sort((a, b) -> compareTimes(a.get(2), b.get(2)));

        SalesExportTotals totals =
                salesExportClient.salesTotals(from, to, f.outletId(), f.invoiceStatuses());

        return new ReportContent(ReportLabels.titleOf(ReportType.SALES),
                new ReportSheet("Data", COLUMNS, data),
                summarySheet(dateFrom, dateTo, f, totals, outletNames));
    }

    private ReportSheet summarySheet(LocalDate dateFrom, LocalDate dateTo,
                                     ReportExportFilters f, SalesExportTotals t,
                                     Map<UUID, String> outletNames) {
        List<List<Object>> rows = new ArrayList<>();
        rows.add(ExportSupport.row("Jumlah invoice", t.invoiceCount()));
        rows.add(ExportSupport.row("Total nilai invoice", t.totalInvoiced()));
        rows.add(ExportSupport.row("Total terbayar", t.totalPaid()));
        rows.add(ExportSupport.row("Sisa tagihan", t.totalOutstanding()));
        rows.add(ExportSupport.row("", ""));
        rows.add(ExportSupport.row("Jumlah kuitansi (aktif)", t.receiptCount()));
        rows.add(ExportSupport.row("Uang tunai diterima", t.totalCashReceived()));
        rows.add(ExportSupport.row("Transfer diterima", t.totalTransferReceived()));
        // Pembedaan yang WAJIB dikatakan — lihat Javadoc kelas.
        rows.add(ExportSupport.row("Catatan",
                "Rekap penerimaan hanya menghitung kuitansi berstatus AKTIF, sedangkan "
                        + "sheet Data juga memuat kuitansi yang dibatalkan."));
        rows.add(ExportSupport.row("", ""));
        rows.add(ReportContent.parameterRow("Periode", ReportLabels.range(dateFrom, dateTo)));
        rows.add(ReportContent.parameterRow("Outlet",
                f.outletId() == null ? null : ReportLabels.nameOr(outletNames, f.outletId(), null)));
        rows.add(ReportContent.parameterRow("Status invoice",
                f.invoiceStatuses() == null || f.invoiceStatuses().isEmpty()
                        ? null
                        : String.join(", ", f.invoiceStatuses())));
        return new ReportSheet("Ringkasan", ExportSupport.SUMMARY_COLUMNS, rows);
    }

    private Map<UUID, String> outletNames(List<InvoiceExportRow> invoices,
                                          List<ReceiptExportRow> receipts) {
        Set<UUID> ids = new LinkedHashSet<>(
                ExportSupport.idsOf(invoices, InvoiceExportRow::outletId));
        ids.addAll(ExportSupport.idsOf(receipts, ReceiptExportRow::outletId));
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, OutletClientResponse> outlets = outletClient.getOutlets(ids);
        outlets.forEach((id, o) -> names.put(id, o.name()));
        return names;
    }

    private static int compareTimes(Object a, Object b) {
        if (a == null || b == null) {
            return a == null ? (b == null ? 0 : -1) : 1;
        }
        return ((java.time.LocalDateTime) a).compareTo((java.time.LocalDateTime) b);
    }

    /** Status yang tak dikenali diteruskan APA ADANYA — lihat catatan di FocReportBuilder. */
    private static String invoiceStatusLabel(String status) {
        if (status == null) {
            return "";
        }
        return switch (status) {
            case "UNPAID" -> "Belum dibayar";
            case "PARTIAL" -> "Sebagian";
            case "PAID" -> "Lunas";
            case "VOID" -> "Dibatalkan";
            default -> status;
        };
    }

    private static String receiptStatusLabel(String status) {
        if (status == null) {
            return "";
        }
        return switch (status) {
            case "ACTIVE" -> "Aktif";
            case "VOID" -> "Dibatalkan";
            default -> status;
        };
    }

    private static final List<ReportColumn> COLUMNS = List.of(
            ReportColumn.text("Jenis", 10),
            ReportColumn.text("No. Dokumen", 18),
            ReportColumn.dateTime("Waktu"),
            ReportColumn.text("Outlet", 28),
            ReportColumn.text("Status", 16),
            ReportColumn.rupiah("Nilai Invoice"),
            ReportColumn.rupiah("Terbayar"),
            ReportColumn.rupiah("Sisa Tagihan"),
            ReportColumn.rupiah("Tunai Diterima"),
            ReportColumn.rupiah("Transfer Diterima"),
            ReportColumn.date("Jatuh Tempo"));
}
