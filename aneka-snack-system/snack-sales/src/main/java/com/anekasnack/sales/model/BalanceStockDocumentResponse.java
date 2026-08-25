package com.anekasnack.sales.model;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Satu DOKUMEN balance stock seperti yang dibaca layar riwayat (API_CONTRACT §9.2) — apa
 * yang dihitung ulang di rak toko pada satu kunjungan, untuk satu slip.
 *
 * <p><b>Dokumen, bukan baris.</b> Yang tersimpan di {@code sales.activity_stock_returns}
 * adalah satu baris per produk; yang dibaca orang adalah perhitungannya sebagai satu
 * kesatuan. Karena itu {@code notes} berdiri di sini, bukan di tiap {@code ReturnItem} —
 * catatan itu memang ditulis SEKALI untuk seluruh perhitungan lalu disalin ke setiap
 * barisnya oleh {@code BalanceStockServiceImpl}.</p>
 *
 * @param activityId             kunjungan tempat perhitungan ini dicatat.
 * @param quotationId            slip yang ditutupnya; {@code null} hanya untuk data lama
 *                               atau sisipan manual — satu-satunya penulis tabel selalu
 *                               mengisinya.
 * @param activityStockReturnIds pengenal dokumen: id seluruh barisnya, bentuk yang sama
 *                               dengan response {@code POST /balance-stock} (§9.1).
 *                               Dokumen ini memang tak punya id tunggal — yang ber-id
 *                               adalah barisnya, dan tabelnya tak punya kolom nomor
 *                               dokumen.
 * @param createdAt              UTC, saat baris PERTAMA dokumen ini tercatat.
 * @param createdTz              zona (id IANA) untuk menampilkan {@code createdAt},
 *                               DIWARISI dari slipnya — sama seperti invoice dan mutasi
 *                               stok yang lahir dari balance yang sama, dan dengan alasan
 *                               yang sama: dokumen ini bercerita tentang barang yang
 *                               dititipkan di hari itu. Tak pernah null.
 */
public record BalanceStockDocumentResponse(
        UUID activityId,
        UUID quotationId,
        List<UUID> activityStockReturnIds,
        String notes,
        LocalDateTime createdAt,
        String createdTz,
        List<ReturnItem> returnItems,
        /**
         * Foto bukti perhitungan (24 Agu 2026) — daftar KOSONG bila memang tak ada, tak
         * pernah null. Hanya URL-nya; alasannya sama dengan {@code QuotationResponse}.
         */
        List<String> photoUrls
) {

    /**
     * Hitungan satu produk. Urutan field-nya menyamai {@code returnItems} pada request
     * {@code POST /balance-stock} (§9.1) — yang dikirim dan yang dibaca kembali sebaiknya
     * tidak menuntut dua bentuk yang berbeda.
     *
     * <p><b>Baris ber-qty 0/0/0 adalah baris yang SAH dan wajib ditampilkan</b>: ia
     * pernyataan "produk ini sudah dihitung, ternyata laku habis". Menyembunyikannya
     * membuat produk yang terhitung habis tak bisa dibedakan dari produk yang tak pernah
     * dihitung — dan justru pembedaan itulah yang dicari saat outlet menyanggah
     * tagihannya.</p>
     *
     * @param productName {@code null} bila produknya sudah dihapus — barisnya tetap
     *                    dirender, yang hilang cuma labelnya (aturan yang sama di
     *                    quotation, invoice &amp; FOC).
     */
    public record ReturnItem(
            UUID productId, String productName, int qtyGood, int qtyObbf, int qtySpoiled) {
    }
}
