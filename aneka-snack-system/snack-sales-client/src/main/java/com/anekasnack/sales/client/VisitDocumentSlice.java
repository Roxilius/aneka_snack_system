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
 * <p><b>Semuanya SNAPSHOT.</b> Harga di {@code items} adalah harga saat dokumen terbit;
 * perangkat yang mencocokkan ulang {@code productId} dengan katalognya akan mencetak harga
 * hari ini pada dokumen bulan lalu — alasan yang sama sudah ditulis di
 * {@link OutstandingInvoiceSlice}.</p>
 */
public record VisitDocumentSlice(
        List<QuotationSlice> quotations,
        List<BalanceSlice> balances,
        List<ReceiptSlice> receipts,
        List<FocSlice> foc
) {

    /** Tak ada dokumen kunjungan sama sekali — trip yang belum menyerahkan apa pun. */
    public static VisitDocumentSlice empty() {
        return new VisitDocumentSlice(List.of(), List.of(), List.of(), List.of());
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
     */
    public record QuotationSlice(
            UUID id,
            String docNo,
            UUID activityId,
            UUID outletId,
            UUID tripId,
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
