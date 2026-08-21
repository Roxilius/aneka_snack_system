import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Saldo stok per (produk, lokasi, kondisi) — cache BACA saja, sumber layar "Muatan van".
 *
 * **Kenapa di-cache sama sekali.** Isi van adalah daftar yang dibuka sales justru saat ia
 * berdiri di depan outlet, dan di situlah sinyal paling sering tidak ada. Layar yang
 * kosong tanpa jaringan berarti sales menawarkan barang dari ingatan — dan barang yang
 * dijanjikan padahal sudah habis adalah kunjungan kedua yang tidak perlu.
 *
 * **Kuncinya GABUNGAN tiga kolom, bukan `id`.** `GET /stock/balances` tidak mengembalikan
 * id baris: yang dikembalikannya adalah agregat per (produk, lokasi, kondisi), dan itu
 * memang identitas alaminya. Satu produk hadir beberapa kali di satu lokasi — sekali per
 * kondisi — dan menyatukannya di bawah satu kunci akan menghapus persis pemisahan yang
 * membuat layar ini ada: `GOOD` boleh dijual, `OBBF`/`SPOILED` tidak.
 *
 * **`location_id` ikut kunci meski layar ini hanya membaca van.** Endpointnya berfilter
 * lokasi, bukan khusus van, dan menghilangkan kolomnya berarti saldo gudang yang kelak
 * ikut ditarik akan menimpa saldo van tanpa satu pun tanda.
 *
 * Tak ada kolom `synced` maupun `client_id`, dan itu bukan kelalaian: saldo berubah
 * sebagai AKIBAT dokumen (van loading, quotation, opname), tak pernah ditulis langsung
 * dari perangkat. Penanda "belum terkirim" di sini akan mengiklankan jalur tulis yang
 * memang tidak ada.
 */
export const stockBalances = sqliteTable(
  "stock_balances",
  {
    productId: text("product_id").notNull(),
    locationId: text("location_id").notNull(),
    /** `GOOD` | `OBBF` | `SPOILED`. Vocabulary dijaga backend + skema contracts. */
    condition: text("condition").notNull(),
    /** OPSIONAL di respons — layar wajib punya cadangan, bukan baris tanpa nama. */
    productName: text("product_name"),
    locationName: text("location_name"),
    locationType: text("location_type"),
    /**
     * BISA MINUS — opname selisih kurang menghasilkannya (§5.4). `integer` polos, bukan
     * kolom bertanda positif: saldo minus justru baris yang paling perlu terlihat.
     */
    qty: integer("qty").notNull(),
    lastMovementAt: text("last_movement_at"),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.locationId, table.condition] }),
  ],
);

export type StockBalanceRow = typeof stockBalances.$inferSelect;
export type StockBalanceInsert = typeof stockBalances.$inferInsert;
