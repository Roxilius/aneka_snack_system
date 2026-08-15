package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.TripVanLoading;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

/** Sesi muat van (API_CONTRACT §6.1). */
public interface TripVanLoadingRepository extends JpaRepository<TripVanLoading, UUID> {

    /**
     * Riwayat muat van sebuah trip, terbaru dulu.
     *
     * <p>Jamak, bukan tunggal: trip yang di-top-up di tengah rute bisa dimuat lebih dari
     * sekali, dan menyimpan hanya yang terakhir menghapus jejak muatan awalnya.</p>
     */
    List<TripVanLoading> findByTripIdOrderByLoadedAtDesc(UUID tripId);
}
