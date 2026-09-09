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
 * <p>{@code DUPLICATE_RESOURCE} belum ada di §16.2 — ditambahkan untuk modul
 * master (duplikat nilai unik), keputusan 16 Jul 2026. Sejak 2 Sep 2026 ia juga
 * yang membalas id outlet dari klien yang bentrok (pola J8).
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
    /*
     * OUTLET_PENDING_APPROVAL & OUTLET_NOT_PENDING DICABUT 2 Sep 2026 bersama seluruh alur
     * persetujuan outlet. Outlet kini lahir ACTIVE, jadi tak ada lagi keadaan "belum
     * disetujui" yang bisa menolak transaksi maupun keadaan "bukan pending" yang bisa
     * menolak persetujuan. Kode yang dibiarkan berdiri tanpa jalur yang menerbitkannya
     * bukan sisa yang tak berbahaya: ia tetap muncul di katalog §16.2 sebagai kegagalan
     * yang harus ditangani layar, sehingga penanganannya ditulis untuk hal yang tak pernah
     * terjadi — alasan yang sama dengan pencabutan `refund:*` di V003.
     */
    /**
     * Hapus outlet tertahan: masih ada invoice {@code UNPAID}/{@code PARTIAL} atas
     * namanya. Outlet di-SOFT delete, jadi tanpa guard ini barisnya cuma disembunyikan
     * sementara piutangnya tetap hidup di {@code sales.invoices} — dan
     * {@code GET /receivables/aging} akan memajangnya sebagai baris TANPA NAMA, yakni
     * pekerjaan penagihan yang tak bisa lagi dikenali dari layar mana pun.
     *
     * <p>422, bukan 400: bentuk permintaannya sah sepenuhnya, yang belum terpenuhi
     * adalah syarat bisnisnya — sejajar {@code OUTLET_HAS_ACTIVE_TRIP} dan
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
    /**
     * Menyusun ulang rute tertahan: outlet yang hendak DIKELUARKAN sudah punya kunjungan
     * pada trip yang masih aktif di rute itu (2 Sep 2026).
     *
     * <p><b>Aturannya asimetris — MENAMBAH outlet ke rute yang sedang dijalani tetap
     * bebas.</b> Yang dijaga hanya pengeluaran: sales yang sedang di jalan kehilangan
     * perhentian yang sudah dikunjunginya dari Rencana kunjungan pada sinkron berikutnya,
     * tanpa satu pun keterangan. Dokumen yang sudah tercatat sendiri tidak pernah rusak —
     * ia menunjuk {@code outlet_id}, bukan rute — jadi yang dilindungi di sini adalah orang
     * yang sedang bekerja, bukan integritas data.
     *
     * <p><b>Lingkupnya trip AKTIF, bukan sepanjang waktu.</b> Riwayat lama tidak mengunci
     * apa pun: outlet yang dikunjungi tiga trip lalu tetap boleh dikeluarkan. Guard yang
     * menghitung kunjungan sepanjang waktu membekukan susunan rute secara permanen — satu
     * kunjungan saja sudah cukup — dan satu-satunya jalan keluar yang tersisa adalah
     * menghapus rutenya lalu membuat yang baru.
     *
     * <p>Kode TERSENDIRI, bukan {@code VALIDATION_FAILED}: bentuk permintaannya sah
     * sepenuhnya, dan pesannya menyebut NAMA outlet penghalangnya supaya owner tak perlu
     * mencoba satu per satu untuk menemukan mana.
     */
    ROUTE_OUTLET_HAS_ACTIVITY(422,
            "Outlet sudah dikunjungi pada trip berjalan, tidak bisa dikeluarkan dari rute"),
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
    /**
     * Slip pada penjualan WALK-IN dikirim sebagai konsinyasi (26 Agu 2026).
     *
     * <p>Konsinyasi berarti barang DITINGGAL untuk dihitung pada kunjungan berikutnya, dan
     * pembeli perorangan di depan van tidak akan dikunjungi lagi: tak ada outlet yang bisa
     * didatangi, dan tak ada lokasi stok yang bisa menampung titipannya (walk-in memang tak
     * beroutlet). Barangnya akan lenyap dari ledger tanpa satu pun dokumen yang kelak
     * mengembalikannya.</p>
     *
     * <p>422, bukan 400: bentuk permintaannya sah sepenuhnya — {@code confirmWithInvoice}
     * memang boolean yang boleh bernilai apa saja — yang tidak terpenuhi adalah syarat
     * bisnisnya.</p>
     */
    WALK_IN_REQUIRES_INVOICE(422,
            "Penjualan walk-in wajib langsung ditagihkan, tidak bisa dititipkan"),
    /**
     * Penutupan penjualan WALK-IN ditahan: tagihannya belum lunas (26 Agu 2026).
     *
     * <p>Walk-in wajib dibayar di tempat, dan pagar ini yang membuat aturan itu benar-benar
     * mengikat. Tanpanya sales bisa menutup penjualan lalu meninggalkan invoice walk-in
     * ber-status {@code UNPAID} atau {@code PARTIAL} — piutang yang melekat pada TIDAK
     * SIAPA-SIAPA, sebab piutang ditagihkan lewat outlet dan pembeli walk-in tidak
     * meninggalkan alamat untuk didatangi lagi.</p>
     *
     * <p>Pesannya menyebut sisa tagihannya supaya sales tahu berapa yang harus diterima,
     * bukan sekadar bahwa ada yang kurang.</p>
     */
    WALK_IN_NOT_SETTLED(422,
            "Penjualan walk-in belum lunas; terima sisa pembayarannya sebelum menutup"),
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
    /**
     * Tukar barang tanpa foto (29 Agu 2026, §11.5).
     *
     * <p>Kode SENDIRI, sengaja tidak menumpang {@code FOC_PHOTO_REQUIRED} seperti yang
     * sempat ditulis kontrak lama. Yang sampai ke sales adalah PESANNYA, dan pesan tentang
     * FOC pada layar Tukar barang membuatnya mencari bagian barang gratis yang memang tidak
     * ada di sana — penolakan yang benar, dijelaskan dengan dokumen yang salah.</p>
     *
     * <p>Fotonya wajib karena inilah satu-satunya bukti bahwa barang yang ditukar memang
     * ada: swap tidak menyentuh uang sama sekali, jadi tak ada satu pun angka yang bisa
     * membantahnya kelak.</p>
     */
    SWAP_PHOTO_REQUIRED(400, "Tukar barang wajib menyertakan minimal 1 foto bukti"),
    /*
     * CHECKOUT_INVALID_CONTEXT DIHAPUS 26 Agu 2026, bersama field `context` pada
     * POST /checkout: walk-in kini kunjungan biasa yang dibedakan `activity.kind`, jadi
     * tidak ada lagi konteks yang bisa salah. Ia pun tak pernah benar-benar dilempar —
     * penolakan bentuk permintaan selalu lewat VALIDATION_FAILED.
     */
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
    /**
     * Pembatalan kunjungan tertahan: barangnya sudah berpindah lagi (§7.4, UC-S-08).
     *
     * <p>Membalik sebuah kunjungan berarti memindahkan barang KEMBALI ke tempat asalnya —
     * retur yang pulang ke van harus keluar lagi ke rak outlet, slip yang mengisi rak harus
     * ditarik lagi ke van. Bila saldo yang dibutuhkan sudah ditarik gerakan LAIN (kunjungan
     * berikutnya memuat barang yang sama), pembalikan itu tak punya barang untuk dipindahkan.
     *
     * <p><b>Kode SENDIRI, bukan {@code STOCK_INSUFFICIENT} yang dilepas apa adanya.</b> Yang
     * dibaca sales adalah pesannya, dan "stok tidak cukup" pada aksi yang menurutnya justru
     * MENGEMBALIKAN barang terbaca terbalik. Pesannya menyebut produk penghalangnya lalu
     * menunjuk koreksi yang memang tersedia — Swap untuk barang, void kuitansi untuk uang —
     * jawaban yang sama dengan kunjungan yang sudah ditutup.
     *
     * <p><b>Kenapa menolak, bukan memaksa lewat ADJUSTMENT</b> seperti pickup cargo. Di cargo,
     * menolak berarti sales tak bisa mencatat apa yang benar-benar terjadi. Di sini kebalikan:
     * gerakan pembaliknya adalah klaim bahwa barang kembali ke tempat yang secara fisik tidak
     * menerimanya, dan selisihnya menumpuk di RAK OUTLET — dihitung sales pada balance
     * berikutnya, yang lalu menyimpulkan tokonya kehilangan barang.
     */
    ACTIVITY_CANCEL_STOCK_MOVED(422,
            "Barang kunjungan ini sudah berpindah lagi, jadi pembatalannya tidak bisa membalikkan stok"),
    /**
     * Pengaturan sistem yang dikunci ({@code system_settings.is_editable = false})
     * ditolak perubahannya (UC-O-25).
     *
     * <p>422, bukan 403: pemanggilnya PUNYA {@code settings:manage} — yang menolak
     * bukan haknya melainkan barisnya. Owner yang membaca "tidak punya akses" akan
     * mencari perbaikan pada izin, tempat yang tidak menyimpan sebabnya. Bukan 400
     * pula: bentuk permintaannya sah sepenuhnya dan nilainya boleh jadi benar.
     *
     * <p>Hari ini belum ada satu pun baris ber-{@code is_editable = false}, jadi ini
     * pagar laten. Tetap dipasang: kolomnya ada di skema, dan kolom yang menjanjikan
     * "terkunci" sementara API-nya tetap menerima perubahan adalah kolom yang berbohong.
     */
    SETTING_NOT_EDITABLE(422, "Pengaturan ini dikunci sistem dan tidak bisa diubah"),
    /**
     * Penggantian izin peran ditolak karena akan mengunci SEMUA orang keluar dari
     * manajemen pengguna & peran (UC-O-14 E2).
     *
     * <p><b>Pagarnya digambar pada peran TERAKHIR yang memegang {@code user:manage},
     * bukan pada nama {@code OWNER}.</b> Nama peran adalah data yang bisa diubah, dan
     * izin bisa didelegasikan ke peran lain lewat {@code role_permissions} (§4.1) —
     * menguncinya pada satu nama akan menolak perubahan yang sah (mencabut dari OWNER
     * setelah peran "ADMIN" diberi izin yang sama) sekaligus meloloskan yang
     * mematikan (mencabut dari peran terakhir yang kebetulan bukan bernama OWNER).
     * Yang benar-benar mengunci sistem adalah tidak tersisanya SATU PUN peran
     * ber-{@code user:manage}: sesudah itu tak ada layar mana pun yang bisa
     * mengembalikannya, dan pemulihannya menuntut akses langsung ke database.
     *
     * <p>422, bukan 403: pemanggilnya PUNYA {@code user:manage} — yang ditolak bukan
     * haknya melainkan AKIBAT permintaannya. Owner yang membaca "tidak punya akses"
     * akan mencari perbaikan pada izin, tempat yang tidak menyimpan sebabnya. Alasan
     * yang sama persis dengan {@code SETTING_NOT_EDITABLE} di atasnya.
     *
     * <p>Mencabut {@code user:manage} dari peran yang BUKAN pemegang terakhir tetap
     * diizinkan — itu pencabutan delegasi yang wajar, dan layar yang memperingatkannya
     * ({@code /owner/roles}) sudah cukup.
     */
    ROLE_LOCKOUT_FORBIDDEN(422,
            "Izin user:manage tidak boleh dicabut dari peran terakhir yang memilikinya"),

    // --- Ekspor laporan (UC-O-26, §19) ---------------------------------
    /**
     * Rentang tanggal ekspor melebihi {@code MAX_EXPORT_DAYS}.
     *
     * <p>400, bukan 422: yang salah adalah BENTUK permintaannya — sebuah batas
     * yang bisa diperiksa tanpa menyentuh satu baris data pun. Rentang TERBALIK
     * ({@code dateTo < dateFrom}) sengaja TIDAK memakai kode ini melainkan
     * {@code VALIDATION_FAILED} ber-peta field, sebab itulah bentuk yang dibaca
     * form di layar owner.
     */
    REPORT_EXPORT_PERIOD_TOO_LONG(400,
            "Periode ekspor terlalu panjang; persempit rentang tanggalnya"),
    /**
     * Unduhan diminta atas job yang belum selesai dirakit.
     *
     * <p>409, bukan 404: jobnya ADA dan permintaannya akan sah beberapa detik
     * lagi. 404 akan membuat layar melaporkan berkas yang hilang untuk sesuatu
     * yang justru sedang dibuat.
     */
    REPORT_EXPORT_NOT_READY(409, "Berkas laporan belum selesai dirakit"),
    /**
     * Berkasnya sudah disapu {@code ReportExportCleanupJob}, barisnya tidak.
     *
     * <p>410, bukan 404 — dan pembedaan itu yang penting: ekspornya BENAR-BENAR
     * pernah ada, dan owner yang membaca "tidak ditemukan" akan menyimpulkan
     * riwayatnya berbohong. Pesannya menyebut jalan keluarnya (buat ulang),
     * sebab job lama tidak bisa dihidupkan lagi.
     */
    REPORT_EXPORT_FILE_EXPIRED(410,
            "Berkas laporan sudah dibersihkan; buat ulang ekspornya"),
    /**
     * Hasil query menyentuh {@code MAX_EXPORT_ROWS}.
     *
     * <p>Pagar ini yang membuat periode lima tahun tidak menarik seluruh
     * {@code stock_movements} ke heap — tanpanya yang mati bukan job-nya,
     * melainkan seluruh backend. 422: bentuk permintaannya sah sepenuhnya,
     * yang tidak terpenuhi adalah syarat ukurannya.
     */
    REPORT_EXPORT_TOO_LARGE(422,
            "Laporan terlalu besar untuk satu berkas; persempit periode atau tambahkan saringan"),
    /**
     * Job yang tertinggal berstatus {@code RUNNING} melewati batas waktu —
     * hampir selalu berarti server dimulai ulang di tengah perakitan.
     *
     * <p>Ditandai FAILED oleh poller, sengaja BUKAN dikembalikan ke
     * {@code PENDING}: job yang gagal karena kehabisan memori akan mengulang
     * kegagalan yang sama tanpa henti, dan pengulangan otomatis atas kegagalan
     * yang sebabnya tak diketahui adalah cara termurah menjatuhkan server.
     * Owner yang memutuskan mengulang.
     */
    REPORT_EXPORT_INTERRUPTED(500,
            "Perakitan berkas terhenti karena server dimulai ulang; buat ulang ekspornya"),
    /**
     * Penampung terakhir: apa pun yang lolos dari perakitan mendarat di sini
     * sebagai baris FAILED yang bisa DIBACA owner — bukan sebagai stack trace
     * di log yang tak dilihat siapa pun sementara layarnya diam.
     */
    REPORT_EXPORT_FAILED(500, "Perakitan berkas laporan gagal"),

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
