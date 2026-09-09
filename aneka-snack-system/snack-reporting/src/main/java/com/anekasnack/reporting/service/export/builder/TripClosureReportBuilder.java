package com.anekasnack.reporting.service.export.builder;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.master.client.RouteClient;
import com.anekasnack.master.client.RouteClientResponse;
import com.anekasnack.reporting.entity.ReportType;
import com.anekasnack.reporting.model.ReportExportFilters;
import com.anekasnack.reporting.service.export.ReportBuilder;
import com.anekasnack.reporting.service.export.ReportColumn;
import com.anekasnack.reporting.service.export.ReportContent;
import com.anekasnack.reporting.service.export.ReportExportLimits;
import com.anekasnack.reporting.service.export.ReportLabels;
import com.anekasnack.reporting.service.export.ReportSheet;
import com.anekasnack.trip.client.TripClosureExportRow;
import com.anekasnack.trip.client.TripClosureExportTotals;
import com.anekasnack.trip.client.TripExportClient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Laporan Penutupan Trip (UC-O-26 §19, FR-EXPORT-01e).
 *
 * <p><b>Angkanya potret yang DIBEKUKAN saat trip ditutup</b>, dibaca dari
 * {@code trip.trip_closures} dan tidak pernah dihitung ulang dari dokumen penjualan hari ini.
 * Baris penutupan itulah yang ditandatangani, dan menghitung ulang akan menghasilkan angka
 * berbeda untuk trip yang kuitansinya kemudian di-void — dua angka sah yang berselisih pada
 * dokumen yang sama.</p>
 *
 * <p><b>Rentangnya diukur terhadap KAPAN DITUTUP, bukan kapan trip berjalan.</b> Yang
 * direkonsiliasi akuntan adalah setoran, dan setoran terjadi saat penutupan; trip yang mulai
 * akhir Juli lalu ditutup awal Agustus karena itu masuk laporan Agustus. Kolom tanggal
 * rencana tetap ikut supaya pembacanya bisa melihat perbedaan itu sendiri.</p>
 *
 * <p><b>Selisih setoran dihitung DI SINI, satu tempat</b> — {@code (tunai − biaya) − setoran},
 * cerminan {@code computeExpectedDeposit}/{@code depositVariance} di
 * {@code @anekasnack/calc}. Duplikasi lintas-bahasa yang tak terhindarkan (paket itu
 * TypeScript, tak bisa dipanggil JVM); yang bisa dijaga adalah rumusnya berdiri di SATU tempat
 * di tiap sisi, dan bahwa perubahan di salah satunya menuntut perubahan di sini. Angka ini
 * TIDAK dibawa oleh {@code TripClosureExportRow}, justru supaya tak ada kesan ia datang dari
 * database.</p>
 */
@Component
@RequiredArgsConstructor
public class TripClosureReportBuilder implements ReportBuilder {

    private final TripExportClient tripExportClient;
    private final UserClient userClient;
    private final RouteClient routeClient;

    @Override
    public ReportType type() {
        return ReportType.TRIP_CLOSURE;
    }

