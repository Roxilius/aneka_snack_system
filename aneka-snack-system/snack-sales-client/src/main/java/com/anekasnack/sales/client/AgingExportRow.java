package com.anekasnack.sales.client;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Satu baris Laporan Aging Piutang — piutang satu outlet beserta sebaran umurnya
 * (UC-O-26 §19, ember FR-AR-04).
 *
 * <p><b>Ini POSISI SAAT INI, bukan posisi pada tanggal pilihan.</b> Saldo historis tak bisa
 * direkonstruksi dari skema ini ({@code invoices.paid_amount} ditimpa setiap pembayaran),
 * jadi baris ini hanya punya satu arti yang jujur — lihat
 * {@link SalesExportClient#receivableAging}.</p>
 *
 * <p>Invarian yang dijaga query-nya: Σ keempat ember SELALU sama dengan
 * {@code outstandingAmount}. Perakit berkas boleh mencetak kelimanya berdampingan tanpa
 * menghitung ulang apa pun.</p>
 *
 * @param daysOverdue {@code null} bila BELUM jatuh tempo — bukan nol. Nol berarti jatuh tempo
 *                    TEPAT hari ini, dan kedua keadaan itu harus bisa dibedakan pembacanya.
 * @param status      {@code PENDING | PARTIAL | OVERDUE}.
 */
public record AgingExportRow(
        UUID outletId,
        int outstandingInvoiceCount,
        long outstandingAmount,
        LocalDate oldestDueDate,
        Integer daysOverdue,
        String status,
        long days0To30,
        long days31To60,
        long days61To90,
        long over90
) {
}
