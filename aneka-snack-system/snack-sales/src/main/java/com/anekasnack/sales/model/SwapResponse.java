package com.anekasnack.sales.model;

import com.anekasnack.stock.client.StockCondition;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response tukar barang (API_CONTRACT §11.5).
 *
 * <p><b>Tak ada satu pun angka uang di sini</b>, dan itu pernyataan, bukan kekurangan: swap
 * tidak mengubah tagihan apa pun. Layar yang memajang rupiah di dokumen ini akan membuat
 * penukaran barang rusak terbaca sebagai transaksi penjualan.</p>
 *
 * @param quotationDocNo nomor slip asal — ikut karena itulah yang DIBACAKAN sales kepada
 *                       pemilik toko; id-nya tak pernah disebut siapa pun. Alasan yang sama
 *                       dengan {@code invoiceDocNo} pada alokasi kuitansi.
 * @param createdTz      zona (id IANA) tempat dokumen dibuat; {@code createdAt} di atasnya
 *                       UTC. Klien menampilkan {@code createdAt} MEMAKAI zona ini.
 */
public record SwapResponse(
        UUID id,
        UUID quotationId,
        String quotationDocNo,
        UUID outletId,
        String outletName,
        UUID tripId,
        UUID activityId,
        String notes,
        LocalDateTime createdAt,
        String createdTz,
        List<Item> items,
        /** Foto bukti — selalu berisi minimal satu; wajib sejak endpointnya lahir. */
        List<String> photoUrls
) {

    /**
     * Baris tukar — satu produk, dua arah.
     *
     * @param returnedCondition kondisi barang yang MASUK van; yang keluar selalu
     *                          {@code GOOD}, jadi ia tidak perlu field sendiri.
     * @param productName       null bila produknya sudah dihapus dari katalog — barisnya
     *                          tetap dirender, yang hilang cuma labelnya (aturan yang sama
     *                          di slip, invoice, dan FOC).
     */
    public record Item(
            UUID productId, String productName, int qty, StockCondition returnedCondition) {
    }
}
