package com.anekasnack.sales.client;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu baris kuitansi pada Laporan Penjualan (UC-O-26 §19).
 *
 * <p><b>Tunai dan transfer dibawa TERPISAH</b>, tidak dijumlahkan menjadi satu angka bersih:
 * yang dicari pembaca laporan justru pemecahannya — uang tunai yang harus disetor berbeda
 * urusannya dari transfer yang sudah masuk rekening, dan satu kolom "total" menghapus tepat
 * pembedaan yang membuat laporan ini dibuka.</p>
 *
 * <p><b>Kuitansi {@code VOID} ikut</b>, ditandai {@code status} + {@code voidedAt}. Uang yang
 * pernah dicatat lalu dibatalkan adalah kejadian yang harus bisa dijelaskan, bukan kejadian
 * yang dihapus dari laporan — alasan yang sama dengan invoice {@code VOID}.</p>
 */
public record ReceiptExportRow(
        UUID id,
        String docNo,
        UUID outletId,
        UUID tripId,
        long totalAmount,
        long cashAmount,
        long transferAmount,
        String transferRef,
        String status,
        Instant receivedAt,
        Instant voidedAt,
        UUID receivedByUserId,
        String createdTz
) {
}
