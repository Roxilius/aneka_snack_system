package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.InvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface InvoiceItemRepository extends JpaRepository<InvoiceItem, UUID> {

    /**
     * Baris item untuk SEHALAMAN invoice sekaligus (anti N+1).
     *
     * <p>Lewat repository, bukan koleksi lazy di {@code Invoice}: relasinya memang
     * satu arah ({@code InvoiceItem → Invoice}), dan menambah {@code @OneToMany} di
     * sisi invoice hanya demi layar ini akan membuat setiap pembacaan invoice — termasuk
     * jalur tulis yang tidak membutuhkannya — menyeret itemnya ikut.</p>
     */
    @Query("select i from InvoiceItem i where i.invoice.id in :invoiceIds")
    List<InvoiceItem> findByInvoiceIdIn(@Param("invoiceIds") Collection<UUID> invoiceIds);
}
