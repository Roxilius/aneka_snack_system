package com.anekasnack.stock.client;

/**
 * Rekap mutasi stok atas SELURUH hasil saringan (UC-O-26 §19).
 *
 * <p>Dihitung DATABASE, bukan dijumlahkan dari baris yang terambil: ekspor dibatasi
 * {@code maxRows}, jadi menjumlahkan barisnya melaporkan potongan pertama sebagai total —
 * dan angkanya akan cocok dengan yang tercetak, sehingga tak ada yang terlihat salah.</p>
 *
 * <p><b>Empat jenis mutasi dipisah, tidak dijumlahkan jadi satu angka bersih.</b> Masuk 100
 * dan keluar 100 menghasilkan nol, dan satu angka "0" pada periode yang justru paling sibuk
 * menyembunyikan tepat apa yang dicari pembacanya. Aturan yang sama dengan selisih cargo yang
 * tidak pernah disaling-hapuskan.</p>
 */
public record StockExportTotals(
        long movementCount,
        long qtyIn,
        long qtyOut,
        long qtyAdjustment,
        long qtyTransfer
) {
    public static StockExportTotals empty() {
        return new StockExportTotals(0, 0, 0, 0, 0);
    }
}
