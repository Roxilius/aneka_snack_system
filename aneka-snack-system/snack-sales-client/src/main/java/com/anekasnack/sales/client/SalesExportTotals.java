package com.anekasnack.sales.client;

/**
 * Rekap Laporan Penjualan atas SELURUH hasil saringan (UC-O-26 §19).
 *
 * <p>Dihitung DATABASE, bukan dijumlahkan dari baris yang terambil — alasan yang sama dengan
 * {@code ReceivableAgingTotals}: ekspor dibatasi {@code maxRows}, jadi menjumlahkan barisnya
 * akan melaporkan potongan pertama sebagai total, dan tak ada yang terlihat salah sebab
 * angkanya memang cocok dengan yang tercetak.</p>
 *
 * <p><b>Invoice {@code VOID} ikut atau tidak mengikuti saringan yang sama dengan daftarnya.</b>
 * Rekap yang penyaringnya berbeda dari daftar adalah cacat yang paling sulit terlihat: kedua
 * angka masuk akal sendiri-sendiri dan hanya selisihnya yang salah.</p>
 *
 * <p>SELALU satu nilai, termasuk saat saringannya tidak menyisakan satu dokumen pun — nolnya
 * datang dari {@code COALESCE}, sehingga perakit berkas tidak perlu menangani "tidak ada
 * baris" sebagai kasus terpisah (skenario E1).</p>
 */
public record SalesExportTotals(
        long invoiceCount,
        long totalInvoiced,
        long totalPaid,
        long totalOutstanding,
        long receiptCount,
        long totalCashReceived,
        long totalTransferReceived
) {
    public static SalesExportTotals empty() {
        return new SalesExportTotals(0, 0, 0, 0, 0, 0, 0);
    }
}
