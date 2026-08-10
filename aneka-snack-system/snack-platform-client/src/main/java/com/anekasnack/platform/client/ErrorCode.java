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
 * outlet non-pending), keputusan 16 Jul 2026.</p>
 *
 * <p><b>Kode infrastruktur generik TIDAK ada di sini</b> (dihapus 18 Jul 2026
 * agar tidak dobel): {@code PERMISSION_DENIED}, {@code RESOURCE_NOT_FOUND},
 * dan {@code IDEMPOTENCY_*} kini satu-satunya sumbernya
 * {@code com.anekasnack.common.exception.CommonErrorCode} (snack-common) —
 * nama & pesan di response JSON tidak berubah.</p>
 */
public enum ErrorCode implements com.anekasnack.common.exception.ErrorCode {

    // --- Auth (§16.2) — semuanya 401 -----------------------------------
    AUTH_INVALID_CREDENTIALS(401, "Email atau password salah"),
    AUTH_TOKEN_EXPIRED(401, "Token kadaluwarsa"),
    AUTH_TOKEN_INVALID(401, "Token tidak valid"),
    AUTH_REFRESH_INVALID(401, "Refresh token invalid atau sudah di-revoke"),

    // --- Umum ----------------------------------------------------------
    VALIDATION_FAILED(400, "Field validation gagal (lihat errors)"),

    // --- Business rule -------------------------------------------------
    DUPLICATE_RESOURCE(409, "Data dengan nilai unik yang sama sudah ada"),
    STOCK_INSUFFICIENT(422, "Stok tidak cukup untuk operasi ini"),
    OUTLET_PENDING_APPROVAL(422, "Outlet belum disetujui owner, tidak bisa transaksi"),
    OUTLET_NOT_PENDING(422, "Outlet tidak dalam status PENDING_APPROVAL"),
    TRIP_NOT_ACTIVE(422, "Trip tidak dalam status IN_PROGRESS"),
    QUOTATION_ALREADY_RETURNED(422, "Quotation sudah pernah di-balance"),
    INVOICE_ALREADY_PAID(422, "Invoice sudah lunas, tidak bisa terima pembayaran lagi"),
    WALK_IN_PAYMENT_MISMATCH(400, "Walk-in sale wajib full payment"),
    RECEIPT_EVIDENCE_REQUIRED(400, "Bukti transfer wajib di-upload untuk transferAmount > 0"),
    REFUND_NOT_PENDING(422, "Refund sudah diproses, tidak bisa approve/reject lagi"),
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