    @Override
    public ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters f) {
        Instant from = ExportSupport.startOf(dateFrom);
        Instant to = ExportSupport.endOf(dateTo);

        List<TripClosureExportRow> rows = ExportSupport.requireWithinLimit(
                tripExportClient.closures(from, to, f.salesUserId(),
                        ReportExportLimits.MAX_EXPORT_ROWS));

        Map<UUID, String> salesNames = salesNames(rows);
        Map<UUID, String> routeNames = routeNames(rows);

        List<List<Object>> data = new ArrayList<>(rows.size());
        for (TripClosureExportRow r : rows) {
            long expected = expectedDeposit(r.totalCashCollected(), r.totalExpense());
            data.add(ExportSupport.row(
                    r.docNo(),
                    ExportSupport.inDocZone(r.closedAt(), r.createdTz()),
                    ReportLabels.nameOr(salesNames, r.salesUserId(), "—"),
                    ReportLabels.nameOr(routeNames, r.routeId(), "—"),
                    r.plannedStartDate(),
                    r.totalSales(),
                    r.totalCashCollected(),
                    r.totalTransferCollected(),
                    r.totalOutstandingReceivable(),
                    r.totalExpense(),
                    expected,
                    r.cashDeposited(),
                    // Positif = lebih, negatif = kurang. Dipajang apa adanya, tidak
                    // di-absolutkan: arah selisihnya justru yang dicari owner.
                    r.cashDeposited() - expected));
        }

        TripClosureExportTotals totals =
                tripExportClient.closureTotals(from, to, f.salesUserId());

        return new ReportContent(ReportLabels.titleOf(ReportType.TRIP_CLOSURE),
                new ReportSheet("Data", COLUMNS, data),
                summarySheet(dateFrom, dateTo, f, totals, salesNames));
    }

    private ReportSheet summarySheet(LocalDate dateFrom, LocalDate dateTo,
                                     ReportExportFilters f, TripClosureExportTotals t,
                                     Map<UUID, String> salesNames) {
        long expected = expectedDeposit(t.totalCashCollected(), t.totalExpense());
        List<List<Object>> rows = new ArrayList<>();
        rows.add(ExportSupport.row("Trip ditutup", t.tripCount()));
        rows.add(ExportSupport.row("Total penjualan", t.totalSales()));
        rows.add(ExportSupport.row("Tunai terkumpul", t.totalCashCollected()));
        rows.add(ExportSupport.row("Transfer terkumpul", t.totalTransferCollected()));
        rows.add(ExportSupport.row("Piutang tertinggal", t.totalOutstandingReceivable()));
        rows.add(ExportSupport.row("Total biaya trip", t.totalExpense()));
        rows.add(ExportSupport.row("Setoran seharusnya", expected));
        rows.add(ExportSupport.row("Setoran diterima", t.totalCashDeposited()));
        rows.add(ExportSupport.row("Selisih setoran", t.totalCashDeposited() - expected));
        rows.add(ExportSupport.row("Catatan",
                "Setoran seharusnya = tunai terkumpul − biaya trip. Selisih positif berarti "
                        + "lebih setor, negatif berarti kurang setor."));
        rows.add(ExportSupport.row("", ""));
        rows.add(ReportContent.parameterRow("Periode penutupan",
                ReportLabels.range(dateFrom, dateTo)));
        rows.add(ReportContent.parameterRow("Sales",
                f.salesUserId() == null ? null
                        : ReportLabels.nameOr(salesNames, f.salesUserId(), null)));
        return new ReportSheet("Ringkasan", ExportSupport.SUMMARY_COLUMNS, rows);
    }

    /** Cerminan {@code computeExpectedDeposit} — lihat Javadoc kelas soal duplikasinya. */
    private static long expectedDeposit(long totalCashCollected, long totalExpense) {
        return totalCashCollected - totalExpense;
    }

    private Map<UUID, String> salesNames(List<TripClosureExportRow> rows) {
        Map<UUID, String> names = new HashMap<>();
        for (UserClientResponse u : userClient.getUsers(
                ExportSupport.idsOf(rows, TripClosureExportRow::salesUserId))) {
            names.put(u.id(), u.fullName());
        }
        return names;
    }

    private Map<UUID, String> routeNames(List<TripClosureExportRow> rows) {
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, RouteClientResponse> routes =
                routeClient.getRoutes(ExportSupport.idsOf(rows, TripClosureExportRow::routeId));
        routes.forEach((id, r) -> names.put(id, r.name()));
        return names;
    }

    private static final List<ReportColumn> COLUMNS = List.of(
            ReportColumn.text("No. Dokumen", 18),
            ReportColumn.dateTime("Ditutup"),
            ReportColumn.text("Sales", 24),
            ReportColumn.text("Rute", 24),
            ReportColumn.date("Rencana Mulai"),
            ReportColumn.rupiah("Total Penjualan"),
            ReportColumn.rupiah("Tunai Terkumpul"),
            ReportColumn.rupiah("Transfer"),
            ReportColumn.rupiah("Piutang Tertinggal"),
            ReportColumn.rupiah("Biaya Trip"),
            ReportColumn.rupiah("Setoran Seharusnya"),
            ReportColumn.rupiah("Setoran Diterima"),
            ReportColumn.rupiah("Selisih"));
}
