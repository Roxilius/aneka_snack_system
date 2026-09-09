package com.anekasnack.reporting.service.export.builder;

import com.anekasnack.master.client.ProductClient;
import com.anekasnack.master.client.ProductClientResponse;
import com.anekasnack.reporting.entity.ReportType;
import com.anekasnack.reporting.model.ReportExportFilters;
import com.anekasnack.reporting.service.export.ReportBuilder;
import com.anekasnack.reporting.service.export.ReportColumn;
import com.anekasnack.reporting.service.export.ReportContent;
import com.anekasnack.reporting.service.export.ReportExportLimits;
import com.anekasnack.reporting.service.export.ReportLabels;
import com.anekasnack.reporting.service.export.ReportSheet;
import com.anekasnack.stock.client.BalanceExportRow;
import com.anekasnack.stock.client.MovementExportRow;
import com.anekasnack.stock.client.StockExportClient;
import com.anekasnack.stock.client.StockExportTotals;
import com.anekasnack.stock.client.StockMovementType;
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
 * Laporan Stok — ledger mutasi pada periode, plus saldo saat ini (UC-O-26 §19,
 * FR-EXPORT-01a).
 *
 * <p><b>Sheet Data adalah LEDGER, sheet Ringkasan memuat SALDO — dan keduanya berlingkup
 * waktu yang berbeda.</b> Mutasi berlingkup periode; saldo adalah potret SAAT INI, sebab
 * {@code stock_balances} ditimpa setiap mutasi sehingga saldo pada tanggal lampau tak punya
 * sumber. Sheet Ringkasan MENGATAKAN itu di barisnya sendiri — kolom saldo yang berdiri di
 * bawah judul periode akan dibaca sebagai saldo akhir periode, dan itu keliru untuk setiap
 * periode selain yang berakhir hari ini.</p>
 *
 * <p><b>{@code TRANSFER} IKUT</b>, berbeda dari kartu "Mutasi Hari Ini" di dashboard gudang
 * yang membuangnya. Di sana yang dihitung barang masuk dan keluar perusahaan; di sini yang
 * diminta ledger utuh, dan ledger yang kehilangan perpindahan antar lokasi tidak bisa
 * menjelaskan saldo lokasi mana pun.</p>
 *
 * <p><b>Keempat jenis mutasi dijumlahkan TERPISAH di ringkasan, tidak jadi satu angka
 * bersih.</b> Masuk 100 dan keluar 100 menghasilkan nol, dan satu angka "0" pada periode yang
 * justru paling sibuk menyembunyikan tepat apa yang dicari pembacanya.</p>
 */
@Component
@RequiredArgsConstructor
public class StockReportBuilder implements ReportBuilder {

    private final StockExportClient stockExportClient;
    private final ProductClient productClient;

    @Override
    public ReportType type() {
        return ReportType.STOCK;
    }

