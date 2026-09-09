package com.anekasnack.reporting.service.export.builder;

import com.anekasnack.auth.client.UserClient;
import com.anekasnack.auth.client.UserClientResponse;
import com.anekasnack.master.client.OutletClient;
import com.anekasnack.master.client.OutletClientResponse;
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
import com.anekasnack.sales.client.SalesExportClient;
import com.anekasnack.sales.client.UserDocumentExportRow;
import com.anekasnack.stock.client.MovementExportRow;
import com.anekasnack.stock.client.StockExportClient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Laporan Aktivitas Operasional — jejak seorang pengguna, dokumen DAN pergerakan stok
 * (UC-O-26 §19, FR-EXPORT-01c).
 *
 * <p><b>Satu garis waktu, bukan dua daftar.</b> Yang dijawab laporan ini adalah "apa saja yang
 * dikerjakan orang ini, berurutan"; dua sheet terpisah menuntut pembacanya menggabungkan
 * sendiri dua garis waktu — pekerjaan yang justru diserahkan kepada berkas ini. Kolom "Jenis"
 * yang membedakan keduanya karena itu wajib, dan kolom "Nilai" TIDAK boleh dijumlahkan buta:
 * ia berarti rupiah pada baris dokumen dan qty pada baris mutasi.</p>
 *
 * <p><b>Atribusinya PEMBUAT dokumen, bukan sales pemilik trip.</b> Pembedaan itu yang membuat
 * laporan ini berbeda dari Performa Sales: yang dicari di sini siapa yang MENGETIK, sebab
 * laporan aktivitas dipakai menelusuri jejak orang, sedangkan penilaian penjualan
 * diatribusikan lewat trip. Menyamakan keduanya membuat dokumen yang dibuat owner dari kantor
 * tercatat atas nama sales yang sedang di jalan.</p>
 *
 * <p><b>Tanpa {@code salesUserId} laporannya KOSONG</b>, bukan berisi seluruh pengguna — dan
 * itu bentuk yang benar: laporan jejak selalu tentang seseorang, dan parameter yang tertinggal
 * kosong akan menerbitkan berkas ribuan baris atas nama orang yang salah.</p>
 */
@Component
@RequiredArgsConstructor
public class OperationalActivityReportBuilder implements ReportBuilder {

    private final SalesExportClient salesExportClient;
    private final StockExportClient stockExportClient;
    private final OutletClient outletClient;
    private final ProductClient productClient;
    private final UserClient userClient;

    @Override
    public ReportType type() {
        return ReportType.OPERATIONAL_ACTIVITY;
    }

    @Override
    public ReportContent build(LocalDate dateFrom, LocalDate dateTo, ReportExportFilters f) {
        Instant from = ExportSupport.startOf(dateFrom);
        Instant to = ExportSupport.endOf(dateTo);
        UUID userId = f.salesUserId();

        List<UserDocumentExportRow> documents = ExportSupport.requireWithinLimit(
                salesExportClient.documentsByUser(from, to, userId,
                        ReportExportLimits.MAX_EXPORT_ROWS));
        List<MovementExportRow> movements = ExportSupport.requireWithinLimit(
                stockExportClient.movementsByUser(from, to, userId,
                        ReportExportLimits.MAX_EXPORT_ROWS));

        Map<UUID, String> outletNames = outletNames(documents);
        Map<UUID, String> productNames = productNames(movements);
        Map<UUID, String> locationNames = locationNames(movements);

        List<Entry> entries = new ArrayList<>(documents.size() + movements.size());
        for (UserDocumentExportRow d : documents) {
            entries.add(new Entry(
                    ExportSupport.inDocZone(d.occurredAt(), d.createdTz()),
                    ExportSupport.row(
                            ExportSupport.inDocZone(d.occurredAt(), d.createdTz()),
                            documentTypeLabel(d.documentType()),
                            d.docNo(),
                            ReportLabels.nameOr(outletNames, d.outletId(), "Walk-in"),
                            d.amount(),
                            nullSafe(d.status()))));
        }
        for (MovementExportRow m : movements) {
            entries.add(new Entry(
                    ExportSupport.inDocZone(m.createdAt(), m.createdTz()),
                    ExportSupport.row(
                            ExportSupport.inDocZone(m.createdAt(), m.createdTz()),
                            "Mutasi stok",
                            // Mutasi tak punya nomor dokumen sendiri; yang menjelaskannya
                            // adalah produk + arah perpindahannya.
                            ReportLabels.nameOr(productNames, m.productId(), "—"),
                            locationPair(m, locationNames),
                            (long) m.qty(),
                            movementTypeLabel(m.movementType()))));
        }
        entries.sort((a, b) -> compare(a.at(), b.at()));

        List<List<Object>> data = new ArrayList<>(entries.size());
        for (Entry e : entries) {
            data.add(e.row());
        }

        return new ReportContent(ReportLabels.titleOf(ReportType.OPERATIONAL_ACTIVITY),
                new ReportSheet("Data", COLUMNS, data),
                summarySheet(dateFrom, dateTo, userId, documents, movements));
    }

