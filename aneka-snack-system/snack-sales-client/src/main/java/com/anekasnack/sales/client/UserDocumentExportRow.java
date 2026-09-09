package com.anekasnack.sales.client;

import java.time.Instant;
import java.util.UUID;

/**
 * Satu dokumen penjualan yang dibuat seorang pengguna — sisi TRANSAKSI Laporan Aktivitas
 * Operasional (UC-O-26 §19, FR-EXPORT-01c).
 *
 * <p><b>Bentuknya sengaja SERAGAM untuk tiga jenis dokumen</b> (invoice, kuitansi, FOC) supaya
 * ketiganya bisa berdiri di satu sheet yang terurut menurut waktu. Itulah pertanyaan yang
 * dijawab laporan aktivitas: "apa saja yang dikerjakan orang ini, berurutan" — bukan "berapa
 * invoicenya". Tiga sheet terpisah menuntut pembacanya menggabungkan sendiri tiga garis waktu,
 * pekerjaan yang justru diserahkan kepada berkas ini.</p>
 *
 * <p>Konsekuensi yang diterima sadar: {@code amount} berarti hal yang berbeda per jenis (nilai
 * invoice, uang diterima, nilai barang gratis), jadi perakit berkas WAJIB memajang kolom
 * {@code documentType} di sebelahnya dan TIDAK menjumlahkan kolomnya secara buta.</p>
 *
 * @param documentType {@code INVOICE | RECEIPT | FOC}.
 * @param status       status dokumennya apa adanya; {@code null} untuk jenis yang tak punya.
 */
public record UserDocumentExportRow(
        UUID id,
        String documentType,
        String docNo,
        UUID outletId,
        UUID tripId,
        long amount,
        String status,
        Instant occurredAt,
        String createdTz
) {
}
