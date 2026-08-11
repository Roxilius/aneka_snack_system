package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response invoice + items dengan productName hasil join (API_CONTRACT §8.4).
 *
 * @param createdTz zona (id IANA) tempat invoice dibuat; {@code issuedAt} di atasnya
 *                  UTC. Klien menampilkan {@code issuedAt} MEMAKAI zona ini, sehingga
 *                  jam di layar owner sama dengan jam pada struk pelanggan.
 */
public record InvoiceResponse(
        UUID id,
        String docNo,
        /**
         * Trip yang melahirkan invoice ini ({@code invoices.trip_id} NOT NULL).
         * Dikirim karena ia satu-satunya lingkup yang bisa membaca kembali invoice
         * WALK-IN, yang tidak punya outlet.
         */
        UUID tripId,
        UUID outletId,
        String outletName,
        long totalAmount,
        long paidAmount,
        long outstandingAmount,
        InvoiceStatus status,
        LocalDateTime issuedAt,
        LocalDate dueDate,
        List<Item> items,
        String createdTz
) {

    public record Item(
            UUID productId, String productName, int qty, long unitPrice, long subtotal) {
    }
}
