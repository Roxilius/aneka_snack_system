package com.anekasnack.reporting.model;

import java.util.List;
import java.util.UUID;

/**
 * Saringan sebuah job ekspor di luar periodenya (UC-O-26 §19).
 *
 * <p>Record inilah yang di-serialize Jackson ke kolom {@code filters_json} dan di-deserialize
 * poller saat mengerjakannya. Satu kolom JSONB, bukan delapan kolom yang tujuh di antaranya
 * selalu null: tiap jenis laporan memakai saringan yang berbeda-beda, dan tabel yang punya
 * kolom untuk semuanya akan bertambah kolom setiap kali satu jenis laporan menerima saringan
 * baru.</p>
 *
 * <p><b>Seluruh field nullable, dan {@code null} BERARTI "tanpa saringan itu".</b> Perakit
 * berkas meneruskannya apa adanya ke {@code *ExportClient}, yang seluruh method-nya sudah
 * memperlakukan null sebagai "semua" — jadi tak ada satu pun tempat yang perlu menerjemahkan
 * ketiadaan menjadi nilai baku.</p>
 *
 * <p><b>{@code invoiceStatuses} kosong juga berarti SEMUA</b>, {@code VOID} termasuk. Laporan
 * penjualan yang membuang dokumen batal tak bisa menjelaskan nomor dokumen yang bolong, dan
 * itulah yang paling ditanyakan pemeriksa pajak.</p>
 */
public record ReportExportFilters(
        UUID outletId,
        UUID salesUserId,
        UUID productId,
        UUID categoryId,
        UUID locationId,
        String movementType,
        String focReason,
        List<String> invoiceStatuses) {

    /** Job tanpa satu pun saringan — dipakai saat {@code filters_json} kosong atau rusak. */
    public static ReportExportFilters none() {
        return new ReportExportFilters(null, null, null, null, null, null, null, null);
    }
}
