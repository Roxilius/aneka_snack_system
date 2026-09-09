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
import com.anekasnack.sales.client.AgingExportRow;
import com.anekasnack.sales.client.AgingExportTotals;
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
 * Laporan Umur Piutang (UC-O-26 §19, FR-EXPORT-01d; ember FR-AR-04).
 *
 * <p><b>Laporannya berlingkup POSISI, bukan periode — dan berkasnya MENGATAKANNYA.</b> Kepala
 * berkas berbunyi "Posisi per …", bukan rentang tanggal, sebab saldo yang berdiri di bawah
 * judul rentang akan dibaca sebagai saldo AKHIR periode. Posisinya boleh tanggal LAMPAU:
 * sisanya direkonstruksi dari {@code receipt_invoice_allocations} — kuitansi yang sudah
 * diterima pada tanggal itu dan belum dibatalkan pada tanggal itu — bukan dibaca dari
 * {@code invoices.paid_amount}, yang selalu berisi keadaan hari ini. Lihat
 * {@code ReceivableRepository.searchAgingAsOf}.</p>
 *
 * <p><b>Pembatalan pun berlingkup waktu.</b> Tagihan yang dibatalkan SESUDAH tanggal
 * potretnya tetap dihitung sebagai piutang pada tanggal itu — saat itu ia memang terutang.
 * Yang dibuang hanya yang sudah batal pada tanggal itu. Sheet Ringkasan menyatakan dasar
 * hitungannya: laporan keuangan yang tidak menyebut dari mana angkanya datang akan dibaca
 * dengan asumsi pembacanya sendiri.</p>
 *
 * <p><b>Daftar PEKERJAAN, bukan daftar entitas.</b> Outlet yang lunas tidak muncul sama
 * sekali. Karena itu berkas yang barisnya nol BUKAN berkas yang gagal, melainkan kabar baik —
 * dan keterangan kosong yang ditulis writer sudah cukup mengatakannya.</p>
 *
 * <p>Σ keempat ember SELALU sama dengan sisa tagihan, dan tak satu pun angka di sini dihitung
 * ulang klien.</p>
 */
@Component
@RequiredArgsConstructor
public class ReceivableAgingReportBuilder implements ReportBuilder {

    private final SalesExportClient salesExportClient;
    private final OutletClient outletClient;

    @Override
    public ReportType type() {
        return ReportType.RECEIVABLE_AGING;
    }

    /** Laporan SALDO: kalimat "Posisi per", bukan rentang. Lihat Javadoc kelas. */
    @Override
    public String periodLabel(LocalDate dateFrom, LocalDate dateTo) {
        return ReportLabels.asOf(dateTo);
    }

    @Override
    public ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters f) {
        List<AgingExportRow> rows = ExportSupport.requireWithinLimit(
                salesExportClient.receivableAging(dateTo, f.outletId(),
                        ReportExportLimits.MAX_EXPORT_ROWS));

        Map<UUID, String> outletNames = outletNames(rows);

        List<List<Object>> data = new ArrayList<>(rows.size());
        for (AgingExportRow r : rows) {
            data.add(ExportSupport.row(
                    // Daftar aging membuang baris tanpa outlet di query-nya, jadi label
                    // "Walk-in" tak akan pernah terpakai di sini — "—" untuk outlet terhapus.
                    ReportLabels.nameOr(outletNames, r.outletId(), "—"),
                    statusLabel(r.status()),
                    (long) r.outstandingInvoiceCount(),
                    r.outstandingAmount(),
                    r.days0To30(),
                    r.days31To60(),
                    r.days61To90(),
                    r.over90(),
                    r.oldestDueDate(),
                    // null (bukan 0) bila BELUM jatuh tempo: nol berarti jatuh tempo TEPAT
                    // hari ini, dan kedua keadaan itu harus bisa dibedakan pembacanya.
                    r.daysOverdue() == null ? null : (long) r.daysOverdue()));
        }

        AgingExportTotals totals = salesExportClient.agingTotals(dateTo, f.outletId());

        return new ReportContent(ReportLabels.titleOf(ReportType.RECEIVABLE_AGING),
                new ReportSheet("Data", COLUMNS, data),
                summarySheet(dateTo, f, totals, outletNames));
    }

    private ReportSheet summarySheet(LocalDate asOf, ReportExportFilters f,
                                     AgingExportTotals t, Map<UUID, String> outletNames) {
        List<List<Object>> rows = new ArrayList<>();
        rows.add(ExportSupport.row("Outlet berpiutang", (long) t.outletCount()));
        rows.add(ExportSupport.row("Total piutang beredar", t.totalOutstanding()));
        rows.add(ExportSupport.row("", ""));
        rows.add(ExportSupport.row("Umur 0–30 hari", t.days0To30()));
        rows.add(ExportSupport.row("Umur 31–60 hari", t.days31To60()));
        rows.add(ExportSupport.row("Umur 61–90 hari", t.days61To90()));
        rows.add(ExportSupport.row("Umur di atas 90 hari", t.over90()));
        rows.add(ExportSupport.row("Catatan",
                "Umur dihitung sejak tanggal terbit invoice, bukan sejak jatuh tempo. "
                        + "Jumlah keempat ember selalu sama dengan total piutang beredar."));
        // Batas yang WAJIB tertulis di berkasnya sendiri: laporan keuangan yang batasnya
        // hanya diketahui pembuatnya akan dibaca seolah tidak punya batas.
        rows.add(ExportSupport.row("Dasar hitungan",
                "Sisa tagihan dihitung dari pembayaran yang tercatat sampai tanggal di atas. "
                        + "Tagihan maupun pembayaran yang dibatalkan SESUDAH tanggal itu tetap "
                        + "dihitung sebagaimana keadaannya saat itu."));
        rows.add(ExportSupport.row("", ""));
        // "Posisi per", bukan "Periode": laporan ini memang tidak punya rentang.
        rows.add(ReportContent.parameterRow("Posisi per", ReportLabels.date(asOf)));
        rows.add(ReportContent.parameterRow("Outlet",
                f.outletId() == null ? null : ReportLabels.nameOr(outletNames, f.outletId(), null)));
        return new ReportSheet("Ringkasan", ExportSupport.SUMMARY_COLUMNS, rows);
    }

    private Map<UUID, String> outletNames(List<AgingExportRow> rows) {
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, OutletClientResponse> outlets =
                outletClient.getOutlets(ExportSupport.idsOf(rows, AgingExportRow::outletId));
        outlets.forEach((id, o) -> names.put(id, o.name()));
        return names;
    }

    private static String statusLabel(String status) {
        if (status == null) {
            return "";
        }
        return switch (status) {
            case "PENDING" -> "Belum jatuh tempo";
            case "PARTIAL" -> "Dibayar sebagian";
            case "OVERDUE" -> "Menunggak";
            default -> status;
        };
    }

    private static final List<ReportColumn> COLUMNS = List.of(
            ReportColumn.text("Outlet", 30),
            ReportColumn.text("Status", 20),
            ReportColumn.integer("Jml Invoice"),
            ReportColumn.rupiah("Piutang Beredar"),
            ReportColumn.rupiah("0–30 Hari"),
            ReportColumn.rupiah("31–60 Hari"),
            ReportColumn.rupiah("61–90 Hari"),
            ReportColumn.rupiah("> 90 Hari"),
            ReportColumn.date("Tempo Terlama"),
            ReportColumn.integer("Hari Menunggak"));
}
