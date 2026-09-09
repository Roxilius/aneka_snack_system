package com.anekasnack.sales.client;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Dokumen kunjungan sebuah trip — bahan {@code GET /sync/pull} (§15.1), ditambahkan
 * 23 Agu 2026.
 *
 * <p><b>Kenapa ia perlu ada.</b> Aplikasi mobile memajang riwayat PER KUNJUNGAN: sales
 * membuka kembali kunjungan kemarin dan melihat langkah-langkahnya beserta dokumennya.
 * Sebelum ini, satu-satunya sumbernya adalah cache perangkat yang sedang dipakai —
 * {@code /sync/pull} hanya membawa slip yang masih TERBUKA, dan dokumen balance tak punya
 * tabel cache sama sekali. Akibatnya riwayat hidup hanya di perangkat yang mencatatnya, dan
 * hilang permanen begitu sales ganti HP atau menghapus data lokal.</p>
 *
 * <p><b>Slip yang ikut BUKAN hanya milik trip ini.</b> Balance yang dikerjakan pada trip
 * berjalan menutup slip konsinyasi yang lahir pada trip SEBELUMNYA — itu memang bentuk
 * normalnya, sebab titipan dihitung pada kunjungan berikutnya. Membatasi muatan pada slip
 * bertrip-sama akan membuat baris balance menyebut slip yang tak ada di perangkat, dan layar
 * hanya bisa menulis "slip yang tidak diketahui" tepat pada dokumen yang paling perlu
 * ditelusuri saat outlet menyanggah tagihannya.</p>
 *
 * <p><b>Tidak seluruh isinya dikirim ke perangkat.</b> Muatan ini melayani DUA pembaca sejak
 * 1 Sep 2026: {@code GET /sync/pull} dan monitor trip owner (§14.6). {@code invoices} lahir
 * untuk yang kedua, dan {@code SyncServiceImpl} memang tidak menyalinnya ke
 * {@code SyncPullResponse} — tagihan yang dibutuhkan perangkat sudah punya muatannya sendiri
 * ({@code outstandingInvoices}), yang bentuknya lain sebab pekerjaannya lain: menagih, bukan
 * mengingat. Menambah larik di sini karena itu tidak mengubah satu byte pun paket sinkron.</p>
 *
 * <p><b>Semuanya SNAPSHOT.</b> Harga di {@code items} adalah harga saat dokumen terbit;
 * perangkat yang mencocokkan ulang {@code productId} dengan katalognya akan mencetak harga
 * hari ini pada dokumen bulan lalu — alasan yang sama sudah ditulis di
 * {@link OutstandingInvoiceSlice}.</p>
 */
