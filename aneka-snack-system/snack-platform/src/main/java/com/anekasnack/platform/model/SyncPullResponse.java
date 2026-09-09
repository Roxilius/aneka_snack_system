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
        /**
         * Price code yang menghargai penjualan WALK-IN; {@code null} bila memang tak ada
         * (26 Agu 2026).
         *
         * <p><b>Kenapa ia ikut sebagai field akar dan bukan disimpulkan dari
         * {@link PriceCodeItem}.</b> Perangkat meresolusi harga SENDIRI saat offline
         * ({@code createPriceResolver} di {@code @anekasnack/calc}), dan resolver itu bertanya
         * memakai {@code priceCodeId}. Penanda price code walk-in di server adalah KODE-nya,
         * dan kode tidak ikut terkirim di sini — jadi tanpa field ini perangkat memegang
         * harganya tetapi tidak tahu yang mana miliknya, dan penjualan di van jatuh ke harga
         * dasar tepat ketika sinyalnya hilang.</p>
         *
         * <p>Isinya SELALU ikut di {@code priceCodeItems}, bahkan bila tak satu pun outlet
         * sales ini memakainya — kebalikan dari pagar (a) §15.1, dan itu disengaja: yang
         * dikirim bukan struktur harga golongan pelanggan yang tak dikunjunginya, melainkan
         * harga yang memang akan ia pakai sendiri hari itu.</p>
         *
         * <p>{@code null} bukan kegagalan: owner boleh menghapus atau menonaktifkan price code
         * itu, dan perangkat menerjemahkannya sebagai "pakai harga dasar" — jawaban yang sama
         * dengan yang diberikan server.</p>
         */
        UUID walkInPriceCodeId,
        /**
         * Seluruh provinsi aktif — bahan isian WAJIB pada form outlet baru (UC-S-05,
         * ditambahkan 2 Sep 2026).
         *
         * <p><b>Kenapa ia ikut muatan sinkron dan bukan endpoint tersendiri.</b>
         * {@code province_id} NOT NULL di master maupun di cache SQLite, sementara form itu
         * dipakai justru di daerah tanpa jaringan — kedai yang belum terdaftar ada di sana,
         * bukan di kota. Daftar yang hanya bisa diambil saat online membuat satu-satunya
         * isian yang tak bisa ditebak sales menjadi isian yang mengunci seluruh formnya.</p>
         *
         * <p>38 baris yang bertambah dalam hitungan dekade: lebih kecil daripada satu foto
         * bukti, dan tidak berlingkup sales mana pun — jadi ia dikirim UTUH, tanpa paginasi
         * dan tanpa penyaring.</p>
         */
        List<ProvinceItem> provinces,
        /**
         * Golongan harga aktif beserta NAMANYA — pilihan opsional pada form outlet baru.
         *
         * <p><b>Namanya sengaja bukan {@code priceCodes}.</b> {@link #priceCodeItems} di
         * atas adalah daftar HARGA yang sudah diratakan per (golongan, produk); yang ini
         * daftar LABEL untuk dipilih orang. Dua field bernama mirip di satu payload pasti
         * tertukar suatu hari, dan yang tertukar di sini adalah harga.</p>
         *
         * <p><b>Ini bukan pelonggaran izin {@code price_code:read}.</b> Sales tetap tak
         * boleh memanggil {@code GET /price-codes}; yang berubah hanya muatan sinkron yang
         * lingkupnya ditetapkan server. Konsekuensinya diterima sadar: sales kini melihat
         * nama seluruh golongan harga, meski tetap tidak melihat isinya.</p>
         */
        List<PriceCodeOption> priceCodeOptions,
        ActiveTripItem activeTrip,
        List<InvoiceItem> outstandingInvoices,
        List<ReceivableItem> receivables,
        /**
         * Dokumen kunjungan trip BERJALAN — slip (termasuk yang sudah diretur) dan
         * balance-nya. Ditambahkan 23 Agu 2026.
         *
         * <p><b>Kenapa muatan ini ada.</b> Aplikasi mobile memajang riwayat PER KUNJUNGAN.
         * Sebelum ini, satu-satunya sumbernya adalah cache perangkat yang sedang dipakai —
         * muatan sync lama hanya membawa slip yang masih TERBUKA, dan dokumen balance tak
         * punya tabel cache sama sekali. Akibatnya riwayat hidup hanya di perangkat yang
         * mencatatnya dan hilang permanen begitu sales ganti HP, memasang ulang aplikasi,
         * atau menekan "Hapus data lokal" — termasuk saat dibutuhkan menjawab sanggahan
         * outlet atas tagihannya.</p>
         *
         * <p>Slip yang ikut BUKAN hanya milik trip ini: balance trip berjalan menutup slip
         * yang lahir pada trip SEBELUMNYA, dan itu bentuk normalnya. Alasan lengkapnya di
         * {@code VisitDocumentSlice}.</p>
         *
         * <p>Tak pernah null; trip yang belum menyerahkan apa pun dijawab daftar kosong.</p>
         */
        VisitDocuments visitDocuments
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
     * Provinsi — id dan nama saja.
     *
     * <p>{@code code} tidak ikut: layar mobile memilih provinsi lewat namanya, dan field
     * yang dikirim tanpa ada yang membacanya hanya memperbesar paket di jaringan lapangan.</p>
     */
    public record ProvinceItem(UUID id, String name) {
    }

    /**
     * Golongan harga sebagai PILIHAN — id, kode, nama. Tanpa isinya.
     *
     * <p>Sales memilih golongan dengan menyebut keduanya ("A — Harga Grosir"), sama seperti
     * owner di layar web: kode saja terlalu pendek untuk dikenali, nama saja membuat dua
     * golongan bernama mirip tak terbedakan.</p>
     */
    public record PriceCodeOption(UUID id, String code, String name) {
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

    /**
     * Slip, balance, kuitansi, barang gratis, & tukar barang trip berjalan — bentuk cache-nya,
     * bukan bentuk dokumennya di server.
     */
    public record VisitDocuments(List<VisitQuotation> quotations, List<VisitBalance> balances,
                                 List<VisitReceipt> receipts, List<VisitFoc> foc,
                                 List<VisitSwap> swaps) {
    }

    /**
     * Slip, TERMASUK yang sudah diretur — berbeda dari muatan lama yang hanya membawa yang
     * terbuka. Yang terbuka menjawab "apa yang masih tertinggal di toko"; yang ini menjawab
     * "apa yang terjadi di kunjungan itu", dan slip tertutup justru bagian terbesarnya.
     */
    public record VisitQuotation(
            UUID id, String docNo, UUID activityId, UUID outletId, UUID tripId,
            /**
             * Tagihan yang lahir dari slip ini; {@code null} pada konsinyasi yang belum
             * di-balance (26 Agu 2026). Dipakai pembayaran WALK-IN untuk menemukan tagihan
             * penjualan ITU — tagihan walk-in ber-{@code outletId} null, jadi tak ada sisi
             * kedua yang bisa mencocokkannya.
             */
            UUID invoiceId,
            String status, boolean isReturned, long subtotal, String notes,
            LocalDateTime createdAt, String createdTz, List<VisitLine> items,
            List<String> photoUrls) {
    }

    /**
     * Balance, dikelompokkan per {@code (activityId, quotationId)}.
     *
     * <p>Baris ber-qty {@code 0/0/0} IKUT: ia pernyataan "produk ini sudah dihitung, ternyata
     * laku habis" — berbeda dari produk yang tak pernah dihitung.</p>
     */
    public record VisitBalance(
            UUID activityId, UUID quotationId, String notes, LocalDateTime createdAt,
            String createdTz, List<VisitReturnLine> returnItems, List<String> photoUrls) {
    }

    /**
     * Barang gratis yang diserahkan pada trip ini (24 Agu 2026), termasuk yang walk-in.
     *
     * <p><b>Kenapa ia ikut muatan sinkron</b> padahal FOC tak bernilai uang bagi siapa pun:
     * alasannya sama dengan slip, balance, dan kuitansi — riwayat kunjungan di perangkat harus
     * selamat dari ganti HP. Yang hilang bila ia absen bukan angka melainkan JAWABAN: pemilik
     * toko yang bertanya "contoh yang kemarin itu berapa" tak bisa dijawab dari layar mana
     * pun, dan pemberian kedua atas hal yang sama tak punya penahan.</p>
     *
     * <p>{@code totalValue} adalah nilai INFORMASI, bukan pendapatan (§8.4b, §14.1). Layar
     * mobile memang tidak memajangnya sama sekali (keputusan pemilik proyek); ia dikirim
     * supaya jalur baca yang lain tidak perlu menghitungnya ulang dari harga katalog hari ini
     * — harga dasar berubah, dan dokumen yang sudah terbit tidak.</p>
     *
     * <p>{@code outletId} null pada FOC walk-in (dipaksa CHECK {@code foc_walk_in_or_outlet});
     * {@code activityId} boleh null selama kunjungan walk-in implisit belum ada.</p>
     */
    public record VisitFoc(
            UUID id, String docNo, UUID activityId, UUID outletId, UUID tripId,
            boolean isWalkIn, String reason, long totalValue, String notes,
            LocalDateTime givenAt, String createdTz, List<VisitLine> items,
            List<String> photoUrls) {
    }

    /**
     * Tukar barang trip ini (29 Agu 2026) — nol uang, invoice asal tak berubah.
     *
     * <p><b>Kenapa ia ikut muatan sinkron</b> padahal tak menggeser satu rupiah pun: alasannya
     * sama dengan keempat dokumen di atas — riwayat kunjungan di perangkat harus selamat dari
     * ganti HP. Yang hilang bila ia absen bukan angka melainkan BUKTI: pemilik toko yang
     * bertanya "yang rusak minggu lalu jadi diganti tidak" hanya bisa dijawab dari perangkat
     * yang kebetulan mencatatnya, dan fotonya ikut hilang bersamanya.</p>
     *
     * <p><b>Tak ada field keadaan.</b> Swap tuntas pada saat ia dibuat, jadi tidak ada "belum
     * tuntas" yang bisa disaring perangkat.</p>
     */
    public record VisitSwap(
            UUID id, UUID quotationId, String quotationDocNo, UUID activityId, UUID outletId,
            UUID tripId, String notes, LocalDateTime createdAt, String createdTz,
            List<VisitSwapLine> items, List<String> photoUrls) {
    }

    /**
     * Baris tukar: satu produk, dua arah.
     *
     * <p>{@code returnedCondition} adalah kondisi barang yang MASUK van; yang keluar selalu
     * {@code GOOD}, jadi ia tak perlu field sendiri.</p>
     */
    public record VisitSwapLine(UUID productId, int qty, String returnedCondition) {
    }

    /** Baris slip. Harga adalah SNAPSHOT saat dokumen terbit, bukan harga hari ini. */
    public record VisitLine(UUID productId, int qty, long unitPrice, long subtotal) {
    }

    /** Baris balance, per kondisi. */
    public record VisitReturnLine(UUID productId, int qtyGood, int qtyObbf, int qtySpoiled) {
    }

    /**
     * Kuitansi LAPANGAN trip ini (24 Agu 2026) — termasuk yang sudah di-{@code VOID}.
     *
     * <p>Yang batal ikut karena perangkat harus bisa BERHENTI mengaku sebuah tagihan sudah
     * dibayar; kuitansi batal yang dihilangkan dari muatan meninggalkan perangkat dengan
     * keadaan lama tanpa satu pun tanda bahwa keadaan itu sudah dicabut.</p>
     *
     * <p>{@code activityId} boleh null — kuitansi yang dicatat lewat menu pembayaran di luar
     * kunjungan. Kuitansi KANTOR tak pernah muncul di sini sama sekali: ia tak punya trip.</p>
     */
    public record VisitReceipt(
            UUID id, String docNo, UUID activityId, UUID outletId, UUID tripId,
            long totalAmount, long cashAmount, long transferAmount, String transferRef,
            String notes, LocalDateTime receivedAt, String createdTz, String status,
            List<VisitAllocation> allocations, List<String> evidenceUrls) {
    }

    /**
     * Ke mana uang sebuah kuitansi pergi — dikirim, bukan disimpulkan perangkat.
     *
     * <p>Satu kuitansi bisa menutup beberapa tagihan (FIFO tertua lebih dulu), dan perangkat
     * yang membagi sendiri totalnya akan menghasilkan pembagian yang berbeda dari catatan
     * kantor — pada dokumen yang justru dibacakan ke pemilik toko.</p>
     *
     * <p><b>{@code invoiceDocNo} ikut sejak 25 Agu 2026.</b> Tanpanya riwayat pembayaran di
     * perangkat cuma bisa menulis "Tagihan belum bernomor" untuk kuitansi yang justru SUDAH
     * tersinkron. Menebaknya dari cache tagihan tak bisa: yang sudah LUNAS berhenti ikut
     * {@code outstandingInvoices}, dan justru tagihan lunas itulah yang paling sering muncul
     * di riwayat pembayaran. {@code null} bila tagihannya sudah tak ada — nomor karangan akan
     * dibacakan sales ke pemilik toko lalu tidak cocok dengan apa pun di kantor.</p>
     */
    public record VisitAllocation(UUID invoiceId, String invoiceDocNo, long allocatedAmount) {
    }
}
