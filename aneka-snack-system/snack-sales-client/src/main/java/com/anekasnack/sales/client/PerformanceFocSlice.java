package com.anekasnack.sales.client;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu baris daftar FOC (pemberian barang gratis) pada halaman drill-down performa sales
 * (API_CONTRACT §2.2).
 *
 * <p><b>{@code totalValue} adalah NILAI barang, bukan pendapatan.</b> Ia tidak pernah
 * dijumlahkan ke {@code totalSales} di mana pun (§10.A.2) — barang gratis keluar dari stok
 * tanpa uang masuk. Daftar ini ada justru supaya angka {@code focValue} pada KPI bisa
 * ditelusuri sampai ke dokumennya: FOC adalah pos yang paling mudah disalahgunakan di
 * lapangan, dan KPI tanpa rinciannya hanya bisa dicurigai, tidak bisa diperiksa.</p>
 *
 * <p><b>{@code outletId} BOLEH null</b> (walk-in, DB_SCHEMA §3.7) dan nama outletnya
 * dilabeli pemanggil lewat {@code OutletClient} secara batch — aturan yang sama persis
 * dengan {@link PerformanceInvoiceSlice}.</p>
 *
 * <p><b>Tanpa foto</b> (K11). {@code sales.foc_photos} ada di skema, tetapi penyimpanan
 * berkasnya belum ada (TECH_DEBT T-13); membawa referensinya sekarang berarti menerbitkan
 * kontrak yang setiap nilainya menunjuk ke tempat yang tidak bisa dibuka. Halaman yang
 * memakainya MENYEBUTKAN bahwa foto belum tersedia, bukan diam.</p>
 *
 * @param id         id transaksi FOC.
 * @param docNo      nomor dokumen ({@code FC-MMyy-NNNNNN}) — yang dibaca manusia.
 * @param outletId   null berarti walk-in.
 * @param reason     nama konstanta {@code FocReason} apa adanya, mis. {@code "SAMPLE"} —
 *                   String, bukan enum, dengan alasan yang sama seperti {@code status} pada
 *                   {@link PerformanceInvoiceSlice}: enum milik modul sales tidak boleh
 *                   bocor ke pemanggilnya.
 * @param totalValue nilai barang yang diberikan, integer Rupiah.
 * @param givenAt    waktu pemberian dalam UTC sebagai {@link Instant}; lihat catatan
 *                   {@code issuedAt} pada {@link PerformanceInvoiceSlice}.
 * @param createdTz  zona (id IANA) tempat pemberian DICATAT (conventions.md §3.9) — daftar
 *                   ini memajang jamnya.
 */
public record PerformanceFocSlice(
        UUID id,
        String docNo,
        UUID outletId,
        String reason,
        long totalValue,
        Instant givenAt,
        String createdTz
) {
}
