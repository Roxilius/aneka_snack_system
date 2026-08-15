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
