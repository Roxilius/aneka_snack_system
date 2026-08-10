package com.anekasnack.sales.repository;

import java.time.LocalDate;

/**
 * Proyeksi hasil {@link ReceivableRepository#summarize} — piutang satu outlet.
 *
 * <p>Interface projection, bukan record: query-nya native (butuh {@code FILTER} dan
 * {@code BOOL_OR} yang tidak ada di JPQL), dan native query tidak bisa memakai
 * constructor expression.</p>
 */
public interface ReceivableSummary {

    int getOutstandingInvoiceCount();

    long getOutstandingAmount();

    long getCreditBalance();

    /** Sudah dikurangi saldo kredit dan tidak pernah negatif. */
    long getNetReceivable();

    /** {@code null} bila tidak ada tagihan berjalan. */
    LocalDate getOldestDueDate();

    /** {@code PENDING | PARTIAL | PAID | OVERDUE}. */
    String getStatus();
}
