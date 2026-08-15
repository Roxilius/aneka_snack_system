package com.anekasnack.trip.repository;

import com.anekasnack.trip.entity.StockTitipItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Baris packing list titip, berikut {@code pickedQty} yang naik saat diambil sebagian. */
public interface StockTitipItemRepository extends JpaRepository<StockTitipItem, UUID> {

    /** Seluruh baris satu dokumen titip — dibaca saat pengambilan menghitung sisa. */
    List<StockTitipItem> findByTitipId(UUID titipId);

    /** Item SEHALAMAN sekaligus lewat {@code IN} — anti N+1 saat merakit daftar. */
    List<StockTitipItem> findByTitipIdIn(Collection<UUID> titipIds);
}
