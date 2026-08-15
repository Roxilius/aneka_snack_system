package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.FocItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Baris item FOC — pola yang sama dengan {@code InvoiceItemRepository} dan
 * {@code QuotationItemRepository}: diambil BATCH untuk seluruh halaman, bukan lewat
 * relasi lazy per baris yang menghasilkan N+1.
 */
public interface FocItemRepository extends JpaRepository<FocItem, UUID> {

    @Query("select i from FocItem i where i.focTransaction.id in :focTransactionIds")
    List<FocItem> findByFocTransactionIdIn(
            @Param("focTransactionIds") Collection<UUID> focTransactionIds);
}
