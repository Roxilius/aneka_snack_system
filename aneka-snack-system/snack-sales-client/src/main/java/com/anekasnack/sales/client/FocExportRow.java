package com.anekasnack.sales.client;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu baris Laporan FOC (UC-O-26 §19).
 *
 * <p><b>FOC yang DIBATALKAN ikut</b>, ditandai {@code canceledAt} non-null. Ia menyimpang dari
 * {@code GET /foc-transactions} yang melayani layar owner dan membuang baris batal; bedanya
 * disengaja, sebab layar menjawab "apa yang berlaku sekarang" sedangkan berkas ini menjawab
 * "apa yang pernah terjadi" — dan nomor dokumen yang bolong harus bisa dijelaskan ke pemeriksa.
 * Perakit berkas WAJIB memajang kolomnya; baris batal yang tak bertanda akan dijumlahkan
 * pembacanya sebagai barang yang benar-benar diberikan.</p>
 *
 * <p>{@code outletId} boleh null (walk-in) dengan aturan yang sama seperti
 * {@link InvoiceExportRow}. {@code reason} berupa String — {@code FocReason} milik modul
 * {@code snack-sales} dan tidak ada di classpath pemanggil.</p>
 */
public record FocExportRow(
        UUID id,
        String docNo,
        UUID outletId,
        UUID tripId,
        String recipientName,
        String reason,
        long totalValue,
        String notes,
        Instant givenAt,
        Instant canceledAt,
        UUID givenByUserId,
        String createdTz
) {
}