public record VisitDocumentSlice(
        List<QuotationSlice> quotations,
        List<InvoiceSlice> invoices,
        List<BalanceSlice> balances,
        List<ReceiptSlice> receipts,
        List<FocSlice> foc,
        List<SwapSlice> swaps
) {

    /** Tak ada dokumen kunjungan sama sekali — trip yang belum menyerahkan apa pun. */
    public static VisitDocumentSlice empty() {
        return new VisitDocumentSlice(List.of(), List.of(), List.of(), List.of(), List.of(),
                List.of());
    }

    /**
     * Tagihan yang TERBIT di trip ini — ditambahkan 1 Sep 2026 bersama monitor trip
     * (UC-O-18b §14.6).
     *
     * <p><b>Kenapa ia menumpang muatan ini alih-alih punya jalur baca sendiri.</b> Sebelum ini
     * satu-satunya cara membaca tagihan per-trip adalah
     * {@link SalesTripClient#outstandingInvoicesByTrips(java.util.Collection)}, yang sengaja
     * hanya memuat yang BELUM LUNAS — muatan penagihan, bukan muatan riwayat. Menambah jalur
     * baca KEDUA untuk dokumen trip yang sama berarti dua definisi "tagihan trip ini" yang
     * akan menyimpang begitu salah satunya berubah aturan, dan yang menyimpang adalah UANG.
     * Perakitnya pun sudah memegang {@code InvoiceRepository} untuk menautkan slip→tagihan,
     * jadi bahannya memang sudah ada di tangan.</p>
     *
     * <p><b>Yang {@code PAID} IKUT — justru itu sebabnya ia ada.</b> Lini masa monitor
     * menjawab "apa yang terjadi di perjalanan ini", dan tagihan yang menghilang dari daftar
     * tepat pada saat ia DIBAYAR menghapus kejadian yang paling ingin dilihat owner: uangnya
     * masuk, dokumennya lenyap, dan tak ada satu pun tanda bahwa ada yang hilang.</p>
     *
     * <p><b>Yang {@code VOID} TIDAK ikut</b> — aturan yang sama dengan
     * {@code InvoiceRepository.sumBetween}, {@code SalesDashboardClient}, dan
     * {@code SalesPerformanceClient}: tagihan yang dibatalkan bukan tagihan, dan
     * menyertakannya membuat lini masa memajang uang yang tidak pernah ada. Konsistensinya
     * yang menentukan — satu muatan yang memasukkan {@code VOID} sementara seluruh angka di
     * layar yang sama membuangnya akan membuat daftar dan totalnya tak pernah cocok.</p>
     *
     * <p>Bentuknya sengaja RAMPING dan tidak menirukan {@link OutstandingInvoiceSlice}: tanpa
     * baris item, tanpa {@code paidAmount}, tanpa {@code dueDate}. Yang dilayani di sini
     * adalah lini masa — sebuah entri yang menyebut dokumen apa, bernomor berapa, senilai
     * berapa, dan kapan. Baris item dibutuhkan untuk MENAGIH dan MENCETAK, dan keduanya sudah
     * punya muatannya sendiri; menyalinnya ke sini hanya memperbesar paket yang ikut terkirim
     * ke perangkat lapangan setiap sinkron.</p>
     *
     * @param activityId kunjungan penerbitnya; {@code null} pada tagihan yang lahir di luar
     *                   kunjungan. Kolomnya sendiri lahir bersama pembatalan kunjungan
     *                   (§7.4) — sesudah balance, slip konsinyasi dan slip direct sale
     *                   sama-sama {@code SUCCESS}, sehingga "siapa yang menerbitkan tagihan
     *                   ini" lenyap tanpa kolom itu.
     * @param outletId   {@code null} untuk penjualan WALK-IN (UC-S-15) — bukan data rusak.
     * @param issuedAt   jam dinding UTC (DB_SCHEMA §1), sama seperti stempel waktu dokumen
     *                   lain di muatan ini.
     * @param createdTz  zona (id IANA) tempat dokumen DIBUAT — yang dibacakan ke pemilik toko
     *                   adalah jam setempat, bukan jam pembacanya.
     */
    public record InvoiceSlice(
            UUID id,
            String docNo,
            UUID activityId,
            UUID outletId,
            UUID tripId,
            long totalAmount,
            LocalDateTime issuedAt,
            String createdTz) {
    }

    /**
     * Slip, termasuk yang SUDAH diretur.
     *
     * <p>Berbeda dari muatan {@code /sync/pull} yang lama, yang hanya membawa slip terbuka:
     * yang terbuka menjawab "apa yang masih tertinggal di toko", sedangkan yang ini menjawab
     * "apa yang terjadi di kunjungan itu". Slip yang sudah ditutup justru bagian terbesar
     * dari jawaban kedua.</p>
     *
     * @param isReturned yang membedakan keduanya di perangkat; layar Balance stock hanya
     *                   menawarkan yang {@code false}.
     * @param invoiceId  tagihan yang lahir dari slip ini; {@code null} pada konsinyasi yang
     *                   belum di-balance (26 Agu 2026). Dipakai pembayaran WALK-IN untuk
     *                   menemukan tagihan penjualan ITU — tagihan walk-in ber-{@code outletId}
     *                   null, jadi tak ada sisi kedua yang bisa mencocokkannya, dan menebaknya
     *                   dari "satu-satunya tagihan tanpa outlet yang masih bersisa" akan salah
     *                   begitu sales membuka penjualan van kedua sebelum yang pertama dibayar.
     */
    public record QuotationSlice(
            UUID id,
            String docNo,
            UUID activityId,
            UUID outletId,
            UUID tripId,
            UUID invoiceId,
            String status,
            boolean isReturned,
            long subtotal,
            String notes,
            LocalDateTime createdAt,
            String createdTz,
            List<Item> items,
            /** Foto bukti barang yang diserahkan (24 Agu 2026) — kosong bila memang tak ada. */
            List<String> photoUrls) {
    }

    /**
     * Dokumen balance, dikelompokkan per {@code (activityId, quotationId)}.
     *
     * <p>Baris ber-qty {@code 0/0/0} IKUT dan tidak boleh disaring: ia pernyataan "produk ini
     * sudah dihitung, ternyata laku habis" — berbeda dari produk yang tak pernah dihitung,
     * dan pembedaan itulah yang menopang aturan "yang tak dihitung ditagihkan penuh".</p>
     */
    public record BalanceSlice(
            UUID activityId,
            UUID quotationId,
            String notes,
            LocalDateTime createdAt,
            String createdTz,
            List<ReturnItem> returnItems,
            /** Foto bukti perhitungan di rak (24 Agu 2026) — kosong bila memang tak ada. */
            List<String> photoUrls) {
    }

    /**
     * Kuitansi lapangan trip ini — ditambahkan 24 Agu 2026 bersama {@code POST /receipts}.
     *
     * <p><b>Kenapa ia ikut.</b> Alasannya sama persis dengan slip &amp; balance: tanpa muatan
     * ini, "kunjungan itu sudah dibayar berapa" hanya diketahui perangkat yang mencatatnya,
     * dan lenyap begitu sales ganti HP atau menghapus data lokal. Bedanya, di sini yang
     * hilang adalah UANG — dan sales yang tak melihat pembayaran kemarin akan menagihnya
     * lagi ke toko yang sudah membayar.</p>
     *
     * <p><b>Kuitansi {@code VOID} IKUT, tidak disaring.</b> Perangkat harus bisa BERHENTI
     * mengaku sebuah tagihan sudah dibayar ketika kantor membatalkan penerimaannya; kuitansi
     * batal yang dihilangkan dari muatan meninggalkan perangkat dengan keadaan lama tanpa
     * satu pun tanda bahwa keadaan itu sudah dicabut.</p>
     *
     * <p><b>{@code activityId} boleh null</b> — kuitansi yang dicatat lewat menu pembayaran
     * di luar kunjungan (J12). Ia tetap dikirim: uangnya nyata dan invoice-nya tetap
     * berkurang, hanya saja tak menempel pada kunjungan mana pun.</p>
     */
    public record ReceiptSlice(
            UUID id,
            String docNo,
            UUID activityId,
            UUID outletId,
            UUID tripId,
            long totalAmount,
            long cashAmount,
            long transferAmount,
            String transferRef,
            String notes,
            LocalDateTime receivedAt,
            String createdTz,
            /** {@code ACTIVE} atau {@code VOID} — dikirim sebagai teks, seperti status slip. */
            String status,
            List<Allocation> allocations,
            List<String> evidenceUrls) {
    }

    /**
     * Barang gratis yang diserahkan pada trip ini — ditambahkan 24 Agu 2026 bersama
     * {@code POST /checkout}.
     *
     * <p><b>Kenapa ia ikut</b>, padahal FOC tak bernilai uang bagi siapa pun: alasannya sama
     * dengan slip, balance, dan kuitansi — riwayat kunjungan di perangkat harus selamat dari
     * ganti HP. Yang hilang bila ia absen bukan angka melainkan JAWABAN: pemilik toko yang
     * bertanya "contoh yang kemarin itu berapa" tak bisa dijawab sales dari layar mana pun,
     * dan pemberian kedua atas hal yang sama tak punya penahan.</p>
     *
     * <p>{@code totalValue} adalah nilai INFORMASI, bukan pendapatan (§8.4b, §14.1) — layar
     * yang memajangnya wajib mengatakannya, dan layar mobile memang tidak memajangnya sama
     * sekali (keputusan pemilik proyek 24 Agu 2026).</p>
     *
     * <p>{@code outletId} null pada FOC walk-in; {@code activityId} boleh null selama
     * kunjungan walk-in implisit belum ada (Tahap 5).</p>
     */
    public record FocSlice(
            UUID id,
            String docNo,
            UUID activityId,
            UUID outletId,
            UUID tripId,
            boolean isWalkIn,
            /** {@code SAMPLE|PROMO|BONUS|COMPLAINT_COMPENSATION|OTHER} — teks, seperti status slip. */
            String reason,
            long totalValue,
            String notes,
            LocalDateTime givenAt,
            String createdTz,
            List<FocItem> items,
            List<String> photoUrls) {
    }

    /**
     * Tukar barang trip ini — ditambahkan 29 Agu 2026 bersama {@code POST /swaps}.
     *
     * <p><b>Kenapa ia ikut</b>, padahal swap tak menggeser satu rupiah pun: alasannya sama
     * dengan keempat dokumen di atas — riwayat kunjungan di perangkat harus selamat dari ganti
     * HP. Yang hilang bila ia absen bukan angka melainkan BUKTI: pemilik toko yang bertanya
     * "yang rusak minggu lalu jadi diganti tidak" hanya bisa dijawab dari perangkat yang
     * kebetulan mencatatnya, dan fotonya — satu-satunya bukti bahwa barang itu memang ada —
     * ikut hilang bersamanya.</p>
     *
     * <p><b>Tak ada field keadaan.</b> Swap tuntas pada saat ia dibuat, jadi tidak ada
     * "belum tuntas" yang bisa disaring perangkat; yang dikirim adalah seluruh swap trip ini,
     * apa adanya.</p>
     *
     * @param quotationDocNo nomor slip asal — ikut karena itulah yang DIBACAKAN sales, bukan
     *                       id-nya. Alasan yang sama dengan {@link Allocation#invoiceDocNo()};
     *                       {@code null} bila slipnya sudah tak ada.
     */
    public record SwapSlice(
            UUID id,
            UUID quotationId,
            String quotationDocNo,
            UUID activityId,
            UUID outletId,
            UUID tripId,
            String notes,
            LocalDateTime createdAt,
            String createdTz,
            List<SwapLine> items,
            /** Selalu berisi minimal satu — foto wajib sejak endpointnya lahir. */
            List<String> photoUrls) {
    }

    /**
     * Baris tukar: satu produk, dua arah.
     *
     * @param returnedCondition kondisi barang yang MASUK van; yang keluar selalu {@code GOOD},
     *                          jadi ia tak perlu field sendiri. Dikirim sebagai teks, seperti
     *                          status slip.
     */
    public record SwapLine(UUID productId, int qty, String returnedCondition) {
    }

    /** Baris slip: apa yang diserahkan, berapa, dan berapa harganya saat itu. */
    public record Item(UUID productId, int qty, long unitPrice, long subtotal) {
    }

    /**
     * Baris FOC. Harganya SNAPSHOT harga dasar saat dokumen terbit, ditetapkan server —
     * perangkat tak pernah mengirimnya, dan tak boleh menghitungnya ulang dari katalog hari
     * ini.
     */
    public record FocItem(UUID productId, int qty, long unitPrice, long subtotal) {
    }

    /**
     * Ke mana uang sebuah kuitansi pergi.
     *
     * <p>Ikut dikirim, bukan disimpulkan perangkat: satu kuitansi bisa menutup beberapa
     * tagihan sekaligus (FIFO tertua lebih dulu), dan perangkat yang membagi sendiri
     * totalnya akan menghasilkan pembagian yang berbeda dari yang tercatat di kantor —
     * pada dokumen yang justru dibacakan ke pemilik toko.</p>
     *
     * <p><b>{@code invoiceDocNo} ikut sejak 25 Agu 2026.</b> Tanpanya riwayat pembayaran di
     * perangkat cuma bisa menulis "Tagihan belum bernomor" untuk kuitansi yang justru SUDAH
     * tersinkron — id tagihan memang ada, tetapi nomornya tidak, dan yang dibacakan sales ke
     * pemilik toko adalah nomornya. Menebaknya dari cache tagihan tak bisa: tagihan yang
     * sudah LUNAS berhenti ikut muatan {@code outstandingInvoices}, dan justru tagihan
     * lunas itulah yang paling sering muncul di riwayat pembayaran.</p>
     */
    public record Allocation(UUID invoiceId, String invoiceDocNo, long allocatedAmount) {
    }

    /** Baris balance: apa yang kembali, per kondisi. */
    public record ReturnItem(UUID productId, int qtyGood, int qtyObbf, int qtySpoiled) {
    }
}
