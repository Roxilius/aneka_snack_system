package com.anekasnack.sales.client;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Satu baris sheet Data pada Laporan Penjualan (UC-O-26 §19).
 *
 * <p><b>{@code status} SELALU dibawa</b>, bahkan ketika saringan ekspornya hanya satu nilai:
 * berkas ini diserahkan ke pemeriksa pajak, dan total yang tidak menyebut status dokumennya
 * membuat penerima menjumlahkan invoice {@code VOID} bersama yang sah. Berupa String, bukan
 * enum, dengan alasan yang sama seperti {@link PerformanceInvoiceSlice}: {@code InvoiceStatus}
 * milik modul {@code snack-sales} dan tidak ada di classpath pemanggil.</p>
 *
 * <p><b>{@code outletId} BOLEH null</b> — penjualan walk-in tidak menunjuk outlet mana pun
 * (DB_SCHEMA §3.7). Perakit berkas melabelinya {@code "Walk-in"}, dan {@code "—"} untuk outlet
 * yang sudah dihapus.</p>
 *
 * @param outstandingAmount sisa tagihan, dibawa JADI alih-alih diserahkan ke perakit sebagai
 *                          pengurangan: kolom ini dijumlahkan pembacanya di Excel, dan angka
 *                          yang dihitung dua tempat berbeda adalah angka yang suatu hari
 *                          berselisih dengan rekapnya.
 * @param createdTz         zona (id IANA) tempat invoice dibuat — berkas memajang JAM, dan
 *                          tanpa zona invoice yang terbit di WITA/WIT tampil meleset dari
 *                          struk yang dipegang pelanggan (conventions.md §3.9).
 */
public record InvoiceExportRow(
        UUID id,
        String docNo,
        UUID outletId,
        UUID tripId,
        long totalAmount,
        long paidAmount,
        long outstandingAmount,
        String status,
        Instant issuedAt,
        LocalDate dueDate,
        UUID createdByUserId,
        String createdTz
) {
}
