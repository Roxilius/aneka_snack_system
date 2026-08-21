package com.anekasnack.platform.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Response {@code GET /sync/pull} — paket data offline untuk mobile
 * (API_CONTRACT §15.1, UC-S-02).
 *
 * <p>Endpoint agregator lintas modul; datanya diambil lewat interface {@code -client}
 * tiap domain, sehingga bentuk item di sini SENGAJA berdiri sendiri (duplikasi minimal)
 * dan tidak meng-import model modul lain (PDD §2.4.2).</p>
 *
 * <p><b>Seluruh koleksi adalah POTRET pada satu {@code syncedAt} yang sama.</b> Itulah
 * alasan pull dibuat agregat alih-alih tujuh panggilan: tujuh potret berwaktu berbeda
 * bisa saling merujuk pada sesuatu yang belum (atau tidak lagi) ada — sebuah invoice yang
 * menunjuk outlet yang tak ikut terunduh menghasilkan tagihan tanpa nama di layar
 * piutang offline.</p>
 *
 * <h2>Dua hal yang PERNAH ada di sini dan sengaja dibuang</h2>
 * <ul>
 *   <li><b>{@code customerCreditBalances}</b> — saldo kredit outlet DICABUT 14 Agu 2026
 *       bersama seluruh fitur refund ber-metode {@code CREDIT} (V011 §3.9). Kolom cache
 *       yang tidak punya satu pun penulis bukan kolom kosong: {@code netReceivable} dulu
 *       MENGURANGKANNYA dari tunggakan, sehingga angka yang dibacakan sales di depan
 *       pemilik toko lebih kecil daripada yang sebenarnya ditagih. {@code creditBalance}
 *       dan {@code netReceivable} ikut dibuang dari {@link ReceivableItem} karena alasan
 *       yang sama.</li>
 *   <li><b>{@code outletProductPrices}</b> (harga sudah diratakan per outlet×produk) —
 *       diganti {@link PriceCodeItem} + {@code priceCodeId} pada {@link OutletItem}.
 *       Bentuk rata berukuran (jumlah outlet × jumlah produk): ribuan baris pada setiap
 *       sinkron, di jaringan lapangan yang justru menjadi alasan sinkron dibuat satu
 *       panggilan. Bentuk price code berukuran puluhan, sebab harga memang ditetapkan
 *       per GOLONGAN pelanggan, bukan per toko (§4.6).</li>
 * </ul>
 *
 * @param syncedAt momen potret ini diambil — jam dinding UTC (DB_SCHEMA §1), bukan waktu
 *                 perangkat. Klien menyimpannya lalu mengirimkannya kembali sebagai
 *                 {@code ?since=} pada sinkron berikutnya.
 */
