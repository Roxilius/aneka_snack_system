package com.anekasnack.reporting.service.impl;

import com.anekasnack.reporting.service.impl.DashboardPeriodRange.Period;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Batas periode adalah tempat paling mungkin salah di seluruh dashboard: zonanya berbeda
 * dari zona penyimpanan, panjang bulan tidak seragam, dan pembandingnya bisa menjulur ke
 * periode berjalan. Semua itu diuji di sini, terpisah dari perakitan angkanya.
 */
class DashboardPeriodRangeTest {

    /** 11 Agu 2026 pukul 09.30 WIB = 02.30 UTC. */
    private static final Clock SIANG_WIB = fixed("2026-08-11T02:30:00Z");

    private static Clock fixed(String utcInstant) {
        return Clock.fixed(Instant.parse(utcInstant), ZoneOffset.UTC);
    }

    @Test
    @DisplayName("periode tak dikenal & null jatuh ke month, sama seperti frontend")
    void periodeTakDikenalJatuhKeMonth() {
        assertThat(DashboardPeriodRange.of("ngawur", SIANG_WIB).period()).isEqualTo(Period.MONTH);
        assertThat(DashboardPeriodRange.of(null, SIANG_WIB).period()).isEqualTo(Period.MONTH);
        assertThat(DashboardPeriodRange.of("  TODAY ", SIANG_WIB).period()).isEqualTo(Period.TODAY);
    }

    @Test
    @DisplayName("today dimulai tengah malam WIB — bukan tengah malam UTC")
    void todayMulaiTengahMalamWib() {
        DashboardPeriodRange range = DashboardPeriodRange.of("today", SIANG_WIB);

        // 11 Agu 00.00 WIB = 10 Agu 17.00 UTC. Kalau dihitung di UTC, batasnya akan jatuh
        // di 11 Agu 00.00 UTC dan penjualan pukul 00.00–07.00 WIB hari ini akan hilang.
        assertThat(range.from()).isEqualTo(Instant.parse("2026-08-10T17:00:00Z"));
        assertThat(range.to()).isEqualTo(Instant.parse("2026-08-11T02:30:00Z"));
    }

    @Test
    @DisplayName("transaksi 06.00 WIB masuk hari ini, bukan kemarin")
    void transaksiPagiMasukHariIni() {
        DashboardPeriodRange range = DashboardPeriodRange.of("today", SIANG_WIB);
        Instant jam6PagiWib = Instant.parse("2026-08-10T23:00:00Z"); // 11 Agu 06.00 WIB

        assertThat(jam6PagiWib).isAfterOrEqualTo(range.from()).isBefore(range.to());
    }

    @Test
    @DisplayName("pembanding today = kemarin, sepanjang jam yang sudah berlalu")
    void pembandingTodaySepanjangJamBerlalu() {
        DashboardPeriodRange range = DashboardPeriodRange.of("today", SIANG_WIB);

        assertThat(range.previousFrom()).isEqualTo(Instant.parse("2026-08-09T17:00:00Z"));
        // 9,5 jam sudah berlalu sejak tengah malam WIB → jendela kemarin juga 9,5 jam.
        assertThat(range.previousTo()).isEqualTo(Instant.parse("2026-08-10T02:30:00Z"));
    }

    @Test
    @DisplayName("pembanding month = jendela sama panjang di bulan lalu, bukan bulan penuh")
    void pembandingMonthSamaPanjang() {
        DashboardPeriodRange range = DashboardPeriodRange.of("month", SIANG_WIB);

        assertThat(range.from()).isEqualTo(Instant.parse("2026-07-31T17:00:00Z")); // 1 Agu WIB
        assertThat(range.previousFrom()).isEqualTo(Instant.parse("2026-06-30T17:00:00Z")); // 1 Jul
        // 10 hari 9,5 jam berlalu di Agustus → jendela Juli persis sepanjang itu juga,
        // BUKAN 31 hari penuh (yang akan membuat delta selalu berbunyi TURUN).
        assertThat(range.previousTo()).isEqualTo(Instant.parse("2026-07-11T02:30:00Z"));
    }

