package com.anekasnack.reporting.service.impl;

import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.reporting.entity.ReportExport;
import com.anekasnack.reporting.entity.ReportExportStatus;
import com.anekasnack.reporting.repository.ReportExportRepository;
import com.anekasnack.reporting.service.export.ReportExportLimits;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

/**
 * Mesin job ekspor: ambil satu {@code PENDING}, klaim, rakit (UC-O-26 §19).
 *
 * <p>{@code @EnableScheduling} sudah aktif global di {@code SchedulingConfig}; pola kelasnya
 * mengikuti {@code IdempotencyCleanupJob} di {@code snack-platform}.</p>
 *
 * <p><b>Kenapa poller, bukan {@code @Async}.</b> Job yang sedang dirakit saat server dimulai
 * ulang akan menggantung {@code RUNNING} SELAMANYA pada model {@code @Async} — tak ada lagi
 * yang mengerjakannya, dan layar owner memutar "sedang dirakit" tanpa akhir. Poller punya
 * langkah pemulihan yang menutup lubang itu, dan job yang masih {@code PENDING} saat server
 * mati tetap dikerjakan setelah menyala lagi.</p>
 *
 * <p><b>Satu job per putaran, sengaja.</b> Menguras antrean dalam satu putaran membuat satu
 * ekspor raksasa memblokir scheduler pool tunggal Spring — termasuk {@code IdempotencyCleanupJob}
 * dan {@code ReportExportCleanupJob} yang berbagi pool yang sama. Lima detik jeda antar job
 * adalah harga yang tak terasa bagi owner yang menunggu berkas.</p>
 *
 * <p><b>Berjalan di SETIAP instans</b>, sama seperti {@code SystemSettingCache}. Tidak masalah
 * hari ini (satu deployable), dan {@code claim()} yang bersyarat status sudah membuat dua
 * instans tidak merakit job yang sama dua kali. Bila kelak ada beberapa node, yang perlu
 * ditambah adalah pembatasan laju — bukan penguncian, sebab klaimnya sudah aman.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReportExportPollerJob {

    private final ReportExportRepository repository;
    private final ReportExportRunner runner;

    /**
     * {@code fixedDelay}, bukan {@code fixedRate}: jeda dihitung SETELAH putaran sebelumnya
     * selesai, sehingga job yang memakan menit tidak menumpuk putaran di belakangnya.
     * {@code initialDelay} memberi ruang agar aplikasi selesai naik lebih dulu.
     */
    @Scheduled(fixedDelay = 5_000, initialDelay = 15_000)
    public void kerjakanSatuJobMenunggu() {
        try {
            recoverStaleJobs();

            Optional<ReportExport> next =
                    repository.findFirstByStatusOrderByCreatedAtAsc(ReportExportStatus.PENDING);
            if (next.isEmpty()) {
                // log.trace, bukan info: method ini berjalan tiap lima detik, dan satu baris
                // log per putaran akan menenggelamkan seluruh log aplikasi.
                log.trace("Tidak ada job ekspor yang menunggu");
                return;
            }

            UUID jobId = next.get().getId();
            if (!claim(jobId)) {
                // Sudah diambil putaran atau instans lain — bukan kegagalan.
                log.debug("Job ekspor {} sudah diklaim pihak lain", jobId);
                return;
            }

            log.info("Merakit job ekspor {}", jobId);
            // DI LUAR transaksi: perakitan bisa memakan menit, dan menahannya di dalam satu
            // transaksi berarti satu koneksi pool tertahan selama itu DAN row lock atas baris
            // yang justru sedang di-polling layar owner.
            runner.run(jobId);

        } catch (Exception e) {
            // Poller TIDAK boleh mati. Exception yang lolos dari method @Scheduled akan
            // menghentikan penjadwalannya, dan yang berhenti diam-diam adalah SELURUH antrean
            // ekspor — tanpa satu pun gejala selain job yang tak pernah beranjak dari
            // "Menunggu giliran".
            log.error("Putaran poller ekspor gagal, akan dicoba lagi putaran berikutnya", e);
        }
    }

    /**
     * Job yang tertinggal {@code RUNNING} melewati {@link ReportExportLimits#RUNNING_TIMEOUT}
     * ditandai {@code FAILED}.
     *
     * <p>Dijalankan SEBELUM mengambil job baru, supaya layar owner tidak menampilkan job
     * hantu lebih lama daripada perlu. Ditandai FAILED, sengaja bukan dikembalikan ke
     * {@code PENDING}: job yang gagal karena kehabisan memori akan mengulang kegagalan yang
     * sama tanpa henti, dan pengulangan otomatis atas kegagalan yang sebabnya tak diketahui
     * adalah cara termurah menjatuhkan server. Owner yang memutuskan mengulang.</p>
     *
     * <p>Transaksinya dipasang di REPOSITORY, bukan di sini: method ini dipanggil dari
     * {@link #kerjakanSatuJobMenunggu} di kelas yang sama, dan self-invocation tidak melewati
     * proxy Spring — anotasi di sini akan gagal diam-diam, lalu {@code @Modifying} menolak
     * dengan {@code TransactionRequiredException} pada putaran pertama.</p>
     */
    private void recoverStaleJobs() {
        LocalDateTime now = LocalDateTime.now(ZoneOffset.UTC);
        int recovered = repository.failStale(
                now.minus(ReportExportLimits.RUNNING_TIMEOUT),
                ErrorCode.REPORT_EXPORT_INTERRUPTED.name(),
                ErrorCode.REPORT_EXPORT_INTERRUPTED.defaultMessage(),
                now);
        if (recovered > 0) {
            log.warn("{} job ekspor tertinggal RUNNING melewati batas waktu, ditandai FAILED",
                    recovered);
        }
    }

    /**
     * Klaim bersyarat STATUS.
     *
     * <p>Inilah satu-satunya yang membuat dua instans — atau dua putaran yang bertumpuk karena
     * job sebelumnya lambat — tidak merakit job yang sama dua kali. Rakitan kedua akan menimpa
     * yang pertama, sehingga owner mengunduh berkas yang dibuat dari potret data yang berbeda
     * dari yang dilaporkan jumlah barisnya.</p>
     */
    private boolean claim(UUID jobId) {
        return repository.claim(jobId, LocalDateTime.now(ZoneOffset.UTC)) == 1;
    }
}
