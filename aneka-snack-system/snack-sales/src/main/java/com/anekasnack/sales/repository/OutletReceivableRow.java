package com.anekasnack.sales.repository;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Proyeksi hasil {@link ReceivableRepository#summarizeByOutlets} — rekap piutang satu
 * outlet.
 *
 * <p>Interface projection, bukan record, dengan alasan yang sama seperti
 * {@link ReceivableSummary}: query-nya native (butuh {@code BOOL_OR} yang tidak ada di
 * JPQL), dan native query tidak bisa memakai constructor expression.</p>
 *
 * <p>Berbeda dari {@link ReceivableSummary} hanya pada {@link #getOutletId()} — yang di
 * sana menanyakan satu outlet yang sudah diketahui pemanggilnya, sedangkan hasil batch
 * harus membawa kunci pemasangannya sendiri.</p>
 */
public interface OutletReceivableRow {

    UUID getOutletId();

    int getOutstandingInvoiceCount();

    long getOutstandingAmount();

    /** {@code null} bila tak satu pun tagihan beredar punya jatuh tempo. */
    LocalDate getOldestDueDate();

    /**
     * {@code PENDING | PARTIAL | OVERDUE}. {@code PAID} TIDAK pernah muncul di sini:
     * barisnya lahir dari {@code GROUP BY} atas invoice beredar, jadi outlet lunas tidak
     * punya grup sama sekali.
     */
    String getStatus();
}
