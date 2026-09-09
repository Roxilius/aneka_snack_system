import { and, desc, eq } from "drizzle-orm";
import type { Activity } from "@anekasnack/types";
import { db } from "../client";
import { activities } from "../schema/activities";
import { syncMeta } from "../schema/sync-meta";
import {
  activitiesToDomain,
  activityToRow,
  pendingActivityIds,
} from "../mappers/activities.mapper";

/**
 * DAO cache kunjungan (§7) — sumber penanda "sudah dikunjungi" di Rencana kunjungan.
 *
 * Sejak 21 Agu 2026 ia punya jalur TULIS optimistic (`insertPending`): `POST /activities`
 * sudah ada, dan check-in yang dicatat di lapangan harus terlihat SEKETIKA — sales sedang
 * berdiri di depan tokonya, dan layar yang kosong sampai ada sinyal akan membuatnya
 * mengetuk check-in dua kali.
 *
 * Baris `kind = WALK_IN` IKUT disimpan meski penanda outlet tidak memakainya: yang
 * dibaca adalah satu lini masa per trip apa adanya, dan menyaring di sisi tulis membuat
 * cache diam-diam berbeda dari jawaban server — pemakai berikutnya (mis. daftar
 * penjualan walk-in) akan mengira trip itu memang tak punya satu pun.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
/**
 * Kunci penanda "kunjungan trip ini pernah ditarik ke perangkat".
 *
 * Per TRIP, bukan satu penanda global: perangkat yang menyimpan sisa trip kemarin tetap
 * belum tahu apa-apa tentang trip hari ini, dan penanda global akan mengaku sudah.
 */
const fetchedKey = (tripId: string) => `activities.fetchedAt.${tripId}`;

