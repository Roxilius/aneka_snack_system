import { sqliteTable, text, primaryKey } from "drizzle-orm/sqlite-core";

/**
 * Cache dokumen BALANCE STOCK — datang dari `/sync/pull` (§15.1), 23 Agu 2026.
 *
 * <b>Kenapa tabel ini lahir belakangan.</b> Slip punya tabelnya sendiri sejak awal, invoice
 * juga; balance tidak. Selama sisi TULIS-nya belum ada, itu tak terasa — tak ada yang bisa
 * dibaca. Begitu aplikasi memajang riwayat per kunjungan, ketiadaannya berakibat keras:
 * satu-satunya jejak balance di perangkat adalah payload entri antreannya sendiri, yang
 * hidup hanya di perangkat yang mencatatnya dan hilang permanen begitu sales ganti HP atau
 * menghapus data lokal.
 *
 * <b>Kunci gabungan (activity, quotation), bukan id dokumen.</b> Dokumen balance memang TIDAK
 * punya id sendiri di server — yang ber-id adalah baris returnya. Pasangan inilah pengenalnya,
 * dan satu kunjungan boleh memuat lebih dari satu balance untuk slip yang berbeda.
 *
 * `return_items` disimpan sebagai JSON, pola yang sama dengan `quotations.items` dan
 * `invoices.items`: barisnya hanya dibaca bersama dokumennya, tak pernah disaring sendiri.
 */
export const visitBalances = sqliteTable(
  "visit_balances",
  {
    activityId: text("activity_id").notNull(),
    /**
     * Slip yang ditutupnya — bisa lahir di kunjungan dan TRIP yang lain sama sekali.
     *
     * SQLite memperlakukan NULL sebagai nilai yang berbeda dalam PRIMARY KEY gabungan, jadi
     * dua dokumen ber-quotation null di satu kunjungan bisa berdampingan. Itu tak pernah
     * terjadi dari penulis yang ada, dan dibiarkan begitu alih-alih dipaksa: memaksanya
     * berarti membuang salah satu dokumen diam-diam.
     */
    quotationId: text("quotation_id"),
    notes: text("notes"),
    createdAt: text("created_at"),
    /** DIWARISI kunjungannya — tabel returnya di server tak punya kolom zona sendiri. */
    createdTz: text("created_tz").notNull(),
    /** JSON `VisitReturnLine[]`; baris ber-qty 0/0/0 IKUT dan tak boleh disaring. */
    returnItems: text("return_items").notNull(),
    /**
     * JSON `string[]` — foto bukti perhitungan di rak (24 Agu 2026), OPSIONAL.
     *
     * Berisi URI LOKAL selama fotonya belum terunggah (§17.3).
     */
    photoUrls: text("photo_urls"),
  },
  (table) => [primaryKey({ columns: [table.activityId, table.quotationId] })],
);

export type VisitBalanceRow = typeof visitBalances.$inferSelect;
export type VisitBalanceInsert = typeof visitBalances.$inferInsert;
