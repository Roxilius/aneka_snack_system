package com.anekasnack.stock.repository;

import com.anekasnack.stock.entity.StockLocation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/** Lokasi stok — dipakai untuk validasi (resolve) lokasi di service. */
public interface StockLocationRepository extends JpaRepository<StockLocation, UUID> {
}