export const activitiesDao = {
  /**
   * Query kunjungan yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`.
   *
   * TIDAK disaring per trip, sengaja: `useLiveQuery` menerima query yang dirakit sekali,
   * sedangkan trip aktif berganti saat sinkron berjalan. Penyaringannya dilakukan
   * pemakainya terhadap trip yang sedang dipegangnya — lihat `useOutletVisits`.
   */
  activitiesQuery() {
    return db.select().from(activities).orderBy(desc(activities.checkInAt));
  },

  /** Row hasil `activitiesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: activitiesToDomain,

  /** Id kunjungan yang belum tersinkron, dari kumpulan baris yang SAMA. */
  toPendingIds: pendingActivityIds,

  listByTrip(tripId: string): Activity[] {
    return activitiesToDomain(
      db
        .select()
        .from(activities)
        .where(eq(activities.tripId, tripId))
        .orderBy(desc(activities.checkInAt))
        .all(),
    );
  },

  /**
   * Potret kunjungan SATU trip: baris trip itu dibuang lebih dulu, lalu diisi ulang.
   *
   * Bukan `upsertMany`, dan bedanya nyata: kunjungan bisa DIBATALKAN di web
   * (`POST /activities/{id}/cancel`, §7.4). Dengan upsert, kunjungan yang sudah dicabut
   * tetap menetap di perangkat dan outlet-nya terus bertanda "sudah dikunjungi" —
   * penanda yang justru menyesatkan, sebab yang dicari sales adalah mana yang BELUM.
   *
   * Cakupannya sengaja dibatasi per trip: trip lain tidak ikut terhapus oleh jawaban
   * yang memang tidak menyebutnya.
   */
  replaceForTrip(tripId: string, items: Activity[]): void {
    /*
     * Hanya baris SERVER yang dibuang. Kunjungan yang baru dicatat di perangkat dan belum
     * terkirim harus selamat dari penyegaran — kalau ikut terhapus, check-in yang dilakukan
     * di daerah tanpa sinyal akan LENYAP dari layar begitu sinyal kembali sesaat, tepat
     * sebelum antreannya sempat terkirim.
     */
    db
      .delete(activities)
      .where(and(eq(activities.tripId, tripId), eq(activities.synced, true)))
      .run();
    for (const activity of items) {
      /*
       * Buang-lalu-sisipkan per id: baris optimistic BERBAGI id dengan versi servernya
       * (id-nya memang dibuat perangkat), jadi tanpa ini penyisipan menabrak primary key
       * dan seluruh penyegaran gagal justru pada kunjungan yang baru saja terkirim.
       */
      db.delete(activities).where(eq(activities.id, activity.id)).run();
      db.insert(activities).values(activityToRow(activity)).run();
    }
  },

  /**
   * Kunjungan yang lahir dari check-in di perangkat — ditandai belum tersinkron.
   *
   * Id-nya id yang SAMA dengan yang dikirim ke server (keputusan id-dari-klien), jadi tidak
   * ada `clientId` yang perlu disimpan dan tidak ada `prunePending` yang perlu dijalankan:
   * jawaban server menimpanya lewat `replaceForTrip` di atas.
   */
  /**
   * Buang baris kunjungan yang entri antreannya dibatalkan.
   *
   * Disaring `synced = false` sebagai pagar, bukan sekadar menurut id: kunjungan yang
   * SUDAH terkirim tak boleh hilang dari perangkat lewat jalur ini. Pembatalannya urusan
   * `POST /activities/{id}/cancel` (§7.4) — dan menghapus barisnya di sini hanya
   * menghilangkan jejaknya di aplikasi sementara dokumennya tetap hidup di kantor.
   */
  removePending(id: string): void {
    db
      .delete(activities)
      .where(and(eq(activities.id, id), eq(activities.synced, false)))
      .run();
  },

  insertPending(activity: Activity): void {
    db.delete(activities).where(eq(activities.id, activity.id)).run();
    db.insert(activities).values(activityToRow(activity, false)).run();
  },

  /**
   * Tandai kunjungan sudah DITUTUP — optimistic, saat checkout-nya mengantre (§10.A.1).
   *
   * <b>Barisnya TIDAK ditandai `synced = false`.</b> Yang berubah cuma STATUS-nya, bukan
   * keberadaan dokumennya: kunjungan itu sendiri boleh saja sudah lama dikenal server.
   * Menurunkannya jadi belum-tersinkron akan membuat `replaceForTrip` berhenti membuangnya
   * dan penyegaran berikutnya tak pernah bisa meluruskan statusnya.
   *
   * Disaring `status = 'STARTED'` supaya pemanggilan kedua (retry layar, ketukan ganda) tidak
   * menggeser `completedAt` kunjungan yang penutupannya sudah tercatat lebih dulu.
   */
  markCompleted(id: string, completedAt: string): void {
    db
      .update(activities)
      .set({ status: "COMPLETED", completedAt })
      .where(and(eq(activities.id, id), eq(activities.status, "STARTED")))
      .run();
  },

  /**
   * Kembalikan kunjungan ke keadaan terbuka — dipakai saat entri checkout DIBATALKAN.
   *
   * Disaring `status = 'COMPLETED'`: kunjungan yang batal (`CANCELED`) tak boleh dihidupkan
   * lagi lewat jalur ini, dan pembatalannya memang datang dari kantor (§7.4).
   */
  unmarkCompleted(id: string): void {
    db
      .update(activities)
      .set({ status: "STARTED", completedAt: null })
      .where(and(eq(activities.id, id), eq(activities.status, "COMPLETED")))
      .run();
  },

  /**
   * Tandai kunjungan DIBATALKAN — sesudah server menjawab, bukan optimistic (§7.4).
   *
   * <b>Bedanya dengan `markCompleted` bukan selera.</b> Checkout mengantre, jadi barisnya
   * ditandai lebih dulu supaya sales melihat akibat ketukannya; pembatalan ONLINE-ONLY, dan
   * boleh-tidaknya ia terjadi baru diketahui setelah server memeriksa kuitansi dan saldo van.
   * Menandainya lebih dulu berarti kunjungan terbaca "Dibatalkan" pada penolakan yang justru
   * paling mungkin — dan sales sudah berjalan ke outlet berikutnya saat itu.
   *
   * Disaring `status = 'STARTED'`, sejalan dengan pagar server: yang sudah ditutup maupun
   * sudah batal tak berpindah ke sini. Barisnya TIDAK ditandai `synced = false` — alasan yang
   * sama dengan `markCompleted`: yang berubah statusnya, bukan keberadaan dokumennya, dan
   * menurunkannya akan membuat `replaceForTrip` berhenti membuangnya.
   */
  markCanceled(id: string, canceledAt: string, cancelReason: string): void {
    db
      .update(activities)
      .set({ status: "CANCELED", canceledAt, cancelReason })
      .where(and(eq(activities.id, id), eq(activities.status, "STARTED")))
      .run();
  },

  /**
   * Catat bahwa daftar kunjungan trip ini SUDAH pernah dijawab server — dipanggil sesudah
   * `replaceForTrip`, termasuk saat jawabannya KOSONG.
   *
   * Justru jawaban kosong itu alasannya ada: tanpa penanda, "trip ini belum punya satu pun
   * kunjungan" dan "kunjungan trip ini belum pernah tertarik ke sini" menghasilkan tabel yang
   * sama persis, dan layar terpaksa memperingatkan keduanya — termasuk trip yang datanya
   * sudah lengkap dan memang baru dimulai.
   */
  markFetched(tripId: string, at: string): void {
    db
      .insert(syncMeta)
      .values({ key: fetchedKey(tripId), value: at })
      .onConflictDoUpdate({ target: syncMeta.key, set: { value: at } })
      .run();
  },

  /** Query penanda di atas — bentuk yang dibutuhkan `useLiveQuery`. */
  fetchMarkersQuery() {
    return db.select().from(syncMeta);
  },

  /** Apakah trip ini sudah pernah dijawab server, dibaca dari hasil `fetchMarkersQuery()`. */
  toFetched(rows: { key: string }[], tripId: string | null): boolean {
    return tripId ? rows.some((row) => row.key === fetchedKey(tripId)) : false;
  },

  find(id: string): Activity | null {
    return activitiesToDomain(db.select().from(activities).where(eq(activities.id, id)).all())[0] ?? null;
  },
};