    @Test
    @DisplayName("pembanding tidak pernah menjulur masuk ke periode berjalan")
    void pembandingTidakMenjulurKePeriodeBerjalan() {
        // 31 Mar 23.00 WIB: 30 hari 23 jam sudah berlalu di Maret, sedangkan Februari
        // 2026 hanya 28 hari. Tanpa pemotongan, jendela pembanding akan berakhir di Maret
        // dan menghitung sebagian periode berjalan sebagai pembandingnya sendiri.
        DashboardPeriodRange range = DashboardPeriodRange.of("month", fixed("2026-03-31T16:00:00Z"));

        assertThat(range.previousFrom()).isEqualTo(Instant.parse("2026-01-31T17:00:00Z")); // 1 Feb
        assertThat(range.previousTo()).isEqualTo(range.from()); // dipotong di 1 Mar WIB
    }

    @Test
    @DisplayName("tren today = 7 hari terakhir termasuk hari ini")
    void trenTodayTujuhHari() {
        DashboardPeriodRange range = DashboardPeriodRange.of("today", SIANG_WIB);
        List<LocalDate> buckets = range.trendBuckets();

        assertThat(buckets).hasSize(7)
                .startsWith(LocalDate.of(2026, 8, 5))
                .endsWith(LocalDate.of(2026, 8, 11));
        // KPI-nya tetap tentang hari ini saja — hanya trennya yang melihat lebih jauh.
        assertThat(range.trendFrom()).isBefore(range.from());
    }

    @Test
    @DisplayName("tren month = tanggal 1 sampai hari ini")
    void trenMonthSampaiHariIni() {
        List<LocalDate> buckets = DashboardPeriodRange.of("month", SIANG_WIB).trendBuckets();

        assertThat(buckets).hasSize(11)
                .startsWith(LocalDate.of(2026, 8, 1))
                .endsWith(LocalDate.of(2026, 8, 11));
    }

    @Test
    @DisplayName("tren year = bulanan Januari sampai bulan berjalan, tanpa bulan yang belum datang")
    void trenYearBulananSampaiBulanBerjalan() {
        DashboardPeriodRange range = DashboardPeriodRange.of("year", SIANG_WIB);

        assertThat(range.trendBuckets()).containsExactly(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 2, 1), LocalDate.of(2026, 3, 1),
                LocalDate.of(2026, 4, 1), LocalDate.of(2026, 5, 1), LocalDate.of(2026, 6, 1),
                LocalDate.of(2026, 7, 1), LocalDate.of(2026, 8, 1));
    }

    @Test
    @DisplayName("year mengelompokkan hari ke batang bulanan; periode lain apa adanya")
    void bucketOfMengelompokkanPerBulanHanyaDiYear() {
        LocalDate tanggal17 = LocalDate.of(2026, 5, 17);

        assertThat(DashboardPeriodRange.of("year", SIANG_WIB).bucketOf(tanggal17))
                .isEqualTo(LocalDate.of(2026, 5, 1));
        assertThat(DashboardPeriodRange.of("month", SIANG_WIB).bucketOf(tanggal17))
                .isEqualTo(tanggal17);
    }

    @Test
    @DisplayName("year dimulai 1 Januari WIB dan pembandingnya tahun lalu")
    void yearMulaiSatuJanuariWib() {
        DashboardPeriodRange range = DashboardPeriodRange.of("year", SIANG_WIB);

        assertThat(range.from()).isEqualTo(Instant.parse("2025-12-31T17:00:00Z"));
        assertThat(range.previousFrom()).isEqualTo(Instant.parse("2024-12-31T17:00:00Z"));
        assertThat(range.previousTo()).isBeforeOrEqualTo(range.from());
    }
}
