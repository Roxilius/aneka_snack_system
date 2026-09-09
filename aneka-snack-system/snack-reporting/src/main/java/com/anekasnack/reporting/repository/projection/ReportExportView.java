package com.anekasnack.reporting.repository.projection;

import com.anekasnack.reporting.entity.ReportExportStatus;
import com.anekasnack.reporting.entity.ReportFormat;
import com.anekasnack.reporting.entity.ReportType;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Ringkasan job ekspor TANPA byte berkasnya (UC-O-26 §19).
 *
 * <p><b>Inilah bagian yang paling mudah terlewat di seluruh fitur ini.</b>
 * {@code fileContent} adalah kolom BYTEA berisi workbook utuh, dan
 * {@code @Basic(fetch = LAZY)} pada properti dasar TIDAK bekerja tanpa bytecode enhancement
 * Hibernate — plugin enhance tidak dipasang di modul mana pun, jadi anotasinya akan gagal
 * DIAM-DIAM. Tanpa projection ini, layar riwayat yang menyegar diri tiap sepuluh detik akan
 * menarik setiap berkas yang pernah dibuat ke heap pada setiap putaran, dan satu-satunya
 * gejalanya adalah memori yang naik tanpa sebab yang terlihat di layar mana pun.</p>
 *
 * <p>Interface projection, bukan record: Spring Data merakitnya dari daftar kolom yang
 * dipilihnya sendiri, sehingga field baru di entity tidak diam-diam ikut tertarik ke sini.</p>
 */
public interface ReportExportView {

    UUID getId();

    ReportType getReportType();

    ReportFormat getFormat();

    ReportExportStatus getStatus();

    LocalDate getDateFrom();

    LocalDate getDateTo();

    String getFiltersJson();

    /** {@code null} selagi belum selesai; {@code 0} = periode kosong, hasil yang SAH. */
    Integer getRowCount();

    String getFileName();

    Integer getFileSizeBytes();

    String getErrorCode();

    String getErrorMessage();

    LocalDateTime getStartedAt();

    LocalDateTime getFinishedAt();

    /**
     * Dipakai menghitung {@code downloadable}: berkas yang sudah disapu cleanup tetap
     * berstatus {@code SUCCEEDED}, jadi tombol unduh yang hanya melihat status akan
     * menawarkan berkas yang tidak ada lagi.
     */
    LocalDateTime getExpiresAt();

    LocalDateTime getCreatedAt();
}
