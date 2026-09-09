package com.anekasnack.reporting.service.export.builder;

import com.anekasnack.reporting.service.export.ReportExportLimits;
import com.anekasnack.reporting.service.export.ReportLabels;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;

/**
 * Hal-hal yang dipakai KETUJUH builder (UC-O-26 §19).
 *
 * <p>Ada supaya tiga aturan yang paling mudah salah tidak disalin tujuh kali: konversi
 * tanggal WIB → batas {@code Instant} eksklusif, konversi waktu dokumen ke zonanya sendiri,
 * dan pengumpulan id untuk pelabelan BATCH.</p>
 */
public final class ExportSupport {

    /**
     * Kolom sheet Ringkasan — SAMA untuk ketujuh laporan.
     *
     * <p>Dua kolom, keterangan dan nilai, sehingga blok agregat dan blok "Parameter laporan"
     * bisa berdiri di tabel yang sama. Tujuh definisi kolom ringkasan yang berbeda-beda hanya
     * membuat tujuh berkas yang bentuk halaman terakhirnya tak ada yang sama.</p>
     */
    public static final List<com.anekasnack.reporting.service.export.ReportColumn> SUMMARY_COLUMNS =
            List.of(
                    com.anekasnack.reporting.service.export.ReportColumn.text("Keterangan", 38),
                    com.anekasnack.reporting.service.export.ReportColumn.text("Nilai", 30));

    private ExportSupport() {
    }

    /**
     * Satu baris laporan, MENERIMA {@code null}.
     *
     * <p>{@code List.of} melempar pada null, dan null di sini justru bermakna: sel KOSONG,
     * yang berbeda dari nol maupun dari tanda hubung ({@code ReportSheet}). Tanpa helper ini
     * setiap builder harus menerjemahkan ketiadaan menjadi string kosong sendiri-sendiri, dan
     * kolom uang yang datanya tak ada akan tertulis {@code 0} — angka yang lalu dijumlahkan
     * pembacanya.</p>
     */
    public static List<Object> row(Object... values) {
        return java.util.Arrays.asList(values);
    }

    /**
     * Batas bawah periode: awal hari {@code dateFrom} di WIB, INKLUSIF.
     *
     * <p>Zona disebut EKSPLISIT. Container berjalan UTC, jadi batas yang dihitung di zona JVM
     * akan menggeser periode tujuh jam — dan dokumen yang dibuat sebelum pukul tujuh pagi
     * masuk ke laporan bulan sebelumnya, tanpa satu pun gejala selain total yang tak cocok
     * dengan yang diingat owner.</p>
     */
    public static Instant startOf(LocalDate dateFrom) {
        return dateFrom.atStartOfDay(ReportLabels.REPORT_ZONE).toInstant();
    }

    /**
     * Batas atas periode: awal hari SETELAH {@code dateTo} di WIB, EKSKLUSIF.
     *
     * <p>Eksklusif supaya dua periode berurutan tidak menghitung ganda dokumen yang jatuh
     * persis di perbatasan — dan supaya dokumen yang dibuat pukul 23:30 pada hari terakhir
     * tetap ikut, yang tidak terjadi bila batasnya awal hari {@code dateTo}.</p>
     */
    public static Instant endOf(LocalDate dateTo) {
        return dateTo.plusDays(1).atStartOfDay(ReportLabels.REPORT_ZONE).toInstant();
    }

    /**
     * Waktu dokumen dalam ZONA DOKUMENNYA SENDIRI (conventions.md §3.9).
     *
     * <p>Bukan WIB untuk semuanya: dokumen lapangan membawa {@code createdTz}, dan jam yang
     * dirender di zona lain akan meleset satu-dua jam dari struk yang dipegang pemilik toko —
     * pada berkas yang justru dipakai mencocokkan keduanya. Zona yang tak dikenali jatuh ke
     * WIB alih-alih melempar: satu baris ber-zona rusak tidak boleh menggagalkan berkas
     * seluruhnya.</p>
     */
    public static LocalDateTime inDocZone(Instant at, String createdTz) {
        if (at == null) {
            return null;
        }
        ZoneId zone = ReportLabels.REPORT_ZONE;
        if (createdTz != null && !createdTz.isBlank()) {
            try {
                zone = ZoneId.of(createdTz);
            } catch (RuntimeException ignored) {
                // Zona rusak pada satu baris tidak boleh menjatuhkan seluruh berkas.
            }
        }
        return LocalDateTime.ofInstant(at, zone);
    }

    /** Waktu yang memang TAK punya zona dokumen (mis. saldo, agregat) — selalu WIB. */
    public static LocalDateTime inReportZone(Instant at) {
        return at == null ? null : LocalDateTime.ofInstant(at, ReportLabels.REPORT_ZONE);
    }

    public static LocalDateTime nowUtc() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }

    /**
     * Kumpulkan id tak-null yang unik untuk pelabelan BATCH.
     *
     * <p>Inilah langkah yang membuat aturan "nama di-resolve sekali, tidak di dalam
     * perulangan" bisa ditegakkan: builder memanggilnya sekali atas seluruh baris, lalu
     * memanggil {@code OutletClient.getOutlets} satu kali. Tanpanya godaan memanggil per baris
     * selalu ada, dan pada 50.000 baris ia menjadi 50.000 permintaan lintas modul.</p>
     */
    public static <T> Set<UUID> idsOf(Collection<T> rows, Function<T, UUID> extractor) {
        Set<UUID> ids = new LinkedHashSet<>();
        for (T row : rows) {
            UUID id = extractor.apply(row);
            if (id != null) {
                ids.add(id);
            }
        }
        return ids;
    }

    /**
     * Tolak hasil yang menyentuh batas baris.
     *
     * <p>Client mengembalikan {@code maxRows + 1} justru supaya pembedaan ini mungkin: hasil
     * yang PAS sebesar batas adalah berkas yang utuh, sedangkan yang satu baris lebih adalah
     * berkas yang terpotong. Memotongnya diam-diam berarti menerbitkan berkas yang totalnya
     * salah, dan penerimanya tak punya cara tahu.</p>
     */
    public static <T> List<T> requireWithinLimit(List<T> rows) {
        if (rows.size() > ReportExportLimits.MAX_EXPORT_ROWS) {
            throw new ReportTooLargeException(rows.size());
        }
        return new ArrayList<>(rows);
    }
}
