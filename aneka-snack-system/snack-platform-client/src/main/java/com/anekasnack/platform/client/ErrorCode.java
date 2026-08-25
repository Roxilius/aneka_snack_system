package com.anekasnack.platform.client;

/**
 * Katalog error code project Aneka Snack (API_CONTRACT §16.2) — dikirim di
 * {@code errors.code} pada envelope ApiResponse, dipetakan ke HTTP status
 * oleh GlobalExceptionHandler (snack-common) lewat kontrak
 * {@code com.anekasnack.common.exception.ErrorCode} (keputusan 17 Jul 2026:
 * common generik, katalog kode milik project).
 *
 * <p>{@code httpStatus} sengaja {@code int} polos, bukan
 * {@code org.springframework.http.HttpStatus}: modul {@code ..client..} wajib
 * pure Java agar tidak menyeret Spring ke classpath pemanggil (PDD §2.4.1).</p>
 *
 * <p>{@code DUPLICATE_RESOURCE} dan {@code OUTLET_NOT_PENDING} belum ada
 * di §16.2 — ditambahkan untuk modul master (duplikat nilai unik; approve
 * outlet non-pending), keputusan 16 Jul 2026.
 * {@code OUTLET_HAS_OUTSTANDING_RECEIVABLE} menyusul 14 Agu 2026 bersama guard
 * hapus outlet, dengan alasan yang sama: milik modul master, tetapi syaratnya
 * ditanyakan ke modul sales lewat {@code SalesReceivableClient}.
 * {@code OUTLET_HAS_ACTIVE_TRIP} menyusul pada tanggal yang sama sebagai guard
 * KEDUA di jalur hapus yang sama — dipisah dari yang pertama karena keduanya
 * menuntut langkah pemulihan yang berbeda (lunasi tagihan vs tutup trip), dan
 * satu kode yang mewakili dua sebab membuat layar hanya bisa menyalin kalimat
 * server alih-alih mengarahkan pengguna.</p>
 *
 * <p><b>Kode infrastruktur generik TIDAK ada di sini</b> (dihapus 18 Jul 2026
 * agar tidak dobel): {@code PERMISSION_DENIED}, {@code RESOURCE_NOT_FOUND},
 * dan {@code IDEMPOTENCY_*} kini satu-satunya sumbernya
 * {@code com.anekasnack.common.exception.CommonErrorCode} (snack-common) —
 * nama & pesan di response JSON tidak berubah.</p>
 */
public enum ErrorCode implements com.anekasnack.common.exception.ErrorCode {

    // --- Auth (§16.2) --------------------------------------------------
    AUTH_INVALID_CREDENTIALS(401, "Email atau password salah"),
    AUTH_TOKEN_EXPIRED(401, "Token kadaluwarsa"),
    AUTH_TOKEN_INVALID(401, "Token tidak valid"),
    AUTH_REFRESH_INVALID(401, "Refresh token invalid atau sudah di-revoke"),
    /**
     * 403, bukan 401 — satu-satunya kode auth yang bukan 401. Kredensialnya
     * BENAR; yang ditolak adalah kombinasi role × platform (owner & gudang
     * bekerja di web, sales di mobile). Memakai 401 akan membuat klien
     * menyuruh pengguna login ulang, padahal mengulang login dari perangkat
     * yang sama akan gagal lagi selamanya.
     */
    AUTH_PLATFORM_NOT_ALLOWED(403, "Role ini tidak dapat login dari platform tersebut"),

    // --- Umum ----------------------------------------------------------
    VALIDATION_FAILED(400, "Field validation gagal (lihat errors)"),

