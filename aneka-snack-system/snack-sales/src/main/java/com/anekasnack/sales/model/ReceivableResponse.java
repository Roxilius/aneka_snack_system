package com.anekasnack.sales.model;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Response GET /receivables — dihitung {@code ReceivableRepository};
 * status computed: PENDING / PARTIAL / PAID / OVERDUE (API_CONTRACT §13.1).
 *
 * <p><b>{@code creditBalance} &amp; {@code netReceivable} dihapus 14 Agu 2026.</b>
 * Keduanya menurunkan piutang memakai saldo kredit outlet, dan saldo itu tak punya jalan
 * lahir sejak refund dikeluarkan dari cakupan — sistem ini juga tidak mengenal deposit.
 * Selama keduanya benar, {@code netReceivable} selalu sama dengan
 * {@code outstandingAmount}, dan dua angka yang selalu identik hanya mengundang layar
 * memilih yang salah. Piutang kini SATU angka: {@code outstandingAmount}.</p>
 */
public record ReceivableResponse(
        UUID outletId,
        String outletName,
        int outstandingInvoiceCount,
        long outstandingAmount,
        LocalDate oldestDueDate,
        String status
) {
}
