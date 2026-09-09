package com.anekasnack.reporting.service.export.builder;

import com.anekasnack.reporting.entity.ReportType;
import com.anekasnack.reporting.model.ReportExportFilters;
import com.anekasnack.reporting.model.SalesPerformanceListResponse;
import com.anekasnack.reporting.model.SalesPerformanceResponse;
import com.anekasnack.reporting.model.SalesPerformanceSummaryResponse;
import com.anekasnack.reporting.service.PerformanceService;
import com.anekasnack.reporting.service.export.ReportBuilder;
import com.anekasnack.reporting.service.export.ReportColumn;
import com.anekasnack.reporting.service.export.ReportContent;
import com.anekasnack.reporting.service.export.ReportLabels;
import com.anekasnack.reporting.service.export.ReportSheet;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Laporan Performa Sales (UC-O-26 §19, FR-EXPORT-01e).
 *
 * <p><b>Satu-satunya builder yang TIDAK memanggil {@code *ExportClient}.</b> Perakitannya
 * sudah ada di modul ini — {@code PerformanceService.listSalesPerformance} yang melayani layar
 * {@code /owner/performance} — dan angka penilaian tentang ORANG tidak boleh punya dua sumber
 * yang bisa menyimpang. Bila kelak keduanya berselisih, yang berselisih adalah berkas yang
 * dicetak untuk rapat penilaian terhadap layar yang dibuka di rapat yang sama.</p>
 *
 * <p><b>Daftarnya TIDAK berpaginasi</b>, mengikuti sifat layar aslinya: peringkat hanya
 * bermakna bila seluruh barisnya terlihat sekaligus. Ekspor karena itu tak perlu
 * {@code maxRows} sama sekali — barisnya sebanyak sales aktif perusahaan.</p>
 *
 * <p><b>Kolom "Piutang Beredar" adalah SALDO, bukan angka periode</b>, dan kepala kolomnya
 * MENGATAKAN itu: kolom yang tidak ikut berubah saat periode diganti terbaca persis seperti
 * kolom yang rusak. Aturan yang sama sudah berlaku di layar aslinya.</p>
 *
 * <p>Sales tanpa satu pun trip TETAP muncul sebagai baris bernilai nol — ini daftar ORANG,
 * bukan daftar pekerjaan, dan yang dicari owner saat menilai justru siapa yang tidak bergerak.</p>
 */
@Component
@RequiredArgsConstructor
public class SalesPerformanceReportBuilder implements ReportBuilder {

    private final PerformanceService performanceService;

    @Override
    public ReportType type() {
        return ReportType.SALES_PERFORMANCE;
    }

    @Override
    public ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters f) {
        // "custom" + rentang eksplisit: periode ekspor selalu tanggal, tidak pernah preset —
        // preset ("month") akan menjawab pertanyaan yang berbeda dari yang diminta owner.
        // Urutan ditetapkan SERVER, sama dengan layarnya, supaya peringkat di berkas dan di
        // layar mustahil berselisih.
        SalesPerformanceListResponse result = performanceService.listSalesPerformance(
                "custom", dateFrom, dateTo, "totalSales", "desc");

        List<List<Object>> data = new ArrayList<>(result.content().size());
        int rank = 1;
        for (SalesPerformanceResponse r : result.content()) {
            data.add(ExportSupport.row(
                    // Peringkat ikut tercetak: berkas yang diurutkan tapi tak bernomor akan
                    // kehilangan urutannya begitu penerimanya menyortir kolom lain di Excel.
                    (long) rank++,
                    r.salesName(),
                    r.tripCount(),
                    (long) r.outletVisited(),
                    (long) r.invoiceCount(),
                    r.totalSales(),
                    r.focValue(),
                    r.expenseTotal(),
                    r.marginTrip(),
                    r.avgActivityDurationMinutes() == null
                            ? null : (long) r.avgActivityDurationMinutes(),
                    r.outstandingReceivable()));
        }

        return new ReportContent(ReportLabels.titleOf(ReportType.SALES_PERFORMANCE),
                new ReportSheet("Data", COLUMNS, data),
                summarySheet(dateFrom, dateTo, result.summary()));
    }

    private ReportSheet summarySheet(LocalDate dateFrom, LocalDate dateTo,
                                     SalesPerformanceSummaryResponse s) {
        List<List<Object>> rows = new ArrayList<>();
        rows.add(ExportSupport.row("Jumlah sales dinilai", (long) s.salesCount()));
        rows.add(ExportSupport.row("Total penjualan", s.totalSales()));
        rows.add(ExportSupport.row("Jumlah invoice", s.invoiceCount()));
        rows.add(ExportSupport.row("Outlet dikunjungi", s.outletVisited()));
        rows.add(ExportSupport.row("Nilai barang gratis", s.focValue()));
        rows.add(ExportSupport.row("Total biaya trip", s.expenseTotal()));
        rows.add(ExportSupport.row("Margin trip", s.marginTrip()));
        rows.add(ExportSupport.row("Piutang beredar (saldo)", s.outstandingReceivable()));
        // Kolom yang tidak ikut berubah saat periode diganti terbaca persis seperti kolom
        // yang rusak — karena itu sebabnya dikatakan, bukan dibiarkan disimpulkan.
        rows.add(ExportSupport.row("Catatan",
                "Piutang beredar adalah SALDO saat berkas dirakit, bukan angka periode: "
                        + "ia tidak berubah walau periode laporannya diganti."));
        rows.add(ExportSupport.row("", ""));
        rows.add(ReportContent.parameterRow("Periode", ReportLabels.range(dateFrom, dateTo)));
        rows.add(ReportContent.parameterRow("Urutan", "Total penjualan, terbesar dulu"));
        return new ReportSheet("Ringkasan", ExportSupport.SUMMARY_COLUMNS, rows);
    }

    private static final List<ReportColumn> COLUMNS = List.of(
            ReportColumn.integer("Peringkat"),
            ReportColumn.text("Sales", 28),
            ReportColumn.integer("Trip"),
            ReportColumn.integer("Outlet Dikunjungi"),
            ReportColumn.integer("Invoice"),
            ReportColumn.rupiah("Total Penjualan"),
            ReportColumn.rupiah("Barang Gratis"),
            ReportColumn.rupiah("Biaya Trip"),
            ReportColumn.rupiah("Margin Trip"),
            ReportColumn.integer("Rata Kunjungan (mnt)"),
            ReportColumn.rupiah("Piutang Beredar (saldo)"));
}
