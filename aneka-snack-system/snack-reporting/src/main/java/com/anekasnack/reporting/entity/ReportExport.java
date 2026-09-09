package com.anekasnack.reporting.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Job ekspor laporan (UC-O-26 §19). Alur: PENDING → RUNNING → SUCCEEDED / FAILED.
 *
 * <p><b>Berkasnya disimpan di kolom {@code file_content} (BYTEA), bukan di MinIO.</b> Bucket
 * berkas bukti sengaja public-read dengan URL permanen (lihat {@code ObjectStorageSigner}) —
 * bentuk yang benar untuk foto kunjungan, tapi laporan piutang dan penjualan tidak boleh
 * punya alamat yang bisa dibuka tanpa sesi. Unduhnya karena itu lewat endpoint ber-
 * {@code @PreAuthorize} yang juga memeriksa pemilik job.</p>
 *
 * <p><b>{@code fileContent} sengaja TANPA {@code @Basic(fetch = LAZY)}.</b> Lazy pada properti
 * dasar tidak bekerja tanpa bytecode enhancement Hibernate, dan plugin enhance tidak dipasang
 * di modul mana pun — anotasinya akan gagal DIAM-DIAM, sehingga layar riwayat yang menyegar
 * diri tiap 10 detik menarik seluruh workbook ke heap tiap putaran, tanpa satu pun gejala
 * selain memori yang naik. Yang dipakai sebagai gantinya adalah pemisahan di REPOSITORY:
 * daftar & status lewat projection {@code ReportExportView} yang tak memuat kolom ini, dan
 * unduhan lewat query yang HANYA memilih kolom ini.</p>
 *
 * <p>Bentuknya mengikuti {@link BulkImport} — tabel job yang sudah ada di schema ini.</p>
 */
@Entity
@Table(name = "report_exports", schema = "reporting")
@Getter
@Setter
@NoArgsConstructor
public class ReportExport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "report_type", nullable = false, length = 30)
    private ReportType reportType;

    @Enumerated(EnumType.STRING)
    @Column(name = "format", nullable = false, length = 10)
    private ReportFormat format;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private ReportExportStatus status = ReportExportStatus.PENDING;

    /**
     * Untuk {@code RECEIVABLE_AGING} nilainya SAMA dengan {@link #dateTo}: aging adalah
     * SALDO, dan saldo historis tak bisa direkonstruksi dari skema penjualan
     * ({@code invoices.paid_amount} ditimpa setiap pembayaran). Kolomnya tetap
     * {@code NOT NULL} supaya seluruh baris riwayat punya bentuk yang sama.
     */
    @Column(name = "date_from", nullable = false)
    private LocalDate dateFrom;

    @Column(name = "date_to", nullable = false)
    private LocalDate dateTo;

    /**
     * JSONB saringan di luar periode. Satu kolom, bukan delapan kolom yang tujuh di
     * antaranya selalu null: tiap jenis laporan memakai saringan yang berbeda-beda.
     */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "filters_json")
    private String filtersJson;

    /** {@code null} selagi belum selesai; {@code 0} = periode kosong (E1), BUKAN gagal. */
    @Column(name = "row_count")
    private Integer rowCount;

    @Column(name = "file_name")
    private String fileName;

    @Column(name = "file_size_bytes")
    private Integer fileSizeBytes;

    /** Lihat catatan di Javadoc kelas — jangan diberi {@code @Basic(LAZY)}. */
    @Column(name = "file_content")
    private byte[] fileContent;

    /** Kode katalog §16.2, bukan kalimat bebas — layar yang memetakannya ke pesan. */
    @Column(name = "error_code", length = 60)
    private String errorCode;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;

    /** Kapan {@link #fileContent} boleh disapu; barisnya sendiri bertahan lebih lama. */
    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    /** FK lintas modul ke users(id) — UUID polos. */
    @Column(name = "requested_by_user_id", nullable = false)
    private UUID requestedByUserId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
