/**
 * Katalog `errors.code` (API_CONTRACT §16.2). Kedua app mem-branch UI berdasar
 * code ini; pemetaan code→pesan Indonesia dipusatkan di helper error tiap app.
 */
export const ERROR_CODES = {
  AUTH_INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  AUTH_TOKEN_EXPIRED: "AUTH_TOKEN_EXPIRED",
  AUTH_TOKEN_INVALID: "AUTH_TOKEN_INVALID",
  AUTH_REFRESH_INVALID: "AUTH_REFRESH_INVALID",
  AUTH_PLATFORM_NOT_ALLOWED: "AUTH_PLATFORM_NOT_ALLOWED",
  RECEIPT_SPANS_OTHER_INVOICES: "RECEIPT_SPANS_OTHER_INVOICES",
  RECEIPT_ALREADY_VOID: "RECEIPT_ALREADY_VOID",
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
  /** HTTP 422 — penolakan hapus outlet yang masih punya piutang berjalan (UC-O-20). */
  OUTLET_HAS_OUTSTANDING_RECEIVABLE: "OUTLET_HAS_OUTSTANDING_RECEIVABLE",
  /**
   * HTTP 422 — penolakan hapus outlet yang masih jadi perhentian trip AKTIF
   * (`PLANNED` + `IN_PROGRESS`). Guard KEDUA di jalur hapus yang sama dengan code di
   * atas, dan sengaja tidak menumpang padanya: langkah pemulihannya berbeda.
   */
  OUTLET_HAS_ACTIVE_TRIP: "OUTLET_HAS_ACTIVE_TRIP",
  TRIP_NOT_ACTIVE: "TRIP_NOT_ACTIVE",
  QUOTATION_ALREADY_RETURNED: "QUOTATION_ALREADY_RETURNED",
  INVOICE_ALREADY_PAID: "INVOICE_ALREADY_PAID",
  WALK_IN_PAYMENT_MISMATCH: "WALK_IN_PAYMENT_MISMATCH",
  RECEIPT_EVIDENCE_REQUIRED: "RECEIPT_EVIDENCE_REQUIRED",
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
  /**
   * SENGAJA tidak berbunyi "silakan login lagi" seperti empat pesan di atas: mengulang
   * login dari perangkat yang sama akan gagal lagi selamanya. Yang perlu dilakukan
   * pengguna adalah pindah aplikasi, jadi pesannya menyebut aplikasi mana.
   */
  AUTH_PLATFORM_NOT_ALLOWED:
    "Akun ini tidak dapat dipakai di sini. Sales memakai aplikasi mobile; owner & gudang memakai web.",
  /**
   * Pesan menyebut LANGKAH BERIKUTNYA, bukan sekadar sebabnya: pengguna yang membaca
   * "pembayaran menyentuh invoice lain" tidak tahu harus berbuat apa.
   */
  RECEIPT_SPANS_OTHER_INVOICES:
    "Kunjungan tidak bisa dibatalkan karena ada pembayaran yang juga melunasi invoice lain. Minta owner membatalkan pembayaran itu lebih dulu.",
  RECEIPT_ALREADY_VOID: "Pembayaran ini sudah dibatalkan sebelumnya",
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
  /**
   * Menyebut LANGKAH BERIKUTNYA, bukan sekadar sebabnya: hapus outlet adalah aksi yang
   * pengguna kira sudah selesai dipikirkan, jadi pesannya harus mengatakan apa yang
   * membukanya kembali. Penghapusan bersifat SOFT (`deleted_at`) dan barisnya lenyap dari
   * seluruh query — tanpa guard ini piutangnya jadi tagihan tanpa nama yang tak bisa
   * ditagih maupun ditutup.
   */
  OUTLET_HAS_OUTSTANDING_RECEIVABLE:
    "Outlet masih punya piutang berjalan. Lunasi seluruh tagihannya sebelum menghapus outlet ini.",
  /**
   * Menyebut LANGKAH BERIKUTNYA dengan alasan yang sama seperti pesan piutang di atas —
   * tapi langkahnya berbeda, dan itulah sebab kedua code ini tidak digabung: yang
   * menghalangi bukan uang melainkan perjalanan yang sedang jalan, dan ia akan hilang
   * sendiri tanpa pengguna melakukan apa pun begitu tripnya ditutup.
   */
  OUTLET_HAS_ACTIVE_TRIP:
    "Outlet sedang jadi perhentian trip yang berjalan. Tunggu tripnya ditutup sebelum menghapus outlet ini.",
  TRIP_NOT_ACTIVE: "Trip tidak sedang berjalan",
  QUOTATION_ALREADY_RETURNED: "Slip sudah pernah di-balance",
  INVOICE_ALREADY_PAID: "Invoice sudah lunas",
  WALK_IN_PAYMENT_MISMATCH: "Penjualan walk-in wajib dibayar penuh",
  RECEIPT_EVIDENCE_REQUIRED: "Bukti transfer wajib diunggah",
  FOC_PHOTO_REQUIRED: "FOC dengan barang wajib menyertakan foto bukti",
  CHECKOUT_INVALID_CONTEXT: "Konteks checkout tidak valid",
  ACTIVITY_ALREADY_COMPLETED: "Kunjungan sudah di-checkout sebelumnya",
  DOC_NO_GENERATION_FAILED: "Gagal membuat nomor dokumen, coba lagi",
};