    private ReportSheet summarySheet(LocalDate dateFrom, LocalDate dateTo, UUID userId,
                                     List<UserDocumentExportRow> documents,
                                     List<MovementExportRow> movements) {
        List<List<Object>> rows = new ArrayList<>();
        rows.add(ExportSupport.row("Jumlah dokumen penjualan", (long) documents.size()));
        rows.add(ExportSupport.row("Jumlah mutasi stok", (long) movements.size()));
        rows.add(ExportSupport.row("Catatan",
                "Kolom Nilai berarti rupiah pada baris dokumen dan jumlah unit pada baris "
                        + "mutasi stok — kedua kolom itu tidak boleh dijumlahkan bersama."));
        rows.add(ExportSupport.row("", ""));
        rows.add(ReportContent.parameterRow("Periode", ReportLabels.range(dateFrom, dateTo)));
        rows.add(ReportContent.parameterRow("Pengguna", userName(userId)));
        rows.add(ExportSupport.row("Dasar atribusi",
                "Pembuat dokumen dan pencatat mutasi, bukan sales pemilik trip."));
        return new ReportSheet("Ringkasan", ExportSupport.SUMMARY_COLUMNS, rows);
    }

    private String userName(UUID userId) {
        if (userId == null) {
            return null;
        }
        List<UserClientResponse> users = userClient.getUsers(Set.of(userId));
        return users.isEmpty() ? "—" : users.get(0).fullName();
    }

    private Map<UUID, String> outletNames(List<UserDocumentExportRow> documents) {
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, OutletClientResponse> outlets = outletClient.getOutlets(
                ExportSupport.idsOf(documents, UserDocumentExportRow::outletId));
        outlets.forEach((id, o) -> names.put(id, o.name()));
        return names;
    }

    private Map<UUID, String> productNames(List<MovementExportRow> movements) {
        Map<UUID, String> names = new HashMap<>();
        Map<UUID, ProductClientResponse> products = productClient.getProducts(
                ExportSupport.idsOf(movements, MovementExportRow::productId));
        products.forEach((id, p) -> names.put(id, p.sku() + " · " + p.name()));
        return names;
    }

    private Map<UUID, String> locationNames(List<MovementExportRow> movements) {
        Set<UUID> ids = new LinkedHashSet<>(
                ExportSupport.idsOf(movements, MovementExportRow::fromLocationId));
        ids.addAll(ExportSupport.idsOf(movements, MovementExportRow::toLocationId));
        return stockExportClient.locationNames(ids);
    }

    /**
     * Arah perpindahan sebagai satu kalimat, mis. {@code "Gudang Pusat → Van Budi"}.
     *
     * <p>Diratakan jadi satu kolom DI SINI, berbeda dari Laporan Stok yang memisahkan asal dan
     * tujuan: sheet ini menggabungkan dua jenis kejadian yang kolomnya berbeda-beda, dan
     * memberi mutasi dua kolom sendiri berarti separuh berkas berisi sel kosong. Arahnya tetap
     * terbaca karena panahnya ikut.</p>
     */
    private static String locationPair(MovementExportRow m, Map<UUID, String> names) {
        String from = m.fromLocationId() == null ? null
                : ReportLabels.nameOr(names, m.fromLocationId(), "—");
        String to = m.toLocationId() == null ? null
                : ReportLabels.nameOr(names, m.toLocationId(), "—");
        if (from != null && to != null) {
            return from + " → " + to;
        }
        return from != null ? "dari " + from : (to != null ? "ke " + to : "");
    }

    private static int compare(LocalDateTime a, LocalDateTime b) {
        if (a == null || b == null) {
            return a == null ? (b == null ? 0 : -1) : 1;
        }
        return a.compareTo(b);
    }

    private static String documentTypeLabel(String type) {
        if (type == null) {
            return "";
        }
        return switch (type) {
            case "INVOICE" -> "Invoice";
            case "RECEIPT" -> "Kuitansi";
            case "FOC" -> "Barang gratis";
            default -> type;
        };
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

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }

    /** Baris beserta waktunya, supaya penggabungan dua sumber bisa diurutkan sekali jalan. */
    private record Entry(LocalDateTime at, List<Object> row) {
    }

    private static final List<ReportColumn> COLUMNS = List.of(
            ReportColumn.dateTime("Waktu"),
            ReportColumn.text("Jenis", 16),
            ReportColumn.text("Dokumen / Produk", 32),
            ReportColumn.text("Outlet / Perpindahan", 34),
            ReportColumn.rupiah("Nilai / Qty"),
            ReportColumn.text("Keterangan", 20));
}
