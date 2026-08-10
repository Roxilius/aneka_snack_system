package com.anekasnack.platform.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Running number dokumen per (prefix, year) — format doc_no
 * {@code [PREFIX]-MMyy-NNNNNN} (DB_SCHEMA §8). Baris di-lock
 * {@code SELECT ... FOR UPDATE} oleh DocumentNumberService; row baru
 * auto-create saat pergantian tahun.
 */
@Entity
@Table(name = "document_sequences", schema = "platform")
@Getter
@Setter
@NoArgsConstructor
public class DocumentSequence {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "prefix", nullable = false, length = 4)
    private String prefix;

    @Column(name = "year", nullable = false)
    private Integer year;

    @Column(name = "last_seq", nullable = false)
    private Integer lastSeq = 0;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
