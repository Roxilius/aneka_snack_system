package com.anekasnack.reporting.repository;

import com.anekasnack.reporting.entity.ReportExport;
import com.anekasnack.reporting.entity.ReportExportStatus;
import com.anekasnack.reporting.repository.projection.ReportExportView;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Job ekspor laporan (UC-O-26 §19).
 *
 * <p><b>Dua jalur baca yang sengaja dipisah.</b> Daftar dan status memakai projection
 * {@link ReportExportView} yang TIDAK memuat {@code fileContent}; unduhan memakai
 * {@link #findFileContentById} yang HANYA memilih kolom itu. Membaca entity utuh untuk layar
 * riwayat berarti menarik setiap workbook yang pernah dibuat ke heap tiap kali layarnya
 * menyegar diri — dan layar itu menyegar diri tiap sepuluh detik selama masih ada job
 * berjalan. Lihat catatan lengkapnya di {@link ReportExportView}.</p>
 */
public interface ReportExportRepository extends JpaRepository<ReportExport, UUID> {

    /** Riwayat milik pemanggil; urutannya ditetapkan {@code Pageable} dari controller. */
    Page<ReportExportView> findAllByRequestedByUserId(UUID requestedByUserId, Pageable pageable);

    /**
     * Satu job MILIK pemanggil.
     *
     * <p>Kepemilikan ikut DI DALAM query, bukan diperiksa sesudahnya: job milik orang lain
     * karena itu dibalas 404, bukan 403 — dan itu disengaja. 403 mengonfirmasi bahwa id
     * tersebut ADA, dan id ekspor laporan keuangan tidak perlu bisa dikonfirmasi
     * keberadaannya oleh orang yang tak berhak membacanya.</p>
     */
    Optional<ReportExportView> findByIdAndRequestedByUserId(UUID id, UUID requestedByUserId);

    /** Job PENDING tertua — satu per putaran poller. */
    Optional<ReportExport> findFirstByStatusOrderByCreatedAtAsc(ReportExportStatus status);

    /*
     * Ketiga @Modifying di bawah diberi @Transactional DI SINI, bukan di pemanggilnya, dan
     * itu keputusan sadar: pemanggilnya adalah method @Scheduled yang meneruskan panggilan ke
     * dirinya sendiri, dan self-invocation TIDAK melewati proxy Spring — anotasi di sana akan
     * gagal diam-diam, lalu @Modifying menolak dengan TransactionRequiredException pada
     * putaran poller pertama. Di interface repository, proxy Spring Data yang memasangnya,
     * jadi ia berlaku dari pemanggil mana pun.
     */

    /**
     * Klaim satu job: balasan {@code 1} berarti kita yang mendapatkannya, {@code 0} berarti
     * ia sudah diambil putaran atau instans lain.
     *
     * <p>Bersyarat STATUS, bukan sekadar {@code save}. Inilah satu-satunya yang membuat dua
     * instans — atau dua putaran yang bertumpuk karena job sebelumnya lambat — tidak merakit
     * job yang sama dua kali. Rakitan kedua akan menimpa yang pertama, sehingga owner
     * mengunduh berkas yang dibuat dari potret data yang berbeda dari yang dilaporkan jumlah
     * barisnya.</p>
     */
    @Modifying
    @Transactional
    @Query("""
            update ReportExport e
               set e.status = com.anekasnack.reporting.entity.ReportExportStatus.RUNNING,
                   e.startedAt = :now
             where e.id = :id
               and e.status = com.anekasnack.reporting.entity.ReportExportStatus.PENDING
            """)
    int claim(@Param("id") UUID id, @Param("now") LocalDateTime now);

    /**
     * Byte berkasnya SAJA — satu-satunya jalur yang menariknya ke heap.
     *
     * <p>Memulangkan {@code null} baik ketika barisnya tak ada maupun ketika berkasnya sudah
     * disapu cleanup. Pemanggil WAJIB memastikan keberadaan jobnya lewat
     * {@link #findByIdAndRequestedByUserId} lebih dulu: pembedaan itulah yang membuat "sudah
     * dibersihkan" (410) bisa dijawab berbeda dari "tidak ada" (404), dan owner yang membaca
     * "tidak ditemukan" untuk ekspor yang jelas ada di riwayatnya akan menyimpulkan
     * layarnya berbohong.</p>
     */
    @Query("select e.fileContent from ReportExport e where e.id = :id")
    byte[] findFileContentById(@Param("id") UUID id);

    /**
     * Job yang tertinggal {@code RUNNING} melewati batas waktu → {@code FAILED}.
     *
     * <p>Hampir selalu berarti server dimulai ulang di tengah perakitan. Inilah lubang yang
     * membuat {@code @Async} ditolak sejak awal: tanpa pemulihan ini, job yang sedang
     * berjalan saat restart menggantung {@code RUNNING} SELAMANYA, dan layar owner memutar
     * ikon "sedang dirakit" tanpa akhir untuk pekerjaan yang tak ada lagi yang
     * mengerjakannya.</p>
     *
     * <p><b>Ditandai FAILED, sengaja BUKAN dikembalikan ke PENDING.</b> Job yang gagal karena
     * kehabisan memori akan mengulang kegagalan yang sama tanpa henti, dan pengulangan
     * otomatis atas kegagalan yang sebabnya tak diketahui adalah cara termurah menjatuhkan
     * server. Owner yang memutuskan mengulang.</p>
     */
    @Modifying
    @Transactional
    @Query("""
            update ReportExport e
               set e.status = com.anekasnack.reporting.entity.ReportExportStatus.FAILED,
                   e.errorCode = :code,
                   e.errorMessage = :message,
                   e.finishedAt = :now
             where e.status = com.anekasnack.reporting.entity.ReportExportStatus.RUNNING
               and e.startedAt < :threshold
            """)
    int failStale(@Param("threshold") LocalDateTime threshold,
                  @Param("code") String code,
                  @Param("message") String message,
                  @Param("now") LocalDateTime now);

    /**
     * Kosongkan byte berkas yang sudah kedaluwarsa — BARISNYA tetap berdiri.
     *
     * <p>Pemisahan itu yang penting: riwayat yang lenyap bersama berkasnya membuat owner
     * mengira ekspornya tak pernah dibuat, sementara memegang bytes selamanya membuat tabel
     * job tumbuh sebesar seluruh laporan yang pernah diminta.</p>
     */
    @Modifying
    @Transactional
    @Query("""
            update ReportExport e set e.fileContent = null
             where e.expiresAt < :now and e.fileContent is not null
            """)
    int purgeExpiredFiles(@Param("now") LocalDateTime now);

    /** Riwayat yang sudah terlalu tua untuk berguna — barisnya dibuang seluruhnya. */
    List<ReportExport> findByCreatedAtBefore(LocalDateTime threshold);
}
