package com.anekasnack.reporting.service.impl;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Terjemahan {@code ?period=today|month|year} menjadi rentang waktu konkret
 * (API_CONTRACT §14.1).
 *
 * <p><b>Seluruh batas dihitung di WIB, bukan UTC.</b> Kolom waktu di database menyimpan
 * UTC (DB_SCHEMA §1) dan frontend menampilkannya sebagai WIB
 * ({@code @anekasnack/format}). Kalau batas "hari ini" diambil di UTC, penjualan pukul
 * 00:00–07:00 WIB jatuh ke kemarin — owner membaca total yang tidak cocok dengan tanggal
 * invoice pada layar yang sama. Ini satu-satunya tempat zona itu disebut DI MODUL INI —
 * {@link PerformancePeriodRange} meminjam {@link #ZONE} alih-alih mendeklarasikan
 * kembarannya.</p>
 *
 * <p><b>Satu kembaran memang ada, dan terpaksa:</b>
 * {@code TripPerformanceQueryServiceImpl.JADWAL_ZONE} di modul {@code snack-trip}.
 * {@code trips.planned_start_date} bertipe DATE — tanggal tanpa jam — sehingga batasnya
 * hanya bisa ditentukan di suatu zona, sementara {@code ArchitectureTest} melarang modul
 * trip mengimpor kelas ini dan {@code snack-common} dilarang mengenal domain. Bila kelak
 * zona bisnis berubah, KEDUANYA harus ikut; tempat yang benar untuk menyatukannya adalah
 * konstanta di {@code snack-platform-client}, bukan salah satu dari keduanya.</p>
 *
 * <p><b>Rentang selalu setengah terbuka {@code [from, to)}</b> supaya dua periode
 * berurutan tidak pernah menghitung transaksi perbatasan dua kali.</p>
 *
 * <p><b>Pembanding = jendela SAMA PANJANG, bukan periode sebelumnya secara utuh.</b>
 * Tanggal 11 Agustus dibandingkan dengan 1–11 Juli, bukan dengan Juli penuh: kalau utuh,
 * chip delta akan berbunyi TURUN setiap awal bulan tanpa ada yang benar-benar turun.
 * Ujung atasnya dipotong di awal periode berjalan — tanpa itu, jendela 31 hari bulan
 * Maret akan menjulur dari Februari masuk ke Maret dan menghitung sebagian periode
 * berjalan sebagai pembandingnya sendiri.</p>
 *
 * <p>Aritmetika {@link Duration} aman di sini karena Indonesia tidak mengenal DST — satu
 * hari selalu 24 jam. Kalau kelak sistem ini melayani zona ber-DST, panjang jendela harus
 * dihitung dalam satuan kalender, bukan durasi.</p>
 */
public record DashboardPeriodRange(
        Period period,
        Instant from,
        Instant to,
        Instant previousFrom,
        Instant previousTo,
        Instant trendFrom,
        Instant trendTo
) {

    /** Zona bisnis: seluruh laporan dibaca orang yang bekerja di WIB. */
    public static final ZoneId ZONE = ZoneId.of("Asia/Jakarta");

    /** Panjang jendela tren untuk periode {@code today}, termasuk hari ini. */
    private static final int TODAY_TREND_DAYS = 7;

    public enum Period {
        TODAY, MONTH, YEAR;

        /**
         * Nilai tak dikenal jatuh ke {@link #MONTH} alih-alih 400.
         *
         * <p>Sama seperti {@code ForecastController} terhadap {@code ?period=} di luar
         * 30/60/90, dan sama seperti {@code parseDashboardPeriod} di frontend: ini layar
         * ringkasan, dan gagal total karena satu kata di URL lebih merugikan daripada
         * memakai jendela baku. Baku-nya harus MONTH, persis pilihan frontend — kalau
         * berbeda, tab yang tersorot di layar tidak akan cocok dengan angka yang tampil.</p>
         */
        static Period parse(String raw) {
            if (raw == null) {
                return MONTH;
            }
            return switch (raw.trim().toLowerCase(Locale.ROOT)) {
                case "today" -> TODAY;
                case "year" -> YEAR;
                default -> MONTH;
            };
        }
    }

    public static DashboardPeriodRange of(String rawPeriod, Clock clock) {
        Period period = Period.parse(rawPeriod);
        ZonedDateTime now = ZonedDateTime.ofInstant(clock.instant(), ZONE);
        LocalDate today = now.toLocalDate();

        LocalDate startDate = switch (period) {
            case TODAY -> today;
            case MONTH -> today.withDayOfMonth(1);
            case YEAR -> today.withDayOfYear(1);
        };
        Instant from = startOfDay(startDate);
        Instant to = now.toInstant();

        LocalDate previousStartDate = switch (period) {
            case TODAY -> startDate.minusDays(1);
            case MONTH -> startDate.minusMonths(1);
            case YEAR -> startDate.minusYears(1);
        };
        Instant previousFrom = startOfDay(previousStartDate);
        Instant previousTo = earlier(previousFrom.plus(Duration.between(from, to)), from);

        // Tren `today` melihat lebih jauh ke belakang daripada KPI-nya: satu batang
        // tunggal bukan tren, dan seminggu memberi konteks tanpa mengubah arti angkanya.
        Instant trendFrom = period == Period.TODAY
                ? startOfDay(today.minusDays(TODAY_TREND_DAYS - 1L))
                : from;

        return new DashboardPeriodRange(period, from, to, previousFrom, previousTo, trendFrom, to);
    }

    /**
     * Kunci batang grafik yang HARUS ada, terurut — termasuk yang nol transaksinya.
     *
     * <p>Query hanya membalas hari yang ada penjualannya, dan grafik yang melompati hari
     * sepi menggambarkan garis yang tidak pernah terjadi. Daftar ini yang membuat hari
     * kosong tetap muncul sebagai nol.</p>
     */
    public List<LocalDate> trendBuckets() {
        LocalDate first = LocalDate.ofInstant(trendFrom, ZONE);
        LocalDate last = LocalDate.ofInstant(trendTo, ZONE);
        List<LocalDate> buckets = new ArrayList<>();

        if (period == Period.YEAR) {
            // Bulan yang BELUM datang sengaja tidak dibuat: batang nol untuk November
            // pada bulan Agustus terbaca sebagai penjualan yang anjlok, bukan sebagai
            // bulan yang belum terjadi.
            for (LocalDate m = first.withDayOfMonth(1); !m.isAfter(last.withDayOfMonth(1));
                 m = m.plusMonths(1)) {
                buckets.add(m);
            }
            return buckets;
        }
        for (LocalDate d = first; !d.isAfter(last); d = d.plusDays(1)) {
            buckets.add(d);
        }
        return buckets;
    }

    /** Hari kalender → batang tempat ia dijumlahkan. */
    public LocalDate bucketOf(LocalDate day) {
        return period == Period.YEAR ? day.withDayOfMonth(1) : day;
    }

    private static Instant startOfDay(LocalDate date) {
        return date.atStartOfDay(ZONE).toInstant();
    }

    private static Instant earlier(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }
}
