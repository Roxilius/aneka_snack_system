package com.anekasnack.reporting.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.ErrorCode;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.Locale;

/**
 * Terjemahan {@code ?period=today|week|month} + rentang custom {@code dateFrom}/{@code dateTo}
 * menjadi rentang waktu konkret untuk layar Performance per Sales (API_CONTRACT §14.5).
 *
 * <p><b>Zona-nya dipinjam dari {@link DashboardPeriodRange#ZONE}, bukan dideklarasikan
 * ulang.</b> Javadoc di sana menyebut dirinya "SATU-SATUNYA tempat zona itu disebut", dan
 * kalimat itu hanya benar selama tidak ada konstanta kedua. Dua konstanta yang kebetulan
 * bernilai sama adalah dua tempat yang harus diubah bersamaan — dan yang terlewat tidak
 * akan gagal, ia cuma melaporkan hari yang bergeser tujuh jam.</p>
 *
 * <p><b>Rentang selalu setengah terbuka {@code [from, to)}</b> dengan batas dihitung di WIB,
 * alasan yang sama persis dengan {@code DashboardPeriodRange}: penjualan pukul 00:00–07:00
 * WIB akan jatuh ke kemarin bila batasnya diambil di UTC.</p>
 *
 * <p><b>Preset dan rentang custom tidak pernah dicampur.</b> {@code dateFrom} +
 * {@code dateTo} hanya berlaku bila KEDUANYA terisi; salah satu saja diabaikan dan
 * permintaannya kembali ke {@code period}. Menerima "dari 1 Agustus sampai entah kapan"
 * berarti satu URL yang artinya bergantung pada jam server saat dibuka.</p>
 *
 * @param periodFrom hari kalender WIB pertama yang termasuk — dikirim di {@code summary}
 *                   supaya layar memajang rentang yang BENAR-BENAR dipakai server, bukan
 *                   menerjemahkan ulang {@code ?period=} dengan jam browsernya sendiri.
 * @param periodTo   hari kalender WIB terakhir yang termasuk (inklusif), pasangan dari
 *                   {@code periodFrom}. Perhatikan ia BUKAN {@code to}: {@code to}
 *                   eksklusif, {@code periodTo} inklusif.
 */
public record PerformancePeriodRange(
        Instant from,
        Instant to,
        LocalDate periodFrom,
        LocalDate periodTo
) {

    public enum Period {
        TODAY, WEEK, MONTH;

        /**
         * Nilai tak dikenal jatuh ke {@link #MONTH} alih-alih 400 — pola
         * {@link DashboardPeriodRange.Period#parse}.
         *
         * <p>Alasannya sama: ini layar LAPORAN, dan menggagalkan seluruh halaman karena
         * satu kata di URL lebih merugikan daripada memakai jendela baku. Baku-nya MONTH
         * supaya tab yang tersorot di layar cocok dengan angka yang tampil — frontend
         * memakai baku yang sama.</p>
         *
         * <p>Perhatikan pilihannya BERBEDA dari dashboard ({@code today|month|year}):
         * penilaian sales dibaca mingguan, sedangkan setahun penuh bukan jendela penilaian
         * melainkan riwayat. Karena itu ia enum tersendiri, bukan menumpang yang di sana.</p>
         */
        static Period parse(String raw) {
            if (raw == null) {
                return MONTH;
            }
            return switch (raw.trim().toLowerCase(Locale.ROOT)) {
                case "today" -> TODAY;
                case "week" -> WEEK;
                default -> MONTH;
            };
        }
    }

    /**
     * @param dateFrom awal rentang custom (inklusif, 00:00 WIB) — boleh null
     * @param dateTo   akhir rentang custom, inklusif sebagai HARI KALENDER: batas atas
     *                 eksklusifnya {@code dateTo + 1 hari} 00:00 WIB. Tanpa penambahan itu,
     *                 memilih "1–15 Agustus" akan membuang seluruh transaksi tanggal 15.
     * @throws BusinessException 400 {@code VALIDATION_FAILED} bila {@code dateTo} mendahului
     *                           {@code dateFrom}. Ini SATU-SATUNYA jalur yang menolak, dan
     *                           ia memang harus menolak: rentang terbalik selalu kosong,
     *                           dan daftar kosong di layar ini terbaca sebagai "tidak ada
     *                           penjualan" — jawaban keliru yang menenangkan.
     */
    public static PerformancePeriodRange of(String rawPeriod, LocalDate dateFrom,
                                            LocalDate dateTo, Clock clock) {
        if (dateFrom != null && dateTo != null) {
            if (dateTo.isBefore(dateFrom)) {
                throw new BusinessException(ErrorCode.VALIDATION_FAILED,
                        "dateTo (" + dateTo + ") mendahului dateFrom (" + dateFrom + ")");
            }
            return new PerformancePeriodRange(
                    startOfDay(dateFrom), startOfDay(dateTo.plusDays(1)), dateFrom, dateTo);
        }

        ZonedDateTime now = ZonedDateTime.ofInstant(clock.instant(), DashboardPeriodRange.ZONE);
        LocalDate today = now.toLocalDate();
        LocalDate startDate = switch (Period.parse(rawPeriod)) {
            case TODAY -> today;
            // Senin, bukan Minggu: pekan kerja Indonesia dimulai Senin, dan jendela yang
            // berpindah tiap Minggu malam membuat "minggu ini" berganti arti di tengah
            // akhir pekan yang masih dianggap pekan yang sama oleh yang membacanya.
            case WEEK -> today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            case MONTH -> today.withDayOfMonth(1);
        };

        // Ujung atasnya "sekarang", bukan akhir hari: periode berjalan tidak boleh
        // menghitung jam yang belum terjadi sebagai jam tanpa penjualan.
        return new PerformancePeriodRange(startOfDay(startDate), now.toInstant(), startDate, today);
    }

    private static Instant startOfDay(LocalDate date) {
        return date.atStartOfDay(DashboardPeriodRange.ZONE).toInstant();
    }
}
