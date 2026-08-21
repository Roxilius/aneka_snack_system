package com.anekasnack.sales.client;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu baris daftar invoice pada halaman drill-down performa sales (API_CONTRACT §2.2).
 *
 * <p><b>{@code outletId} BOLEH null</b> — penjualan walk-in tidak menunjuk outlet mana pun
 * (DB_SCHEMA §3.7). Pemanggil WAJIB menyiapkan label untuk keadaan itu ({@code "Walk-in"}),
 * dan {@code "—"} untuk outlet yang sudah dihapus; aturan yang sama sudah dipakai kartu
 * "Transaksi Terakhir" ({@link RecentInvoiceSlice}, §14.1).</p>
 *
 * <p><b>Nama outlet sengaja tidak ikut di sini.</b> Ia milik modul master, dan pemanggil
 * melabelinya lewat {@code OutletClient} SEKALI untuk seluruh daftar — memasukkannya ke
 * slice ini berarti modul penjualan memanggil modul master per baris, N+1 lintas modul
 * yang justru dihindari kontrak ini (conventions.md §3.5).</p>
 *
 * <p><b>{@code status} berupa String, bukan enum.</b> {@code InvoiceStatus} adalah enum
 * milik modul {@code snack-sales} dan tidak ada di classpath pemanggil; membocorkannya ke
 * modul {@code -client} mengubah setiap penambahan status menjadi perubahan yang menyentuh
 * seluruh modul tetangga. Alasan yang sama dengan {@code roleName} pada
 * {@code UserClient.listActiveByRole}.</p>
 *
 * @param id         id invoice — pemanggil memakainya untuk menautkan baris ke halaman
 *                   dokumennya.
 * @param docNo      nomor dokumen ({@code IN-MMyy-NNNNNN}) — yang dibaca manusia, bukan id.
 * @param outletId   null berarti walk-in; lihat catatan di atas.
 * @param totalAmount nilai invoice, integer Rupiah.
 * @param paidAmount  yang sudah terbayar; selisihnya adalah sisa tagihan yang dipajang layar.
 * @param status     nama konstanta {@code InvoiceStatus} apa adanya, mis. {@code "UNPAID"}.
 * @param issuedAt   waktu terbit dalam UTC sebagai {@link Instant}, bukan
 *                   {@code LocalDateTime} seperti {@link RecentInvoiceSlice}. Kolomnya
 *                   memang {@code timestamp without time zone} berisi UTC (DB_SCHEMA §1),
 *                   dan itu hanya bisa dibaca benar oleh pihak yang tahu perjanjian tak
 *                   tertulis itu — {@code Instant} membawa momennya tanpa perjanjian apa
 *                   pun, sehingga kontrak ini tetap benar bila kelak dilewatkan batas
 *                   proses.
 * @param createdTz  zona (id IANA) tempat invoice DIBUAT (conventions.md §3.9). Ikut di
 *                   sini karena daftarnya memajang JAM: tanpa zona, invoice yang dibuat di
 *                   WITA/WIT tampil meleset dari struk yang dipegang pelanggan.
 */
public record PerformanceInvoiceSlice(
        UUID id,
        String docNo,
        UUID outletId,
        long totalAmount,
        long paidAmount,
        String status,
        Instant issuedAt,
        String createdTz
) {
}
