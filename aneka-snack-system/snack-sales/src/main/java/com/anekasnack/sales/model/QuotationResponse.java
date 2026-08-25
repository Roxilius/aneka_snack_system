package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.QuotationStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response quotation (API_CONTRACT §8.1–8.3);
 * invoice = null pada mode konsinyasi (belum di-balance).
 *
 * @param createdTz zona (id IANA) tempat dokumen dibuat; {@code createdAt} di atasnya
 *                  UTC. Klien menampilkan {@code createdAt} MEMAKAI zona ini.
 */
public record QuotationResponse(
        UUID id,
        String docNo,
        UUID activityId,
        UUID outletId,
        UUID tripId,
        /**
         * POTRET pembeli saat dokumen terbit (22 Agu 2026) — pada walk-in ia identitas
         * satu-satunya, pada slip outlet ia salinan nama toko PADA SAAT transaksi.
         *
         * <p><b>Bukan nama yang BERLAKU sekarang.</b> Layar yang menampilkan outlet
         * membaca namanya dari pelabelan {@code OutletClient}; kolom ini dipakai justru
         * ketika pelabelan itu tak lagi bisa menjawab — outlet yang sudah di-soft-delete
         * atau berganti nama. Menampilkannya sebagai "nama outlet" akan memajang nama
         * lama sebagai data yang tampak sah.</p>
         */
        String customerName,
        String customerPhone,
        boolean isWalkIn,
        QuotationStatus status,
        boolean isReturned,
        long subtotal,
        String notes,
        LocalDateTime createdAt,
        List<Item> items,
        InvoiceSummary invoice,
        /**
         * Foto bukti barang yang diserahkan (24 Agu 2026) — daftar KOSONG bila memang tak
         * ada, tak pernah null.
         *
         * <p>Hanya URL-nya, tanpa id maupun caption, berbeda dari
         * {@code FocTransactionResponse.Photo}. Yang dilakukan pembacanya cuma menampilkan
         * gambarnya; id foto baru berguna bila ada endpoint yang menghapus atau memberi
         * keterangan per foto, dan tak satu pun dari keduanya ada.</p>
         */
        List<String> photoUrls,
        String createdTz
) {

    /**
     * Baris barang. Urutan field-nya menyamai {@code InvoiceResponse.Item} dan
     * {@code FocTransactionResponse.Item} — tiga dokumen yang barisnya dibaca berdampingan
     * di layar yang sama sebaiknya tidak menuntut tiga bentuk yang berbeda.
     *
     * <p><b>{@code productName} ditambahkan 14 Agu 2026.</b> Sebelumnya ia sengaja
     * dihilangkan beralasan "layar bisa membaca nama produknya dari baris invoice", dan
     * alasan itu keliru tepat pada dokumen yang paling membutuhkannya: quotation
     * KONSINYASI berstatus {@code PENDING} belum punya invoice sama sekali — invoice-nya
     * baru terbit lewat balance stock (§8.1). Tidak ada baris invoice untuk dibaca, jadi
     * layar hanya bisa memajang "5 × Rp 27.500". Padahal konsinyasi berarti barangnya
     * FISIK berada di outlet, dan "apa yang kita titipkan di sana" justru satu-satunya
     * pertanyaan yang dijawab dokumen itu.</p>
     *
     * @param productName null bila produknya sudah dihapus — barisnya tetap dirender,
     *                    yang hilang cuma labelnya (aturan yang sama di invoice &amp; FOC).
     */
    public record Item(
            UUID productId, String productName, int qty, long unitPrice, long subtotal) {
    }

    /** Ringkasan invoice hasil direct sale / balance stock. */
    public record InvoiceSummary(UUID id, String docNo, long totalAmount, InvoiceStatus status) {
    }
}
