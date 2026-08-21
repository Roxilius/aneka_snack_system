import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

/**
 * Dokumen LAPANGAN milik sales (§6.2–6.4, §12) — biaya trip, permintaan top-up, kiriman
 * cargo, dan titipan.
 *
 * Keempatnya cache tulis-lewat: diisi dari hasil baca online DAN dari mutasi yang baru
 * dicatat di perangkat. Itulah guna kolom `synced` di setiap tabel — baris `false` adalah
 * yang masih mengantre di outbox, dan layar menandainya "menunggu terkirim" alih-alih
 * menyembunyikannya sampai jaringan kembali. Sales yang baru mencatat biaya harus
 * melihatnya SEKARANG; ia berdiri di depan bon yang baru dibayarnya.
 *
 * Baris anak (`items[]`) disimpan sebagai kolom JSON, mengikuti preseden `invoices.items`
 * — BUKAN empat tabel anak tersendiri. Server yang memiliki kebenarannya dan mobile hanya
 * menampilkan; tabel anak hanya menambah join tanpa menambah satu pun jawaban yang tak
 * bisa diperoleh dari JSON.
 *
 * Tiga tabel membawa `client_id`, dan itu bukan duplikat `id`. Ia menjawab pertanyaan yang
 * BERBEDA: apakah baris ini LAHIR di perangkat ini? Terisi hanya untuk dokumen yang dibuat
 * offline (nilainya `clientId` entri outbox); null untuk apa pun yang datang dari server.
 * Tanpa penanda itu, "baris belum tersinkron" tak bisa dibedakan dari "dokumen server yang
 * sedang menunggu pembaruan terkirim" — dan pembersihan antrean akan menghapus titipan
 * sungguhan yang kebetulan sedang menunggu pengambilan-sebagiannya dikirim.
 */

/** Biaya trip (§12.1). `photoUrl` sengaja TIDAK ada — backend JSON-only, lihat TECH_DEBT. */
export const tripExpenses = sqliteTable("trip_expenses", {
  id: text("id").primaryKey(),
  /**
   * Kosong sampai server menerbitkannya. Baris optimistic belum punya nomor dokumen, dan
   * mengarang nomor sementara di perangkat berarti sales menyebut nomor yang tak akan
   * pernah cocok dengan pembukuan.
   */
  docNo: text("doc_no"),
  tripId: text("trip_id").notNull(),
  category: text("category").notNull(),
  amount: integer("amount").notNull(),
  spentAt: text("spent_at").notNull(),
  notes: text("notes"),
  createdTz: text("created_tz").notNull(),
  /** Terisi hanya bila baris ini LAHIR offline; null untuk baris dari server. */
  clientId: text("client_id"),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type TripExpenseRow = typeof tripExpenses.$inferSelect;
export type TripExpenseInsert = typeof tripExpenses.$inferInsert;

/** Permintaan top-up (§6.3). Tidak menggerakkan stok — hanya permintaan. */
export const topupRequests = sqliteTable("topup_requests", {
  id: text("id").primaryKey(),
  tripId: text("trip_id").notNull(),
  requestedByUserId: text("requested_by_user_id"),
  requestedByUserName: text("requested_by_user_name"),
  destination: text("destination"),
  notes: text("notes"),
  status: text("status").notNull(),
  rejectReason: text("reject_reason"),
  cargoShipmentId: text("cargo_shipment_id"),
  requestedAt: text("requested_at").notNull(),
  items: text("items").notNull(), // JSON string TopupRequestItem[]
  createdTz: text("created_tz").notNull(),
  /** Terisi hanya bila baris ini LAHIR offline; null untuk baris dari server. */
  clientId: text("client_id"),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type TopupRequestRow = typeof topupRequests.$inferSelect;
export type TopupRequestInsert = typeof topupRequests.$inferInsert;

/**
 * Kiriman cargo (§6.2) — cache BACA saja dari sisi sales.
 *
 * Sales tidak pernah menerbitkan cargo (itu `cargo:create`, milik gudang); yang ia lakukan
 * adalah mengambilnya. Pengambilan tetap tidak punya tabel sendiri, tetapi efeknya BUKAN
 * lagi hanya `status`: sejak jumlah terima disimpan ujung-ke-ujung, tiga kolom di bawah
 * (`picked_at`, `pickup_notes`, `received_items`) ikut ditulis pada baris yang sama.
 *
 * Sebelumnya angka yang sudah dipegang perangkat dibuang begitu mutasinya mengantre,
 * sehingga riwayat hanya bisa memajang isi surat jalan dan tak pernah bisa menjawab
 * pertanyaan yang justru membuat sales membukanya: berapa yang benar-benar ia terima.
 */
export const cargoShipments = sqliteTable("cargo_shipments", {
  id: text("id").primaryKey(),
  docNo: text("doc_no").notNull(),
  tripId: text("trip_id").notNull(),
  topupRequestId: text("topup_request_id"),
  expedition: text("expedition"),
  trackingNo: text("tracking_no"),
  destinationCity: text("destination_city"),
  destinationLoket: text("destination_loket"),
  shippedAt: text("shipped_at"),
  estimatedArrivalAt: text("estimated_arrival_at"),
  /** Kilogram — PECAHAN, jadi `real`. Bukan `integer` seperti nominal Rupiah. */
  totalWeightKg: real("total_weight_kg"),
  status: text("status").notNull(),
  notes: text("notes"),
  items: text("items").notNull(), // JSON string PackingListItem[]
  pickedAt: text("picked_at"),
  /** Catatan SALES saat mengambil — bukan `notes`, yang milik gudang. */
  pickupNotes: text("pickup_notes"),
  /**
   * JSON string CargoReceivedItem[]; **null berarti "tidak tahu"**, bukan "tidak menerima
   * apa pun". Kiriman yang diambil sebelum kolom ini ada tetap bernilai null selamanya,
   * dan layar wajib membedakan keduanya — array kosong akan terbaca sebagai pengambilan
   * yang tak membawa satu pun barang.
   */
  receivedItems: text("received_items"),
  createdTz: text("created_tz").notNull(),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type CargoShipmentRow = typeof cargoShipments.$inferSelect;
export type CargoShipmentInsert = typeof cargoShipments.$inferInsert;

/**
 * Titipan (§6.4). **Titip = parkir stok, BUKAN konsinyasi** — barangnya tidak dijual.
 *
 * Disimpan tanpa penyaringan trip: titipan yang belum diambil bertahan MELEWATI penutupan
 * trip (UC-O-17 Alt-A), jadi cache yang dibersihkan per trip akan menghilangkan barang
 * perusahaan yang masih berada di tempat orang lain.
 */
export const stockTitips = sqliteTable("stock_titips", {
  id: text("id").primaryKey(),
  tripId: text("trip_id").notNull(),
  sourceLocationId: text("source_location_id"),
  titipLocationId: text("titip_location_id"),
  titipPlaceName: text("titip_place_name"),
  titipedAt: text("titiped_at").notNull(),
  notes: text("notes"),
  status: text("status").notNull(),
  items: text("items").notNull(), // JSON string StockTitipItem[]
  createdTz: text("created_tz").notNull(),
  /** Terisi hanya bila baris ini LAHIR offline; null untuk baris dari server. */
  clientId: text("client_id"),
  synced: integer("synced", { mode: "boolean" }).notNull().default(true),
});

export type StockTitipRow = typeof stockTitips.$inferSelect;
export type StockTitipInsert = typeof stockTitips.$inferInsert;
