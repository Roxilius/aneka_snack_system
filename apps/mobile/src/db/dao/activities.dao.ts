import { desc, eq } from "drizzle-orm";
import type { Activity } from "@anekasnack/types";
import { db } from "../client";
import { activities } from "../schema/activities";
import { activitiesToDomain, activityToRow } from "../mappers/activities.mapper";

/**
 * DAO cache kunjungan (§7) — sumber penanda "sudah dikunjungi" di Rencana kunjungan.
 *
 * Hanya punya bentuk BACA + satu penulis. Tidak ada `insertPending` seperti dokumen
 * lapangan: `POST /activities` belum ada (T-2), jadi tak ada mutasi yang bisa melahirkan
 * baris optimistic di sini — dan menyediakan penulisnya lebih dulu berarti memajang
 * jalur yang tak bisa ditempuh siapa pun.
 *
 * Baris `kind = WALK_IN` IKUT disimpan meski penanda outlet tidak memakainya: yang
 * dibaca adalah satu lini masa per trip apa adanya, dan menyaring di sisi tulis membuat
 * cache diam-diam berbeda dari jawaban server — pemakai berikutnya (mis. daftar
 * penjualan walk-in) akan mengira trip itu memang tak punya satu pun.
 *
 * KONTRAK: keluaran DAO SELALU tipe DOMAIN, tak pernah bentuk row.
 */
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
    db.delete(activities).where(eq(activities.tripId, tripId)).run();
    for (const activity of items) {
      db.insert(activities).values(activityToRow(activity)).run();
    }
  },
};
