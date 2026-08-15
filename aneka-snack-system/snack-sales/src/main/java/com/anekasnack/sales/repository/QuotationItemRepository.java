package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.QuotationItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Baris quotation — pola yang sama dengan {@code InvoiceItemRepository}: diambil BATCH
 * untuk seluruh halaman, bukan lewat relasi lazy per baris yang menghasilkan N+1.
 */
public interface QuotationItemRepository extends JpaRepository<QuotationItem, UUID> {

    @Query("select i from QuotationItem i where i.quotation.id in :quotationIds")
    List<QuotationItem> findByQuotationIdIn(@Param("quotationIds") Collection<UUID> quotationIds);
}