    // --- Business rule -------------------------------------------------
    DUPLICATE_RESOURCE(409, "Data dengan nilai unik yang sama sudah ada"),
    STOCK_INSUFFICIENT(422, "Stok tidak cukup untuk operasi ini"),
    OUTLET_PENDING_APPROVAL(422, "Outlet belum disetujui owner, tidak bisa transaksi"),
    OUTLET_NOT_PENDING(422, "Outlet tidak dalam status PENDING_APPROVAL"),
    /**
     * Hapus outlet tertahan: masih ada invoice {@code UNPAID}/{@code PARTIAL} atas
     * namanya. Outlet di-SOFT delete, jadi tanpa guard ini barisnya cuma disembunyikan
     * sementara piutangnya tetap hidup di {@code sales.invoices} — dan
     * {@code GET /receivables/aging} akan memajangnya sebagai baris TANPA NAMA, yakni
     * pekerjaan penagihan yang tak bisa lagi dikenali dari layar mana pun.
     *
     * <p>422, bukan 400: bentuk permintaannya sah sepenuhnya, yang belum terpenuhi
     * adalah syarat bisnisnya — sejajar {@code OUTLET_NOT_PENDING} dan
     * {@code INVOICE_ALREADY_PAID} di sekitarnya.</p>
     */
    OUTLET_HAS_OUTSTANDING_RECEIVABLE(422,
            "Outlet masih punya piutang berjalan, lunasi dulu sebelum menghapus"),
    /**
     * Hapus outlet tertahan: outlet ini masih jadi perhentian trip AKTIF
     * ({@code PLANNED} + {@code IN_PROGRESS}), arti "aktif" yang sama dengan guard
     * hapus rute ({@code TripClient.existsActiveByRouteId}). Trip {@code CLOSED}
     * adalah riwayat dan sengaja TIDAK menahan — menahan selamanya hanya karena
     * outlet pernah dikunjungi membuat outlet lama menumpuk tanpa cara
     * membersihkannya.
     *
     * <p>Sebabnya sama dengan {@code OUTLET_HAS_OUTSTANDING_RECEIVABLE} — hapusnya
     * SOFT, jadi barisnya cuma disembunyikan {@code @SQLRestriction} sementara
     * {@code trip.trips} tak ikut tersentuh — tapi yang RUSAK berbeda: perhentian di
     * rute yang sedang disusuri sales kehilangan namanya di tengah jalan, karena
     * {@code OutletClient} tak lagi bisa menerjemahkan {@code outlet_id}-nya.
     *
     * <p>Kode TERSENDIRI, bukan menumpang kode piutang, karena langkah pemulihannya
     * berbeda: yang satu menuntut tagihan dilunasi, yang ini menuntut tripnya
     * ditutup — dan hanya kode yang membedakannya yang membuat layar bisa
     * mengarahkan pengguna ke tempat yang benar.
     *
     * <p>422 dengan alasan yang sama seperti tetangganya: bentuk permintaannya sah
     * sepenuhnya, yang belum terpenuhi adalah syarat bisnisnya.
     */
    OUTLET_HAS_ACTIVE_TRIP(422,
            "Outlet sedang jadi perhentian trip berjalan, tidak bisa dihapus"),
    TRIP_NOT_ACTIVE(422, "Trip tidak dalam status IN_PROGRESS"),
    QUOTATION_ALREADY_RETURNED(422, "Quotation sudah pernah di-balance"),
    /**
     * Retur melebihi yang pernah dititipkan (J16).
     *
     * <p>Barang yang dikembalikan lebih banyak daripada isi slipnya berasal dari tumpukan
     * LAIN di toko yang sama — barang yang sudah tertagih di kunjungan sebelumnya.
     * Memperlakukannya sebagai retur akan MENGURANGI tagihan atas barang yang uangnya sudah
     * masuk; jalan keluarnya menu Swap, yang menukarnya dengan barang baru tanpa menyentuh
     * invoice mana pun.</p>
     *
     * <p>Pesannya WAJIB menyebut produk dan qty slipnya — tanpa itu sales hanya tahu
     * "ada yang kelebihan", bukan baris mana yang harus dipindahkannya.</p>
     */
    RETURN_EXCEEDS_QUOTATION(422,
            "Jumlah retur melebihi isi slip; kelebihannya dicatat lewat menu Swap"),
    /**
     * Ada produk di slip yang tidak dihitung sama sekali (keputusan 21 Agu 2026).
     *
     * <p>Rumus §9.1 memperlakukan yang tak disebut sebagai retur NOL, yang berarti LAKU
     * SEMUA — jadi satu produk yang lupa diketik menagih outlet penuh untuk barang yang
     * masih ada di raknya, dan tak satu pun layar terlihat salah. Aturannya sama dengan
     * opname gudang: "isian kosong BUKAN nol".</p>
     *
     * <p>Menyatakan habis tetap bisa — ketik {@code 0}. Yang ditolak adalah kelalaian,
     * bukan pernyataannya.</p>
     */
    RETURN_ITEMS_INCOMPLETE(422,
            "Masih ada produk di slip yang belum dihitung; isi 0 bila memang habis"),
    /**
     * Stock in slip baru ditahan: outlet ini masih punya slip yang belum di-balance (J10).
     *
     * <p>Invarian "satu quotation terbuka per outlet" itulah yang membuat menu Balance stock
     * punya jawaban TUNGGAL dan bisa benar-benar hilang saat tak ada pekerjaan. Begitu dua
     * slip terbuka berdampingan, layar balance tidak lagi tahu yang mana yang dimaksud, dan
     * sisa titipan di toko berhenti bisa dihitung dari dokumen mana pun.
     *
     * <p>Pesannya WAJIB menyebut {@code docNo} penghalangnya — tanpa itu sales hanya tahu
     * "ada yang menahan", bukan dokumen mana yang harus diselesaikannya lebih dulu.
     *
     * <p>Sepola dengan {@code OUTLET_HAS_OUTSTANDING_RECEIVABLE} dan
     * {@code OUTLET_HAS_ACTIVE_TRIP}: subjeknya outlet, dan yang menahan disebutkan.
     */
    OUTLET_HAS_OPEN_QUOTATION(422,
            "Outlet ini masih punya stock in slip yang belum di-balance"),
    /**
     * Harga kiriman klien tidak sama dengan harga efektif outlet ini (D4).
     *
     * <p>Server MENGHITUNG ULANG dari price code dan menolak selisihnya alih-alih diam-diam
     * memakai angka klien: harga adalah wewenang owner (FR-PRICE-01), dan katalog di
     * perangkat sales bisa berumur berhari-hari. Klien tetap mengirim harga — ia yang
     * tercetak di struk yang dipegang pemilik toko, jadi struk dan tagihan yang berselisih
     * harus ketahuan saat sales masih berdiri di sana.
     *
     * <p>422, bukan 400: bentuk permintaannya sah sepenuhnya; yang gagal adalah
     * pencocokannya terhadap aturan harga.
     */
    UNIT_PRICE_MISMATCH(422,
            "Harga yang dikirim tidak sesuai daftar harga outlet ini; segarkan katalog lalu ulangi"),
    INVOICE_ALREADY_PAID(422, "Invoice sudah lunas, tidak bisa terima pembayaran lagi"),
    WALK_IN_PAYMENT_MISMATCH(400, "Walk-in sale wajib full payment"),
    RECEIPT_EVIDENCE_REQUIRED(400, "Bukti transfer wajib di-upload untuk transferAmount > 0"),
    /**
     * Cancel activity tertahan: ada receipt yang alokasinya juga menyentuh invoice di
     * LUAR activity ini. Receipt tidak boleh dipotong menurut activity — satu receipt
     * bisa melunasi invoice dari beberapa kunjungan dan beberapa trip, jadi membatalkan
     * sepotong menyisakan uang yang fisiknya diterima tapi tak tercatat menempel ke mana
     * pun. Jalan keluarnya POST /receipts/{id}/void oleh owner.
     */
    RECEIPT_SPANS_OTHER_INVOICES(422, "Ada pembayaran yang juga melunasi invoice lain; batalkan pembayarannya lebih dulu"),
    RECEIPT_ALREADY_VOID(422, "Pembayaran sudah dibatalkan sebelumnya"),
    FOC_PHOTO_REQUIRED(400, "FOC dengan items wajib upload minimal 1 foto bukti"),
    CHECKOUT_INVALID_CONTEXT(400, "Context checkout harus ACTIVITY atau WALK_IN dengan ID yang valid"),
    /**
     * URL bukti yang dikirim klien BUKAN hasil presign server ini (§17.2).
     *
     * <p>Tanpa pemeriksaan ini, field bukti adalah teks bebas: apa pun yang berbentuk URL
     * akan tersimpan permanen di kolom {@code photo_url}/{@code evidence_url} dan tampil di
     * layar owner sebagai "bukti", termasuk tautan ke server orang lain yang isinya bisa
     * berubah kapan saja. Yang ditolak bukan hanya URL di luar bucket, melainkan juga key
     * yang polanya menyimpang dan key milik TRIP LAIN — bukti kunjungan tetangga tidak
     * boleh ditempelkan ke dokumen ini.
     *
     * <p>400, sejajar {@code RECEIPT_EVIDENCE_REQUIRED} dan {@code FOC_PHOTO_REQUIRED} yang
     * satu keluarga dengannya: yang salah adalah BENTUK permintaannya, bukan syarat bisnis
     * yang belum terpenuhi.
     */
    FILE_URL_INVALID(400, "URL berkas tidak dikenali sistem; unggah ulang fotonya"),
    ACTIVITY_ALREADY_COMPLETED(422, "Activity sudah di-checkout sebelumnya, tidak bisa di-checkout lagi"),
    DOC_NO_GENERATION_FAILED(500, "Gagal generate doc_no, coba lagi");

    private final int httpStatus;
    private final String defaultMessage;

    ErrorCode(int httpStatus, String defaultMessage) {
        this.httpStatus = httpStatus;
        this.defaultMessage = defaultMessage;
    }

    @Override
    public int httpStatus() {
        return httpStatus;
    }

    @Override
    public String defaultMessage() {
        return defaultMessage;
    }
}
