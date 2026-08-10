package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.Invoice;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Invoice — SISI BACA saja (API_CONTRACT §8). Penerbitan invoice lahir dari alur
 * balance stock di modul penjualan lapangan, bukan dari layar back-office.
 */
public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {

    /**
     * Riwayat transaksi satu outlet, terbaru dulu.
     *
     * <p>Urutan ditetapkan di query, bukan diserahkan ke {@code Pageable}: kartu
     * "Transaksi Terakhir" hanya menampilkan beberapa baris teratas, dan urutan yang
     * bisa diganti pemanggil membuat "terakhir" berarti hal berbeda di tiap layar.</p>
     */
    @Query("select i from Invoice i where i.outletId = :outletId order by i.issuedAt desc")
    Page<Invoice> findByOutletId(@Param("outletId") UUID outletId, Pageable pageable);

    /**
     * Ringkasan penjualan satu outlet sejak sebuah waktu — dihitung DB, bukan dengan
     * menjumlahkan halaman invoice di layar (conventions.md §1: angka agregat selalu
     * dari backend; daftar di layar hanya memuat satu halaman).
     *
     * <p>{@code VOID} dikecualikan: invoice yang dibatalkan bukan penjualan, dan
     * memasukkannya membuat KPI 30 hari melaporkan uang yang tidak pernah ada.</p>
     */
    @Query("""
            select new com.anekasnack.sales.repository.SalesTotal(
                       coalesce(sum(i.totalAmount), 0L), count(i))
            from Invoice i
            where i.outletId = :outletId
              and i.issuedAt >= :since
              and i.status <> com.anekasnack.sales.entity.InvoiceStatus.VOID
            """)
    SalesTotal sumSince(@Param("outletId") UUID outletId, @Param("since") LocalDateTime since);
}
