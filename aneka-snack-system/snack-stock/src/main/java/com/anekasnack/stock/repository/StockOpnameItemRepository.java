package com.anekasnack.stock.repository;

import com.anekasnack.stock.entity.StockOpnameItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Baris hitung fisik opname. */
public interface StockOpnameItemRepository extends JpaRepository<StockOpnameItem, UUID> {

    List<StockOpnameItem> findByOpnameId(UUID opnameId);

    /** Batch load item sehalaman opname (anti N+1 di GET list). */
    List<StockOpnameItem> findByOpnameIdIn(Collection<UUID> opnameIds);
}
