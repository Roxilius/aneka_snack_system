package com.anekasnack.reporting.service.export;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.UUID;

/**
 * Label berbahasa Indonesia yang dipakai berkas laporan (UC-O-26 §19).
 *
 * <p>Satu tempat, dipakai ketujuh builder dan kedua writer. Alasannya bukan kerapian: tanggal
 * "1 Agu 2026" yang ditulis ulang di tujuh berkas akan menjadi tujuh bentuk berbeda pada
 * berkas yang diserahkan ke orang yang sama.</p>
 *
 * <p><b>Zona kerja sistem ini WIB</b>, dan konversinya di sini eksplisit — bukan mengandalkan
 * zona JVM. Container berjalan UTC, jadi tanggal yang dirender tanpa zona akan mundur sehari
 * untuk setiap dokumen yang dibuat sebelum pukul tujuh pagi.</p>
 */
public final class ReportLabels {

    /** Zona tampilan laporan back-office (conventions.md §uang & waktu). */
    public static final ZoneId REPORT_ZONE = ZoneId.of("Asia/Jakarta");

    private static final String[] MONTHS = {
            "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
            "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    };

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

    /**
     * Nama berbahasa Indonesia tiap jenis laporan — dipajang di kepala berkas DAN dipakai
     * menyusun nama berkasnya.
     *
     * <p>Di sini, bukan di enum {@code ReportType}: enum itu mirror CHECK constraint database
     * dan tidak semestinya memikul teks yang dibaca manusia. Layar punya salinannya sendiri
     * (`form.ts`); keduanya memang dua sisi yang berbeda, dan yang wajib sama hanyalah
     * kuncinya.</p>
     */
    private static final Map<String, String> TITLES = Map.of(
            "SALES", "Laporan Penjualan",
            "RECEIVABLE_AGING", "Laporan Umur Piutang",
            "STOCK", "Laporan Stok",
            "OPERATIONAL_ACTIVITY", "Laporan Aktivitas Operasional",
            "FOC", "Laporan Barang Gratis (FOC)",
            "SALES_PERFORMANCE", "Laporan Performa Sales",
            "TRIP_CLOSURE", "Laporan Penutupan Trip");

    private ReportLabels() {
    }

    public static String titleOf(Enum<?> reportType) {
        return TITLES.getOrDefault(reportType.name(), "Laporan");
    }

    /** {@code "1 Agu 2026"} */
    public static String date(LocalDate d) {
        return d == null ? "" : d.getDayOfMonth() + " " + MONTHS[d.getMonthValue() - 1] + " " + d.getYear();
    }

    /** {@code "1 Agu 2026 – 31 Agu 2026"} — untuk laporan berlingkup PERIODE. */
    public static String range(LocalDate from, LocalDate to) {
        return date(from) + " – " + date(to);
    }

    /**
     * {@code "Posisi per 5 Sep 2026"} — untuk laporan berlingkup SALDO.
     *
     * <p>Kalimatnya sengaja berbeda bentuk dari {@link #range}: kolom saldo yang berdiri di
     * bawah judul rentang akan dibaca sebagai saldo AKHIR periode, dan itu keliru untuk
     * setiap periode selain yang berakhir hari ini.</p>
     */
    public static String asOf(LocalDate d) {
        return "Posisi per " + date(d);
    }

    /** {@code "5 Sep 2026 14:03 WIB"} */
    public static String dateTime(LocalDateTime dt) {
        return dt == null ? "" : date(dt.toLocalDate()) + " " + TIME.format(dt) + " WIB";
    }

    /**
     * Nama yang dipajang untuk sebuah id yang gagal dilabeli.
     *
     * <p>{@code "—"} untuk entitas yang sudah dihapus, dan itu BUKAN kekosongan yang sama
     * dengan sel kosong: baris ini punya outlet, hanya namanya yang tak bisa lagi diambil.
     * Menuliskannya kosong membuat baris itu terbaca sebagai walk-in.</p>
     */
    public static String nameOr(Map<UUID, String> names, UUID id, String whenNull) {
        if (id == null) {
            return whenNull;
        }
        String name = names.get(id);
        return name == null ? "—" : name;
    }
}
