package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.SwapItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Baris swap — diambil BATCH untuk sekumpulan swap sekaligus (anti N+1), pola yang sama
 * dengan {@code QuotationItemRepository.findByQuotationIdIn}.
 */
public interface SwapItemRepository extends JpaRepository<SwapItem, UUID> {

    @Query("""
            select i from SwapItem i
            where i.swap.id in :swapIds
            """)
    List<SwapItem> findBySwapIdIn(@Param("swapIds") Collection<UUID> swapIds);
}
