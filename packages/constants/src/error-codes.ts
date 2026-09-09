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
  // OUTLET_PENDING_APPROVAL & OUTLET_NOT_PENDING DICABUT 2 Sep 2026 bersama alur
  // persetujuan outlet — tak ada lagi jalur yang bisa menerbitkannya, dan kode yang
  // dibiarkan berdiri tetap mengundang penanganan ditulis untuk hal yang tak pernah terjadi.
  ROUTE_OUTLET_HAS_ACTIVITY: "ROUTE_OUTLET_HAS_ACTIVITY",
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
  /** HTTP 422 — slip walk-in dikirim sebagai konsinyasi (26 Agu 2026). */
  WALK_IN_REQUIRES_INVOICE: "WALK_IN_REQUIRES_INVOICE",
  /** HTTP 422 — penutupan walk-in ditahan karena tagihannya belum lunas (26 Agu 2026). */
  WALK_IN_NOT_SETTLED: "WALK_IN_NOT_SETTLED",
  RECEIPT_EVIDENCE_REQUIRED: "RECEIPT_EVIDENCE_REQUIRED",
  FOC_PHOTO_REQUIRED: "FOC_PHOTO_REQUIRED",
  /**
   * HTTP 400 — tukar barang tanpa foto (29 Agu 2026, §11.5).
   *
   * Kode SENDIRI, sengaja tidak menumpang `FOC_PHOTO_REQUIRED` seperti yang sempat ditulis
   * kontrak lama: yang dibaca sales adalah pesannya, dan pesan tentang FOC pada layar Tukar
   * barang membuatnya mencari bagian barang gratis yang tidak ada di sana.
   */
  SWAP_PHOTO_REQUIRED: "SWAP_PHOTO_REQUIRED",
  /*
   * `CHECKOUT_INVALID_CONTEXT` DIHAPUS 26 Agu 2026 bersama field `context` pada
   * `POST /checkout`: walk-in kini kunjungan biasa yang dibedakan `activity.kind`, jadi
   * tidak ada lagi konteks yang bisa salah. Ia pun tak pernah benar-benar dilempar.
   */
  ACTIVITY_ALREADY_COMPLETED: "ACTIVITY_ALREADY_COMPLETED",
  ACTIVITY_CANCEL_STOCK_MOVED: "ACTIVITY_CANCEL_STOCK_MOVED",
  /**
   * HTTP 422 — `user:manage` dicabut dari peran TERAKHIR yang memegangnya (UC-O-14 E2).
   *
   * Bukan 403, dan pembedaan itu yang penting: pemanggilnya PUNYA izin itu — yang ditolak
   * adalah akibat permintaannya. Layar `/owner/roles` sudah memasang pagarnya sendiri, jadi
   * code ini hanya sampai lewat jalur yang melewati layar (curl, atau peran yang izinnya
   * berubah di jendela lain sejak halaman dimuat).
   */
  ROLE_LOCKOUT_FORBIDDEN: "ROLE_LOCKOUT_FORBIDDEN",
  /** HTTP 400 — rentang ekspor melebihi batas hari (UC-O-26 §19). */
  REPORT_EXPORT_PERIOD_TOO_LONG: "REPORT_EXPORT_PERIOD_TOO_LONG",
  /** HTTP 409 — unduhan diminta atas job yang masih dirakit. */
  REPORT_EXPORT_NOT_READY: "REPORT_EXPORT_NOT_READY",
  /**
   * HTTP 410 — berkasnya sudah disapu cleanup, barisnya tidak. Sengaja bukan 404:
   * ekspornya benar-benar pernah ada, dan owner yang membaca "tidak ditemukan" akan
   * menyimpulkan riwayat di layarnya berbohong.
   */
  REPORT_EXPORT_FILE_EXPIRED: "REPORT_EXPORT_FILE_EXPIRED",
  /** HTTP 422 — hasil query menyentuh batas baris satu berkas. */
  REPORT_EXPORT_TOO_LARGE: "REPORT_EXPORT_TOO_LARGE",
  /** HTTP 500 — job tertinggal `RUNNING` karena server dimulai ulang di tengah perakitan. */
  REPORT_EXPORT_INTERRUPTED: "REPORT_EXPORT_INTERRUPTED",
  /** HTTP 500 — penampung terakhir perakitan berkas. */
  REPORT_EXPORT_FAILED: "REPORT_EXPORT_FAILED",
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
  ROUTE_OUTLET_HAS_ACTIVITY:
    "Outlet sudah dikunjungi pada trip yang sedang berjalan, tidak bisa dikeluarkan dari rute",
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
  /**
   * Menyebut LANGKAH BERIKUTNYA, bukan sekadar sebabnya: yang membaca ini adalah sales yang
   * sedang berdiri di depan pembeli, dan "tidak bisa dititipkan" saja tidak memberitahunya
   * bahwa penjualannya tetap bisa diteruskan — cukup ditagihkan sekarang.
   */
  WALK_IN_REQUIRES_INVOICE:
    "Penjualan di van wajib langsung ditagihkan. Barang tidak bisa dititipkan kepada pembeli perorangan.",
  WALK_IN_NOT_SETTLED:
    "Penjualan di van belum lunas. Terima dulu sisa pembayarannya, baru tutup penjualannya.",
  RECEIPT_EVIDENCE_REQUIRED: "Bukti transfer wajib diunggah",
  FOC_PHOTO_REQUIRED: "FOC dengan barang wajib menyertakan foto bukti",
  SWAP_PHOTO_REQUIRED: "Tukar barang wajib menyertakan foto barang yang ditukar",
  ACTIVITY_ALREADY_COMPLETED: "Kunjungan sudah di-checkout sebelumnya",
  /*
   * Pembatalan kunjungan (§7.4) tertahan karena barangnya sudah berpindah lagi. Pesan
   * SERVER-nya menyebut produk penghalangnya, dan kalimat di sini hanya cadangan untuk
   * `message` yang kosong — karena itu ia menunjuk jalan keluarnya alih-alih mengulang
   * "stok tidak cukup", yang pada aksi pengembalian barang terbaca terbalik.
   */
  ACTIVITY_CANCEL_STOCK_MOVED:
    "Barang kunjungan ini sudah dipakai kunjungan lain, jadi pembatalannya tidak bisa " +
    "mengembalikan stok. Teruskan kunjungannya, lalu koreksi lewat tukar barang atau " +
    "pembatalan kuitansi.",
  /**
   * Menyebut LANGKAH BERIKUTNYA, sepola dengan pesan hapus outlet di atas: yang membaca ini
   * sedang menyusun izin dan perlu tahu bahwa pencabutannya tetap mungkin — cukup beri izin
   * itu ke peran lain lebih dulu. "Tidak boleh dicabut" saja terbaca sebagai izin yang
   * dipaku permanen oleh sistem.
   */
  ROLE_LOCKOUT_FORBIDDEN:
    "Peran ini satu-satunya yang bisa mengatur pengguna & izin. Berikan izin itu ke peran " +
    "lain lebih dulu, baru cabut di sini.",
  REPORT_EXPORT_PERIOD_TOO_LONG:
    "Periode ekspor terlalu panjang. Persempit rentang tanggalnya lalu coba lagi.",
  REPORT_EXPORT_NOT_READY: "Berkas laporan belum selesai dirakit, tunggu sebentar",
  /**
   * Menyebut LANGKAH BERIKUTNYA, sebab job lama tidak bisa dihidupkan lagi: yang tersisa
   * hanyalah membuat ekspor baru dengan saringan yang sama.
   */
  REPORT_EXPORT_FILE_EXPIRED:
    "Berkas laporan ini sudah dibersihkan. Buat ulang ekspornya untuk mengunduh lagi.",
  REPORT_EXPORT_TOO_LARGE:
    "Laporan terlalu besar untuk satu berkas. Persempit periodenya atau tambahkan saringan.",
  REPORT_EXPORT_INTERRUPTED:
    "Perakitan berkas terhenti karena server dimulai ulang. Buat ulang ekspornya.",
  REPORT_EXPORT_FAILED: "Perakitan berkas laporan gagal, coba buat ulang",
  DOC_NO_GENERATION_FAILED: "Gagal membuat nomor dokumen, coba lagi",
};
