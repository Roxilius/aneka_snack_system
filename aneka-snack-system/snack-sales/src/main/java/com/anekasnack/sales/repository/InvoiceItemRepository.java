package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.InvoiceItem;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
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

    /**
     * Produk terlaris pada rentang {@code [from, to)} — kartu "Produk Terlaris" (§14.1).
     *
     * <p>Diurutkan dan dipotong DI DATABASE: pemanggil hanya menampilkan beberapa baris
     * teratas, dan mengurutkan di service berarti menarik setiap baris item satu periode
     * hanya untuk membuang hampir semuanya (conventions.md §1).</p>
     *
     * <p>Urut menurut PENDAPATAN, bukan kuantitas: "terlaris" pada dashboard owner
     * menjawab dari mana uangnya datang. Produk murah yang terjual ribuan biji akan
     * menutupi produk yang sebenarnya menopang omzet bila diurut menurut qty.</p>
     *
     * <p>Menyaring lewat {@code i.invoice.status}/{@code issuedAt} — bukan lewat daftar
     * id invoice yang dikumpulkan lebih dulu: daftar itu bisa memanjang tanpa batas
     * seiring bertambahnya transaksi.</p>
     *
     * <p>Batasnya {@code LocalDateTime} berisi UTC, dan itu hanya benar selama JVM
     * berjalan di UTC — lihat {@code InvoiceRepository.sumBetween}.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.ProductSalesRow(
                       i.productId, coalesce(sum(i.qty), 0L), coalesce(sum(i.subtotal), 0L))
            from InvoiceItem i
            where i.invoice.issuedAt >= :from
              and i.invoice.issuedAt < :to
              and i.invoice.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            group by i.productId
            order by coalesce(sum(i.subtotal), 0L) desc
            """)
    List<ProductSalesRow> topProductsBetween(@Param("from") LocalDateTime from,
                                             @Param("to") LocalDateTime to,
                                             Pageable pageable);
}
