package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.TopupRequestItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Baris permintaan top-up. */
public interface TopupRequestItemRepository extends JpaRepository<TopupRequestItem, UUID> {

    /** Item SEHALAMAN sekaligus lewat {@code IN} — anti N+1 saat merakit kotak masuk. */
    List<TopupRequestItem> findByRequestIdIn(Collection<UUID> requestIds);
}