public record SyncPullResponse(
        LocalDateTime syncedAt,
        List<ProductItem> products,
        List<OutletItem> outletsAssigned,
        List<PriceCodeItem> priceCodeItems,
        ActiveTripItem activeTrip,
        List<InvoiceItem> outstandingInvoices,
        List<ReceivableItem> receivables
) {

    /** Katalog yang boleh dijual. Hanya produk AKTIF yang ikut. */
    public record ProductItem(
            UUID id, String sku, String name, UUID categoryId,
            long basePrice, String unit, boolean isActive,
            int lowStockThreshold) {
    }

    /**
     * {@code provinceName} ikut didenormalisasi ke cache mobile: sales membaca alamat
     * outlet saat offline, dan menyinkronkan tabel provinsi terpisah demi satu label
     * bukan biaya yang dibayar apa pun.
     *
     * <p>{@code priceCodeId} adalah ID TELANJANG — tanpa kode, nama, maupun keterangan
     * golongan harganya. Sales tidak memegang {@code price_code:read} (V003, UC-S-01 Alt
     * Flow B); yang dibutuhkan aplikasi hanya kunci untuk memasangkan outlet ini dengan
     * {@link PriceCodeItem} yang relevan. {@code null} berarti outlet memakai
     * {@code basePrice} untuk SELURUH produk (§4.6 aturan 3), bukan berarti gagal
     * dibaca.</p>
     */
    /**
     * @param contactPhone nomor yang bisa dihubungi sales dari lapangan — ikut sejak
     *                     16 Agu 2026 untuk aksi "telepon" pada daftar rencana kunjungan.
     *                     Boleh {@code null}: kolomnya memang opsional di master, dan
     *                     layar yang menerima null MENONAKTIFKAN aksinya alih-alih
     *                     menawarkan panggilan ke nomor kosong.
     */
    public record OutletItem(
            UUID id, String code, String name, String address, String city,
            UUID provinceId, String provinceName,
            BigDecimal latitude, BigDecimal longitude, String status,
            UUID priceCodeId, String contactPhone) {
    }

    /**
     * Satu harga produk di dalam sebuah price code.
     *
     * <p><b>Baris yang ABSEN punya arti dan tidak boleh ditambal.</b> Produk yang tidak
     * punya baris di price code-nya memakai {@code basePrice} (§4.6 aturan 2); isi price
     * code memang boleh sebagian. Mengirim baris "harga dasar" buatan untuk menutup
     * lubangnya akan menghapus satu-satunya tanda bahwa produk itu tidak diberi harga
     * khusus — dan tanda itulah yang membuat perubahan harga dasar kelak ikut terasa di
     * outlet yang bersangkutan.</p>
     *
     * <p>Hanya price code yang BENAR-BENAR DIPAKAI {@code outletsAssigned} yang ikut
     * terkirim. Mengirim seluruh price code berarti membocorkan struktur harga pelanggan
     * lain ke perangkat yang tidak berhak membacanya.</p>
     */
    public record PriceCodeItem(UUID priceCodeId, UUID productId, long price) {
    }

    /**
     * Trip yang sedang DIJALANI sales pemilik token — {@code null} bila ia sedang di
     * antara dua trip. Itu keadaan NORMAL, bukan 404.
     *
     * <p>{@code outletsInRoute} TERURUT menurut {@code sequenceOrder}: urutan itulah yang
     * membedakannya dari sekadar kumpulan outlet, dan tanpa urutan "perhentian ke-3 dari
     * 8" mustahil dihitung di perangkat.</p>
     */
    public record ActiveTripItem(UUID id, UUID routeId, List<UUID> outletsInRoute) {
    }

    /**
     * Invoice yang masih beredar ({@code UNPAID}/{@code PARTIAL}) pada trip-trip milik
     * sales ini. {@code VOID} tidak pernah ikut — invoice batal bukan tagihan; {@code PAID}
     * juga tidak — sisanya nol, dan ia hanya memperbesar paket tanpa menambah pekerjaan.
     *
     * <p>{@code outstandingAmount} DIHITUNG SERVER ({@code totalAmount − paidAmount}),
     * bukan diserahkan ke perangkat: ia definisi milik modul penjualan, dan dua tempat
     * yang menghitungnya bisa menyimpang tanpa ada yang terlihat salah.</p>
     *
     * <p>{@code createdTz} ikut supaya struk yang dibuka ulang di ponsel menyebut jam yang
     * sama dengan yang dulu tercetak untuk pelanggan — {@code issuedAt} sendiri UTC.
     * {@code outletId} {@code null} untuk penjualan WALK-IN; {@code dueDate} {@code null}
     * untuk tunai, dan itu BUKAN berarti jatuh tempo hari ini.</p>
     *
     * <p><b>{@code outletName} dan {@code items} adalah SNAPSHOT, dan keduanya bukan
     * kenyamanan.</b> Nama outlet ikut karena {@code outletId} saja tidak cukup: outlet
     * yang kelak dihapus lenyap dari {@code outletsAssigned}, dan tagihannya akan terpajang
     * di layar piutang offline sebagai baris tanpa nama — pekerjaan penagihan yang tak bisa
     * dikenali dari layar mana pun. {@code items} ikut karena harga di dalamnya adalah
     * harga SAAT DOKUMEN TERBIT: perangkat yang mencocokkan ulang {@code productId} dengan
     * katalognya akan mencetak harga hari ini pada struk minggu lalu, dan selisih itu tidak
     * pernah muncul sebagai galat — hanya sebagai pelanggan yang protes. Bentuknya mengikuti
     * {@code InvoiceResponse} (§8.4) apa adanya, supaya klien tidak memelihara dua pembaca
     * yang mirip untuk dokumen yang sama.</p>
     */
    public record InvoiceItem(
            UUID id, String docNo, UUID tripId, UUID outletId, String outletName,
            long totalAmount, long paidAmount, long outstandingAmount,
            String status, LocalDateTime issuedAt, LocalDate dueDate,
            List<Item> items, String createdTz) {

        /**
         * Satu baris invoice. {@code productName} {@code null} bila produknya sudah
         * dihapus dari katalog — barisnya tetap ada, sebab dokumen yang sudah terbit
         * tidak berubah hanya karena katalognya berubah. {@code subtotal} dihitung
         * DATABASE (kolom {@code GENERATED ALWAYS}), bukan dikalikan ulang di klien.
         */
        public record Item(
                UUID productId, String productName, int qty, long unitPrice, long subtotal) {
        }
    }

    /**
     * Rekap piutang per outlet. Outlet yang LUNAS tidak muncul sama sekali — daftar ini
     * daftar PEKERJAAN, bukan daftar entitas.
     *
     * <p>{@code status} ({@code PENDING | PARTIAL | OVERDUE}) ditetapkan SERVER, bukan
     * diturunkan perangkat dari {@code oldestDueDate}: jam perangkat lapangan bisa meleset
     * atau sengaja diubah, dan yang memutuskan sebuah tagihan menunggak adalah server
     * (ambang 30 hari, §13.1).</p>
     */
    public record ReceivableItem(
            UUID outletId, int outstandingInvoiceCount, long outstandingAmount,
            LocalDate oldestDueDate, String status) {
    }
}
