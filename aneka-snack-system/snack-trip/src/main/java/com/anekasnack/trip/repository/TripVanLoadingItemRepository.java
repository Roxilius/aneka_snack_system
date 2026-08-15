package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.TripVanLoadingItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Baris packing list muat van. */
public interface TripVanLoadingItemRepository extends JpaRepository<TripVanLoadingItem, UUID> {

    /** Item SEHALAMAN sekaligus lewat {@code IN} — anti N+1 saat merakit daftar. */
    List<TripVanLoadingItem> findByLoadingIdIn(Collection<UUID> loadingIds);
}
