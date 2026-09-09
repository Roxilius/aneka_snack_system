package com.anekasnack.reporting.service.impl;

import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.reporting.entity.ReportExport;
import com.anekasnack.reporting.entity.ReportExportStatus;
import com.anekasnack.reporting.repository.ReportExportRepository;
import com.anekasnack.reporting.service.export.ReportBuilder;
import com.anekasnack.reporting.service.export.ReportBuilderRegistry;
import com.anekasnack.reporting.service.export.ReportContent;
import com.anekasnack.reporting.service.export.ReportExportLimits;
import com.anekasnack.reporting.service.export.ReportHeader;
import com.anekasnack.reporting.service.export.ReportHeaderFactory;
import com.anekasnack.reporting.service.export.ReportLabels;
import com.anekasnack.reporting.service.export.ReportWriter;
import com.anekasnack.reporting.service.export.builder.ReportTooLargeException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.UUID;

/**
 * Perakit satu job ekspor yang SUDAH ter-klaim (UC-O-26 §19).
 *
 * <p>Terpisah dari {@code ReportExportServiceImpl} yang melayani HTTP: yang di sini dipanggil
 * poller latar, dan tak ada satu pun permintaan yang sedang menunggu untuk dibalas. Karena itu
 * ia <b>TIDAK PERNAH melempar</b> — apa pun yang lolos harus mendarat sebagai baris
 * {@code FAILED} yang bisa DIBACA owner, bukan sebagai stack trace di log yang tak dilihat
 * siapa pun sementara layarnya diam memutar "sedang dirakit".</p>
 *
 * <p><b>Perakitannya berjalan DI LUAR transaksi.</b> Satu ekspor bisa memakan menit;
 * menahannya di dalam satu transaksi berarti satu koneksi pool tertahan selama itu DAN row
 * lock atas baris yang justru sedang di-polling layar owner. Yang bertransaksi hanya
 * pembacaan job di awal dan penulisan hasil di akhir, keduanya pendek.</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReportExportRunner {

    private final ReportExportRepository repository;
    private final ReportBuilderRegistry registry;
    private final ReportHeaderFactory headerFactory;
    private final ReportExportMapper mapper;

    /**
     * Rakit satu job. Selalu berakhir menulis {@code SUCCEEDED} atau {@code FAILED}.
     *
     * <p>Sengaja TANPA {@code @Transactional} di level ini — lihat Javadoc kelas.</p>
     */
    public void run(UUID jobId) {
        ReportExport job = load(jobId);
        if (job == null) {
            // Barisnya lenyap antara klaim dan perakitan (cleanup manual, atau reset DB).
            // Bukan kegagalan yang perlu dicatat di mana pun: tak ada lagi yang menunggunya.
            log.warn("Job ekspor {} hilang sesudah diklaim, dilewati", jobId);
            return;
        }

        try {
            ReportBuilder builder = registry.builderFor(job.getReportType());
            ReportWriter writer = registry.writerFor(job.getFormat());

            String periodLabel = builder.periodLabel(job.getDateFrom(), job.getDateTo());
            ReportContent content = builder.build(job.getDateFrom(), job.getDateTo(),
                    mapper.readFilters(job.getFiltersJson()));
            ReportHeader header = headerFactory.create(job.getReportType(), job.getFormat(),
                    periodLabel, LocalDateTime.now(ReportLabels.REPORT_ZONE));

            byte[] bytes = writer.write(header, content);
            succeed(jobId, bytes, content.rowCount(), fileNameOf(job));

        } catch (ReportTooLargeException e) {
            fail(jobId, ErrorCode.REPORT_EXPORT_TOO_LARGE, e.getMessage());
        } catch (Exception e) {
            // Penampung terakhir. Pesannya disimpan supaya owner punya sesuatu yang bisa
            // ditunjukkan; kodenya tetap generik sebab sebabnya memang belum diketahui.
            log.error("Perakitan job ekspor {} gagal", jobId, e);
            fail(jobId, ErrorCode.REPORT_EXPORT_FAILED, shortMessage(e));
        }
    }

    /**
     * Ketiga method di bawah sengaja TANPA {@code @Transactional}, dan itu bukan kelalaian:
     * ketiganya dipanggil dari {@link #run} di kelas yang SAMA, dan self-invocation TIDAK
     * melewati proxy Spring — anotasinya akan gagal diam-diam dan hanya memberi rasa aman
     * yang tidak ada.
     *
     * <p>Yang dipakai sebagai gantinya adalah transaksi bawaan repository: tiap panggilan
     * {@code findById}/{@code save} membuka transaksinya sendiri. Konsekuensinya entity yang
     * dibaca sudah DETACHED saat setter dipanggil, sehingga {@code save} melakukan
     * {@code merge} — dan justru itu yang dibutuhkan di sini: seluruh field ditulis sekaligus,
     * dan transaksinya sependek mungkin sehingga tak ada row lock yang menahan layar riwayat
     * yang sedang polling.</p>
     */
    private ReportExport load(UUID jobId) {
        return repository.findById(jobId).orElse(null);
    }

    private void succeed(UUID jobId, byte[] bytes, int rowCount, String fileName) {
        repository.findById(jobId).ifPresent(job -> {
            job.setStatus(ReportExportStatus.SUCCEEDED);
            job.setFileContent(bytes);
            job.setFileSizeBytes(bytes.length);
            job.setFileName(fileName);
            // rowCount 0 tetap SUCCEEDED — periode kosong adalah hasil yang SAH (E1), dan
            // berkasnya sudah berisi keterangan yang menyebut periodenya.
            job.setRowCount(rowCount);
            job.setFinishedAt(LocalDateTime.now(ZoneOffset.UTC));
            job.setExpiresAt(LocalDateTime.now(ZoneOffset.UTC)
                    .plusDays(ReportExportLimits.FILE_RETENTION_DAYS));
            job.setErrorCode(null);
            job.setErrorMessage(null);
            repository.save(job);
        });
    }

    private void fail(UUID jobId, ErrorCode code, String message) {
        repository.findById(jobId).ifPresent(job -> {
            job.setStatus(ReportExportStatus.FAILED);
            job.setErrorCode(code.name());
            job.setErrorMessage(message);
            job.setFinishedAt(LocalDateTime.now(ZoneOffset.UTC));
            repository.save(job);
        });
    }

    /**
     * Nama berkas yang diterima browser, mis. {@code laporan-penjualan-2026-08-01-2026-08-31.xlsx}.
     *
     * <p>Disusun di SATU tempat — controller meneruskannya apa adanya. Dua tempat yang
     * menyusun nama berkas pasti menyimpang suatu hari, dan yang menyimpang adalah nama berkas
     * yang diserahkan ke akuntan.</p>
     */
    private static String fileNameOf(ReportExport job) {
        String base = ReportLabels.titleOf(job.getReportType())
                .toLowerCase(Locale.ROOT)
                // Hanya huruf, angka, dan tanda hubung: nama berkas yang memuat spasi atau
                // tanda kurung akan di-escape berbeda-beda oleh tiap browser, dan yang
                // tersimpan di komputer akuntan lalu tak lagi sama dengan yang tertulis.
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        return base + "-" + job.getDateFrom() + "-" + job.getDateTo()
                + "." + job.getFormat().extension();
    }

    /** Pesan galat dipendekkan agar muat di kolom {@code error_message} (500 karakter). */
    private static String shortMessage(Exception e) {
        String message = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        return message.length() <= 500 ? message : message.substring(0, 497) + "...";
    }
}
