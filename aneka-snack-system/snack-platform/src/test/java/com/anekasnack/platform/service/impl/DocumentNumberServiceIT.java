package com.anekasnack.platform.service.impl;

import com.anekasnack.platform.testsupport.PostgresIT;
import com.anekasnack.platform.client.DocumentNumberClient;
import com.anekasnack.platform.repository.DocumentSequenceRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/** Penomoran dokumen di PostgreSQL nyata dengan DDL asli (DB_SCHEMA §8). */
class DocumentNumberServiceIT extends PostgresIT {

    @Autowired
    private DocumentNumberClient documentNumberClient;

    @Autowired
    private DocumentSequenceRepository documentSequenceRepository;

    /**
     * document_sequences sengaja tidak di-seed (DB_SCHEMA §8.4): baris dibuat
     * saat prefix pertama kali dipakai, dan sequence berlanjut.
     */
    @Test
    @Transactional
    void duaPanggilanBerurutanMenghasilkanNomorBerurutanDanBarisAutoCreate() {
        LocalDate today = LocalDate.now();
        String expectedPeriod = String.format("%02d%02d", today.getMonthValue(), today.getYear() % 100);

        assertThat(documentSequenceRepository
                .findByPrefixAndYearForUpdate("SI", today.getYear())).isEmpty();

        String first = documentNumberClient.next("SI");
        String second = documentNumberClient.next("SI");

        assertThat(first).isEqualTo("SI-" + expectedPeriod + "-000001");
        assertThat(second).isEqualTo("SI-" + expectedPeriod + "-000002");

        assertThat(documentSequenceRepository.findByPrefixAndYearForUpdate("SI", today.getYear()))
                .get()
                .satisfies(sequence -> assertThat(sequence.getLastSeq()).isEqualTo(2));
    }

    /** Tiap prefix punya sequence sendiri — grain tabel (prefix, year). */
    @Test
    @Transactional
    void prefixBerbedaPunyaSequenceTerpisah() {
        LocalDate today = LocalDate.now();
        String expectedPeriod = String.format("%02d%02d", today.getMonthValue(), today.getYear() % 100);

        assertThat(documentNumberClient.next("IN")).isEqualTo("IN-" + expectedPeriod + "-000001");
        assertThat(documentNumberClient.next("OR")).isEqualTo("OR-" + expectedPeriod + "-000001");
        assertThat(documentNumberClient.next("IN")).isEqualTo("IN-" + expectedPeriod + "-000002");
    }
}
