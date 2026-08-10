package com.anekasnack.stock.repository;

import com.anekasnack.stock.entity.StockOpname;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/** Stock opname (API_CONTRACT §5.4). */
public interface StockOpnameRepository extends JpaRepository<StockOpname, UUID> {
}