    @Override
    public ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters f) {
        Instant from = ExportSupport.startOf(dateFrom);
        Instant to = ExportSupport.endOf(dateTo);
        StockMovementType movementType = parseMovementType(f.movementType());

        List<MovementExportRow> movements = ExportSupport.requireWithinLimit(
                stockExportClient.movements(from, to, f.productId(), f.locationId(),
                        movementType, ReportExportLimits.MAX_EXPORT_ROWS));
        List<BalanceExportRow> balances = ExportSupport.requireWithinLimit(
                stockExportClient.balances(f.locationId(), f.productId(),
                        ReportExportLimits.MAX_EXPORT_ROWS));

        Map<UUID, String> productNames = productNames(movements, balances);
        Map<UUID, String> locationNames = locationNames(movements, balances);

        List<List<Object>> data = new ArrayList<>(movements.size());
        for (MovementExportRow m : movements) {
            data.add(ExportSupport.row(
                    ExportSupport.inDocZone(m.createdAt(), m.createdTz()),
                    ReportLabels.nameOr(productNames, m.productId(), "—"),
                    conditionLabel(m.condition()),
                    movementTypeLabel(m.movementType()),
                    (long) m.qty(),
                    // Asal DAN tujuan, keduanya boleh kosong — bentuk itulah yang membedakan
                    // jenis mutasi tanpa membaca kolom Jenis: IN hanya punya tujuan, OUT
                    // hanya punya asal. Meratakannya jadi satu kolom membuat sepasang
                    // TRANSFER terbaca seperti dua mutasi biasa.
                    m.fromLocationId() == null ? null
                            : ReportLabels.nameOr(locationNames, m.fromLocationId(), "—"),
                    m.toLocationId() == null ? null
                            : ReportLabels.nameOr(locationNames, m.toLocationId(), "—"),
                    refLabel(m.refType()),
                    nullSafe(m.notes())));
        }

        StockExportTotals totals =
                stockExportClient.stockTotals(from, to, f.productId(), f.locationId());

        return new ReportContent(ReportLabels.titleOf(ReportType.STOCK),
                new ReportSheet("Data", COLUMNS, data),
                summarySheet(dateFrom, dateTo, f, totals, balances, productNames, locationNames));
    }

    private ReportSheet summarySheet(LocalDate dateFrom, LocalDate dateTo,
                                     ReportExportFilters f, StockExportTotals t,
                                     List<BalanceExportRow> balances,
                                     Map<UUID, String> productNames,
                                     Map<UUID, String> locationNames) {
        List<List<Object>> rows = new ArrayList<>();
        rows.add(ExportSupport.row("Jumlah mutasi", t.movementCount()));
        // Keempatnya TERPISAH — lihat Javadoc kelas.
        rows.add(ExportSupport.row("Qty masuk (IN)", t.qtyIn()));
        rows.add(ExportSupport.row("Qty keluar (OUT)", t.qtyOut()));
        rows.add(ExportSupport.row("Qty penyesuaian (ADJUSTMENT)", t.qtyAdjustment()));
        rows.add(ExportSupport.row("Qty pindah lokasi (TRANSFER)", t.qtyTransfer()));
        rows.add(ExportSupport.row("Catatan",
                "Keempat jenis dijumlahkan terpisah dan sengaja tidak disaling-hapuskan: "
                        + "masuk 100 dan keluar 100 akan tampak sebagai nol pada periode "
                        + "yang justru paling sibuk."));

        rows.add(ExportSupport.row("", ""));
        rows.add(ExportSupport.row("SALDO STOK — POSISI " + ReportLabels.date(LocalDate.now(
                ReportLabels.REPORT_ZONE)).toUpperCase(), ""));
        rows.add(ExportSupport.row("Catatan",
                "Saldo di bawah ini adalah potret SAAT INI, bukan saldo akhir periode. "
                        + "Sistem tidak menyimpan riwayat saldo per tanggal."));
        for (BalanceExportRow b : balances) {
            rows.add(ExportSupport.row(
                    ReportLabels.nameOr(locationNames, b.locationId(), "—") + " · "
                            + ReportLabels.nameOr(productNames, b.productId(), "—") + " · "
                            + conditionLabel(b.condition()),
                    (long) b.qty()));
        }

        rows.add(ExportSupport.row("", ""));
        rows.add(ReportContent.parameterRow("Periode mutasi",
                ReportLabels.range(dateFrom, dateTo)));
        rows.add(ReportContent.parameterRow("Produk",
                f.productId() == null ? null : ReportLabels.nameOr(productNames, f.productId(), null)));
        rows.add(ReportContent.parameterRow("Lokasi",
                f.locationId() == null ? null : ReportLabels.nameOr(locationNames, f.locationId(), null)));
        rows.add(ReportContent.parameterRow("Jenis mutasi", f.movementType()));
        return new ReportSheet("Ringkasan", ExportSupport.SUMMARY_COLUMNS, rows);
    }

    private Map<UUID, String> productNames(List<MovementExportRow> movements,
                                           List<BalanceExportRow> balances) {
        Set<UUID> ids = new LinkedHashSet<>(
                ExportSupport.idsOf(movements, MovementExportRow::productId));
        ids.addAll(ExportSupport.idsOf(balances, BalanceExportRow::productId));
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, ProductClientResponse> products = productClient.getProducts(ids);
        // SKU ikut di label: dua produk bisa bernama mirip, dan yang dipakai gudang saat
        // mencocokkan berkas dengan rak adalah SKU-nya.
        products.forEach((id, p) -> names.put(id, p.sku() + " · " + p.name()));
        return names;
    }

    private Map<UUID, String> locationNames(List<MovementExportRow> movements,
                                            List<BalanceExportRow> balances) {
        Set<UUID> ids = new LinkedHashSet<>(
                ExportSupport.idsOf(movements, MovementExportRow::fromLocationId));
        ids.addAll(ExportSupport.idsOf(movements, MovementExportRow::toLocationId));
        ids.addAll(ExportSupport.idsOf(balances, BalanceExportRow::locationId));
        return stockExportClient.locationNames(ids);
    }

    private static StockMovementType parseMovementType(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return StockMovementType.valueOf(value);
        } catch (IllegalArgumentException e) {
            // Nilai tak dikenal DIABAIKAN, tidak menggagalkan job: saringan datang dari URL
            // yang bisa disunting siapa saja, dan owner menunggu berkas yang tak akan datang
            // untuk salah ketik yang tak dilihatnya.
            return null;
        }
    }

    private static String movementTypeLabel(String type) {
        if (type == null) {
            return "";
        }
        return switch (type) {
            case "IN" -> "Masuk";
            case "OUT" -> "Keluar";
            case "ADJUSTMENT" -> "Penyesuaian";
            case "TRANSFER" -> "Pindah lokasi";
            default -> type;
        };
    }

    private static String conditionLabel(String condition) {
        if (condition == null) {
            return "";
        }
        return switch (condition) {
            case "GOOD" -> "Baik";
            case "OBBF" -> "Dekat kedaluwarsa";
            case "SPOILED" -> "Rusak";
            default -> condition;
        };
    }

    /** {@code refType} diteruskan apa adanya: sebelas nilainya nama dokumen, bukan istilah. */
    private static String refLabel(String refType) {
        return refType == null ? "" : refType;
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private static final List<ReportColumn> COLUMNS = List.of(
            ReportColumn.dateTime("Waktu"),
            ReportColumn.text("Produk", 32),
            ReportColumn.text("Kondisi", 18),
            ReportColumn.text("Jenis", 14),
            ReportColumn.integer("Qty"),
            ReportColumn.text("Dari Lokasi", 24),
            ReportColumn.text("Ke Lokasi", 24),
            ReportColumn.text("Sumber", 18),
            ReportColumn.text("Catatan", 26));
}
