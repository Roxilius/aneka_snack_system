package com.anekasnack.stock.repository;

import com.anekasnack.stock.entity.ProductionBatch;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.UUID;

/** Batch produksi (API_CONTRACT §5.1). */
public interface ProductionBatchRepository extends JpaRepository<ProductionBatch, UUID> {

    /**
     * List berfilter (API_CONTRACT §5.1) — produk + rentang tanggal produksi.
     * {@code cast(:dateFrom as date)} pada cek null WAJIB: parameter date null
     * di {@code ? is null} membuat PostgreSQL gagal infer tipe; UUID null aman.
     * Selaras idx_production_batches_product.
     */
    @Query("""
            select b from ProductionBatch b
            where (:productId is null or b.productId = :productId)
              and (cast(:dateFrom as date) is null or b.productionDate >= :dateFrom)
              and (cast(:dateTo as date) is null or b.productionDate <= :dateTo)
            """)
    Page<ProductionBatch> search(@Param("productId") UUID productId,
                                 @Param("dateFrom") LocalDate dateFrom,
                                 @Param("dateTo") LocalDate dateTo,
                                 Pageable pageable);
}
