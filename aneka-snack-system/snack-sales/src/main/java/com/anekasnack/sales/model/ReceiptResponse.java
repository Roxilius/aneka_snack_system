package com.anekasnack.sales.model;

import com.anekasnack.sales.entity.InvoiceStatus;
import com.anekasnack.sales.entity.ReceiptStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response kuitansi + alokasi per invoice + bukti transfer (API_CONTRACT §8.5–8.7).
 *
 * <p><b>{@code allocations} boleh berisi LEBIH DARI SATU baris</b>, dan itu bentuk yang
 * benar — bukan kelainan: sales menagih SEKALI di outlet yang punya beberapa tagihan
 * berjalan, lalu uangnya dibagi ke invoice tertua lebih dulu (FIFO, §8.5). Layar yang
 * hanya merender baris pertama menyembunyikan ke mana sisa uangnya pergi.</p>
 *
 * <p><b>{@code evidenceUrls} berisi URL saja, bukan objek bukti.</b> {@code evidence_type}
 * dan {@code uploaded_at} ada di tabelnya tetapi tidak dikeluarkan: keduanya belum punya
 * pembacanya, dan tipe bukti sekarang selalu {@code TRANSFER_PROOF} — kolom yang isinya
 * satu nilai untuk semua baris tidak menjelaskan apa pun di layar. Kuitansi TUNAI memang
 * tak punya bukti sama sekali, dan itu bukan data yang kurang lengkap: tidak ada yang bisa
 * difoto.</p>
 *
 * @param outletName null bila walk-in ATAU bila outletnya sudah dihapus — dokumennya tetap
 *                   terbaca, yang hilang hanya labelnya.
 * @param voidedByUserName terisi hanya pada kuitansi {@code VOID}. Yang dipajang namanya,
 *                   bukan id-nya: pertanyaan yang muncul saat melihat kuitansi batal adalah
 *                   "siapa yang membatalkan", dan id tak bisa dijawab tanpa panggilan kedua.
 * @param createdTz zona (id IANA) tempat penerimaan DICATAT; {@code receivedAt} di atasnya
 *                  UTC. Klien menampilkan {@code receivedAt} MEMAKAI zona ini, sehingga jam
 *                  di layar sama dengan jam pada kuitansi pelanggan. Zona PEMBUATAN, bukan
 *                  pembatalan — void bisa dilakukan owner dari tempat lain, jadi
 *                  {@code voidedAt} sengaja tidak punya zonanya sendiri.
 */
public record ReceiptResponse(
        UUID id,
        String docNo,
        UUID outletId,
        String outletName,
        /**
         * Trip yang menerima uang ini. Dikirim karena ia satu-satunya lingkup yang bisa
         * membaca kembali kuitansi WALK-IN, yang tidak punya outlet.
         *
         * <p><b>NULL sejak 15 Agu 2026</b> pada kuitansi KANTOR (§8.5a) — outlet
         * mentransfer ke rekening owner, jadi tak ada trip yang menerimanya. Layar tidak
         * boleh membaca null di sini sebagai data yang hilang; yang benar adalah tidak
         * menawarkan tautan ke trip. Kombinasi {@code tripId} null DAN {@code isWalkIn}
         * true mustahil: walk-in selalu terjadi di dalam trip.</p>
         */
        UUID tripId,
        /**
         * Kunjungan yang menaungi penerimaan ini (J12) — {@code null} pada kuitansi yang
         * dicatat lewat menu pembayaran di luar kunjungan, dan pada kuitansi KANTOR.
         *
         * <p>Dikirim karena perangkat sales memajang riwayat PER KUNJUNGAN: tanpa ini,
         * "apa yang terjadi saat saya di toko itu" hanya bisa dijawab dengan menebak dari
         * jam penerimaannya. Layar tidak boleh membaca null sebagai data yang hilang — yang
         * benar adalah tidak menempelkan kuitansi itu ke kunjungan mana pun.</p>
         */
        UUID activityId,
        boolean isWalkIn,
        long totalAmount,
        long cashAmount,
        long transferAmount,
        String transferRef,
        String notes,
        LocalDateTime receivedAt,
        UUID receivedByUserId,
        String receivedByUserName,
        ReceiptStatus status,
        LocalDateTime voidedAt,
        String voidedByUserName,
        String voidReason,
        List<Allocation> allocations,
        List<String> evidenceUrls,
        String createdTz
) {

    /**
     * Satu baris alokasi: kuitansi ini menutup invoice mana, sebesar berapa.
     *
     * @param invoiceStatus status invoice SETELAH alokasi ini diperhitungkan — dikirim
     *                      supaya layar tak perlu memanggil {@code /invoices} lagi hanya
     *                      untuk tahu apakah pembayaran itu melunasi atau menyisakan.
     */
    public record Allocation(
            UUID invoiceId, String invoiceDocNo, long allocatedAmount, InvoiceStatus invoiceStatus) {
    }
}
