import { primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Draf isian layar rantai kunjungan (check-in → balance → slip → swap → pembayaran → checkout).
 *
 * **Kenapa disimpan di DB sama sekali.** State React hilang begitu prosesnya dibunuh, dan
 * proses aplikasi lapangan memang dibunuh: HP kehabisan baterai, OS mem-foreclose aplikasi
 * yang lama di latar, sales membuka kamera lalu kembali. Sales yang sudah mengetik tiga
 * produk di layar Stock in slip lalu menemukan layarnya kosong akan menghitung ulang rak
 * yang barusan dihitungnya — dan hitungan kedua kerap berbeda dari yang pertama.
 * Karena itu isian ditulis SAAT DIKETIK, bukan saat tombol Simpan ditekan.
 *
 * **Kuncinya (kunjungan, langkah), bukan `id`.** Rantainya dibuka mundur juga: menekan
 * kembali dari Slip harus memajang Balance beserta isiannya, jadi tiap langkah menyimpan
 * drafnya SENDIRI dan hidup berdampingan. Satu baris per kunjungan akan membuat langkah
 * berikutnya menimpa isian langkah sebelumnya — persis yang dicari saat menekan kembali.
 *
 * **`payload` JSON bebas, bentuknya milik LAYAR.** Tabel ini tidak tahu apa isi sebuah slip
 * dan tidak boleh tahu: menaruh kolom per isian berarti setiap langkah baru menuntut kolom
 * baru, dan draf adalah satu-satunya data di perangkat yang tak pernah dikirim apa adanya
 * ke server sehingga tak ada kontrak yang bisa dilanggarnya. Pembacaannya defensif —
 * lihat `visit-draft.mapper.ts`.
 *
 * Tak ada kolom `synced` maupun `client_id`, dan itu disengaja: draf TIDAK PERNAH dikirim
 * ke server. Yang dikirim adalah dokumen yang lahir darinya, lewat outbox, dan drafnya
 * dibuang begitu itu terjadi (`visitDraftsDao.clearStep`). Penanda "belum terkirim" di
 * sini akan mengiklankan jalur sinkron yang memang tidak ada.
 */
export const visitDrafts = sqliteTable(
  "visit_drafts",
  {
    activityId: text("activity_id").notNull(),
    /**
     * Nama langkah (mis. `SLIP`, `BALANCE`). `text` polos, bukan enum: rantai layarnya
     * masih tumbuh, dan mengunci daftarnya di lapisan DB berarti langkah baru menuntut
     * migrasi untuk sesuatu yang hanya dibaca layar itu sendiri.
     */
    step: text("step").notNull(),
    /** JSON isian layar. NOT NULL — baris tanpa isi tak punya alasan untuk ada. */
    payload: text("payload").notNull(),
    /** Waktu perangkat saat isian terakhir diketik; dipakai layar untuk menerangkan usia draf. */
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.activityId, table.step] })],
);

export type VisitDraftRow = typeof visitDrafts.$inferSelect;
export type VisitDraftInsert = typeof visitDrafts.$inferInsert;
