package com.anekasnack.platform.repository;

import com.anekasnack.platform.entity.DocumentSequence;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface DocumentSequenceRepository extends JpaRepository<DocumentSequence, UUID> {

    /**
     * {@code SELECT ... FOR UPDATE} — baris terkunci sampai transaksi selesai
     * sehingga dua permintaan nomor tidak bisa membaca {@code last_seq} yang
     * sama (DB_SCHEMA §8.3/§8.5).
     *
     * <p>Catatan: lock hanya berlaku untuk baris yang SUDAH ada; baris pertama
     * tiap (prefix, year) dilindungi constraint {@code UNIQUE (prefix, year)},
     * ditangani dengan retry di DocumentNumberServiceImpl.</p>
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from DocumentSequence s where s.prefix = :prefix and s.year = :year")
    Optional<DocumentSequence> findByPrefixAndYearForUpdate(@Param("prefix") String prefix,
                                                            @Param("year") Integer year);
}
