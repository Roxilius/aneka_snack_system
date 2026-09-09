package com.anekasnack.sales.repository;

/**
 * Rekap penerimaan untuk ekspor Laporan Penjualan (constructor expression JPQL, UC-O-26 §19).
 *
 * <p>Tunai dan transfer dipisah, tidak dijumlahkan jadi satu angka: uang tunai yang harus
 * disetor berbeda urusannya dari transfer yang sudah masuk rekening, dan satu kolom "total"
 * menghapus tepat pembedaan yang membuat laporan ini dibuka.</p>
 *
 * <p>Hanya kuitansi {@code ACTIVE} yang ikut — lihat catatan di
 * {@code ReceiptRepository.sumForExport}.</p>
 */
public record ReceiptExportTotal(long receiptCount, long totalCash, long totalTransfer) {
}
