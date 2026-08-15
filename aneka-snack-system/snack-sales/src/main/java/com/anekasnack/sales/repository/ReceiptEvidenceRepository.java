package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.ReceiptEvidence;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Foto bukti transfer/QRIS sebuah kuitansi — SISI BACA saja; buktinya diunggah bersama
 * kuitansinya.
 */
public interface ReceiptEvidenceRepository extends JpaRepository<ReceiptEvidence, UUID> {

    /**
     * Bukti milik sekumpulan kuitansi sekaligus — BATCH untuk seluruh halaman, alasan yang
     * sama dengan {@code ReceiptAllocationRepository.findByReceiptIdIn}.
     *
     * <p>Kuitansi TUNAI tidak punya satu pun baris di sini, dan itu keadaan yang sah:
     * tidak ada yang bisa difoto. Pemanggil menerjemahkan ketidakhadiran itu jadi daftar
     * kosong, bukan galat.</p>
     *
     * <p>Urut waktu unggah supaya urutan foto tetap sama tiap kali dibuka.</p>
     */
    @Query("""
            select e from ReceiptEvidence e
            where e.receipt.id in :receiptIds
            order by e.uploadedAt asc
            """)
    List<ReceiptEvidence> findByReceiptIdIn(@Param("receiptIds") Collection<UUID> receiptIds);
}
