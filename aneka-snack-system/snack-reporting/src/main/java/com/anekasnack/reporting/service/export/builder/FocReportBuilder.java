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
import com.anekasnack.sales.client.FocExportRow;
import com.anekasnack.sales.client.FocExportTotals;
import com.anekasnack.sales.client.FocReasonTotalRow;
import com.anekasnack.sales.client.SalesExportClient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Laporan barang gratis / FOC (UC-O-26 §19, FR-EXPORT-01e).
 *
 * <p><b>Baris yang DIBATALKAN ikut, ditandai kolom "Dibatalkan".</b> Ia menyimpang dari layar
 * {@code /owner/reports} yang membuangnya, dan bedanya disengaja: layar menjawab "apa yang
 * berlaku sekarang", berkas ini menjawab "apa yang pernah terjadi" — dan nomor dokumen yang
 * bolong justru yang paling perlu bisa dijelaskan ke pemeriksa. Sheet Ringkasan memisahkan
 * nilai batal dari nilai total, tidak mengurangkannya: pembaca yang hanya melihat angka bersih
 * tak bisa membedakan bulan tanpa pembatalan dari bulan yang pembatalannya persis sebesar
 * tambahannya.</p>
 */
@Component
@RequiredArgsConstructor
public class FocReportBuilder implements ReportBuilder {

    private final SalesExportClient salesExportClient;
    private final OutletClient outletClient;

    @Override
    public ReportType type() {
        return ReportType.FOC;
    }

    @Override
    public ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters f) {
        List<FocExportRow> rows = ExportSupport.requireWithinLimit(
                salesExportClient.focTransactions(
                        ExportSupport.startOf(dateFrom), ExportSupport.endOf(dateTo),
                        f.outletId(), f.focReason(), ReportExportLimits.MAX_EXPORT_ROWS));

        // Nama outlet di-resolve SEKALI untuk seluruh daftar. Memanggilnya di dalam
        // perulangan baris adalah N+1 lintas modul, dan di sini ia terjadi ribuan kali.
        Map<UUID, String> outletNames = outletNames(rows);

        List<List<Object>> data = new ArrayList<>(rows.size());
        for (FocExportRow r : rows) {
            data.add(ExportSupport.row(
                    r.docNo(),
                    ExportSupport.inDocZone(r.givenAt(), r.createdTz()),
                    // "Walk-in" untuk outletId null, "—" untuk outlet yang sudah dihapus.
                    // Keduanya dibedakan: yang pertama memang tak beroutlet, yang kedua
                    // punya outlet yang namanya tak bisa lagi diambil.
                    ReportLabels.nameOr(outletNames, r.outletId(), "Walk-in"),
                    reasonLabel(r.reason()),
                    nullSafe(r.recipientName()),
                    r.totalValue(),
                    r.canceledAt() == null ? "" : "Ya",
                    nullSafe(r.notes())));
        }

        FocExportTotals totals = salesExportClient.focTotals(
                ExportSupport.startOf(dateFrom), ExportSupport.endOf(dateTo),
                f.outletId(), f.focReason());

        return new ReportContent(ReportLabels.titleOf(ReportType.FOC),
                new ReportSheet("Data", COLUMNS, data),
                summarySheet(dateFrom, dateTo, f, totals, outletNames));
    }

    private ReportSheet summarySheet(LocalDate dateFrom, LocalDate dateTo,
                                     ReportExportFilters f, FocExportTotals t,
                                     Map<UUID, String> outletNames) {
        List<List<Object>> rows = new ArrayList<>();
        rows.add(ExportSupport.row("Jumlah transaksi", (long) t.transactionCount()));
        rows.add(ExportSupport.row("Total nilai barang gratis", t.totalValue()));
        // Batal DIPISAH, tidak dikurangkan — lihat Javadoc kelas.
        rows.add(ExportSupport.row("Di antaranya dibatalkan (transaksi)", t.canceledCount()));
        rows.add(ExportSupport.row("Di antaranya dibatalkan (nilai)", t.canceledValue()));
        rows.add(ExportSupport.row("", ""));
        for (FocReasonTotalRow r : t.byReason()) {
            rows.add(ExportSupport.row("Alasan · " + reasonLabel(r.reason()), r.totalValue()));
        }
        rows.add(ExportSupport.row("", ""));
        // Blok parameter: berkas ini diserahkan ke orang yang TIDAK melihat layar yang
        // membuatnya, jadi ia harus menyatakan cakupannya sendiri.
        rows.add(ReportContent.parameterRow("Periode", ReportLabels.range(dateFrom, dateTo)));
        rows.add(ReportContent.parameterRow("Outlet",
                f.outletId() == null ? null : ReportLabels.nameOr(outletNames, f.outletId(), null)));
        rows.add(ReportContent.parameterRow("Alasan",
                f.focReason() == null ? null : reasonLabel(f.focReason())));
        return new ReportSheet("Ringkasan", ExportSupport.SUMMARY_COLUMNS, rows);
    }

    private Map<UUID, String> outletNames(List<FocExportRow> rows) {
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, OutletClientResponse> outlets =
                outletClient.getOutlets(ExportSupport.idsOf(rows, FocExportRow::outletId));
        outlets.forEach((id, o) -> names.put(id, o.name()));
        return names;
    }

    /**
     * Alasan FOC dalam bahasa Indonesia.
     *
     * <p>Nilai yang tak dikenali diteruskan APA ADANYA, bukan diganti "Lainnya": alasan baru
     * yang lahir di seed akan tampil sebagai konstantanya sendiri — jelek tapi benar —
     * alih-alih menyamar sebagai alasan yang berbeda.</p>
     */
    private static String reasonLabel(String reason) {
        if (reason == null) {
            return "";
        }
        return switch (reason) {
            case "SAMPLE" -> "Sampel";
            case "PROMO" -> "Promo";
            case "BONUS" -> "Bonus";
            case "COMPLAINT_COMPENSATION" -> "Kompensasi komplain";
            case "OTHER" -> "Lainnya";
            default -> reason;
        };
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private static final List<ReportColumn> COLUMNS = List.of(
            ReportColumn.text("No. Dokumen", 18),
            ReportColumn.dateTime("Waktu"),
            ReportColumn.text("Outlet", 28),
            ReportColumn.text("Alasan", 20),
            ReportColumn.text("Penerima", 22),
            ReportColumn.rupiah("Nilai"),
            ReportColumn.text("Dibatalkan", 12),
            ReportColumn.text("Catatan", 30));
}
