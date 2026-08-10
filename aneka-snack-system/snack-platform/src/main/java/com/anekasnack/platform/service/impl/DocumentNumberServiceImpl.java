package com.anekasnack.platform.service.impl;

import com.anekasnack.common.exception.BusinessException;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.client.ErrorCode;
import com.anekasnack.platform.entity.DocumentSequence;
import com.anekasnack.platform.repository.DocumentSequenceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * Penomoran dokumen {@code [PREFIX]-MMyy-NNNNNN} (DB_SCHEMA §8).
 *
 * <p><b>Grain sequence per (prefix, year)</b>, bukan per bulan — mengikuti
 * {@code UNIQUE (prefix, year)} dan §8.4. Bulan hanya bagian format string,
 * jadi dokumen pertama Juni melanjutkan nomor Mei (mis. {@code SI-0626-000124}).
 * Contoh §8.1 yang menyiratkan reset bulanan tidak akurat; nomor tetap unik
 * karena {@code MMyy} ikut di string.</p>
 *
 * <p><b>Propagation REQUIRED</b>: ikut transaksi pemanggil bila ada, sehingga
 * rollback dokumen me-rollback sequence dan tidak meninggalkan gap permanen
 * (§8.5). MANDATORY tidak dipakai agar pemanggil standalone tetap bisa
 * memakai method ini; lock pesimistik tetap butuh transaksi, dan REQUIRED
 * membuatkannya bila belum ada.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DocumentNumberServiceImpl implements DocumentNumberClient {

    private final DocumentSequenceRepository documentSequenceRepository;

    @Override
    @Transactional(propagation = Propagation.REQUIRED)
    public String next(String prefix) {
        LocalDate today = LocalDate.now();
        int year = today.getYear();

        DocumentSequence sequence = documentSequenceRepository
                .findByPrefixAndYearForUpdate(prefix, year)
                .orElseGet(() -> createSequence(prefix, year));

        int nextSeq = sequence.getLastSeq() + 1;
        sequence.setLastSeq(nextSeq);
        documentSequenceRepository.save(sequence);

        return String.format("%s-%02d%02d-%06d", prefix, today.getMonthValue(), year % 100, nextSeq);
    }

    /**
     * Baris (prefix, year) dibuat otomatis saat pertama dipakai / ganti tahun
     * (§8.4) — tabel memang tidak di-seed.
     *
     * <p>{@code SELECT FOR UPDATE} tidak mengunci baris yang belum ada,
     * sehingga dua transaksi konkuren bisa sama-sama mencoba INSERT; yang
     * kalah kena {@code UNIQUE (prefix, year)}. Di situ baris lawan sudah
     * commit, jadi satu kali lookup ulang cukup.</p>
     */
    private DocumentSequence createSequence(String prefix, int year) {
        DocumentSequence sequence = new DocumentSequence();
        sequence.setPrefix(prefix);
        sequence.setYear(year);
        sequence.setLastSeq(0);
        try {
            return documentSequenceRepository.saveAndFlush(sequence);
        } catch (DataIntegrityViolationException e) {
            log.debug("Baris document_sequences ({}, {}) dibuat transaksi lain; lookup ulang",
                    prefix, year);
            return documentSequenceRepository.findByPrefixAndYearForUpdate(prefix, year)
                    .orElseThrow(() -> {
                        log.error("Gagal membuat maupun menemukan sequence ({}, {})", prefix, year, e);
                        return new BusinessException(ErrorCode.DOC_NO_GENERATION_FAILED);
                    });
        }
    }
}
