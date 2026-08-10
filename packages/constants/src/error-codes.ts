/**
 * Katalog `errors.code` (API_CONTRACT §16.2). Kedua app mem-branch UI berdasar
 * code ini; pemetaan code→pesan Indonesia dipusatkan di helper error tiap app.
 */
export const ERROR_CODES = {
  AUTH_INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  AUTH_TOKEN_EXPIRED: "AUTH_TOKEN_EXPIRED",
  AUTH_TOKEN_INVALID: "AUTH_TOKEN_INVALID",
  AUTH_REFRESH_INVALID: "AUTH_REFRESH_INVALID",
  PERMISSION_DENIED: "PERMISSION_DENIED",
  RESOURCE_NOT_FOUND: "RESOURCE_NOT_FOUND",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  IDEMPOTENCY_KEY_MISSING: "IDEMPOTENCY_KEY_MISSING",
  IDEMPOTENCY_KEY_INVALID: "IDEMPOTENCY_KEY_INVALID",
  IDEMPOTENCY_BODY_MISMATCH: "IDEMPOTENCY_BODY_MISMATCH",
  DUPLICATE_RESOURCE: "DUPLICATE_RESOURCE",
  STOCK_INSUFFICIENT: "STOCK_INSUFFICIENT",
  OUTLET_PENDING_APPROVAL: "OUTLET_PENDING_APPROVAL",
  OUTLET_NOT_PENDING: "OUTLET_NOT_PENDING",
  TRIP_NOT_ACTIVE: "TRIP_NOT_ACTIVE",
  QUOTATION_ALREADY_RETURNED: "QUOTATION_ALREADY_RETURNED",
  INVOICE_ALREADY_PAID: "INVOICE_ALREADY_PAID",
  WALK_IN_PAYMENT_MISMATCH: "WALK_IN_PAYMENT_MISMATCH",
  RECEIPT_EVIDENCE_REQUIRED: "RECEIPT_EVIDENCE_REQUIRED",
  REFUND_NOT_PENDING: "REFUND_NOT_PENDING",
  FOC_PHOTO_REQUIRED: "FOC_PHOTO_REQUIRED",
  CHECKOUT_INVALID_CONTEXT: "CHECKOUT_INVALID_CONTEXT",
  ACTIVITY_ALREADY_COMPLETED: "ACTIVITY_ALREADY_COMPLETED",
  DOC_NO_GENERATION_FAILED: "DOC_NO_GENERATION_FAILED",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** Pesan fallback bahasa Indonesia per code (dipakai bila server `message` kosong). */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  AUTH_INVALID_CREDENTIALS: "Email atau password salah",
  AUTH_TOKEN_EXPIRED: "Sesi kadaluwarsa, silakan login lagi",
  AUTH_TOKEN_INVALID: "Sesi tidak valid, silakan login lagi",
  AUTH_REFRESH_INVALID: "Sesi berakhir, silakan login lagi",
  PERMISSION_DENIED: "Anda tidak punya akses ke fitur ini",
  RESOURCE_NOT_FOUND: "Data tidak ditemukan",
  VALIDATION_FAILED: "Ada isian yang belum benar",
  IDEMPOTENCY_KEY_MISSING: "Permintaan tidak lengkap, coba lagi",
  IDEMPOTENCY_KEY_INVALID: "Permintaan tidak valid, coba lagi",
  IDEMPOTENCY_BODY_MISMATCH: "Permintaan bentrok, muat ulang lalu coba lagi",
  DUPLICATE_RESOURCE: "Data dengan nilai unik yang sama sudah ada",
  STOCK_INSUFFICIENT: "Stok tidak cukup untuk operasi ini",
  OUTLET_PENDING_APPROVAL: "Outlet belum disetujui, belum bisa transaksi",
  OUTLET_NOT_PENDING: "Outlet tidak dalam status menunggu persetujuan",
  TRIP_NOT_ACTIVE: "Trip tidak sedang berjalan",
  QUOTATION_ALREADY_RETURNED: "Slip sudah pernah di-balance",
  INVOICE_ALREADY_PAID: "Invoice sudah lunas",
  WALK_IN_PAYMENT_MISMATCH: "Penjualan walk-in wajib dibayar penuh",
  RECEIPT_EVIDENCE_REQUIRED: "Bukti transfer wajib diunggah",
  REFUND_NOT_PENDING: "Refund sudah diproses",
  FOC_PHOTO_REQUIRED: "FOC dengan barang wajib menyertakan foto bukti",
  CHECKOUT_INVALID_CONTEXT: "Konteks checkout tidak valid",
  ACTIVITY_ALREADY_COMPLETED: "Kunjungan sudah di-checkout sebelumnya",
  DOC_NO_GENERATION_FAILED: "Gagal membuat nomor dokumen, coba lagi",
};
