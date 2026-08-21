package com.anekasnack.sales.repository;

import com.anekasnack.sales.entity.InvoiceStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Proyeksi hasil {@link InvoiceRepository#findOutstandingByTripIds} — satu invoice
 * beredar, apa adanya dari database.
 *
 * <p>Kembarannya di lapisan kontrak adalah
 * {@code com.anekasnack.sales.client.OutstandingInvoiceSlice}; bedanya HANYA
 * {@link InvoiceStatus} yang di sini masih enum. Kemiripan itu disengaja: enum milik
 * modul impl tidak boleh bocor lewat kontrak lintas modul (PDD §2.4.1), sedangkan
 * mengubahnya menjadi String di dalam HQL menyandarkan kontrak pada dialek database.
 * Terjemahannya karena itu hidup di {@code SalesTripClientImpl} — satu baris yang
 * terlihat, bukan satu fungsi SQL yang tidak.</p>
 */
public record OutstandingInvoiceRow(
        UUID id,
        String docNo,
        UUID tripId,
        UUID outletId,
        long totalAmount,
        long paidAmount,
        long outstandingAmount,
        InvoiceStatus status,
        LocalDateTime issuedAt,
        String createdTz,
        LocalDate dueDate
) {
}
