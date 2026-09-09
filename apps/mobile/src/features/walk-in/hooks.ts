import { useMemo } from "react";
import type { Activity, UUID } from "@anekasnack/types";
import { activitiesDao, tripsDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";

/**
 * Bacaan hub WALK-IN — screen → hook → DAO, seluruhnya REAKTIF terhadap SQLite.
 *
 * <b>Fitur ini berdiri terpisah dari `features/activity`</b>, sejajar dengan `features/check-in`,
 * `features/slip`, `features/payment`, dan `features/checkout`: satu fitur = satu tempat yang
 * bisa dituju sales. Yang dijawabnya pun berbeda lingkup — hub outlet berbicara tentang satu
 * TOKO, hub ini tentang satu TRIP.
 *
 * Karena `features/*` dilarang saling impor, hook di bawah KEMBAR dengan
 * `useOutletActivities`. Yang dipakai bersama adalah lapisan DAO-nya, bukan hook-nya — pola
 * yang sama dengan `useOutlet` yang sudah kembar di `features/activity` dan
 * `features/check-in`.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa membocorkan
 * bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan menangkapnya karena
 * memang tak ada impor yang salah.
 */

/**
 * Penjualan WALK-IN pada trip berjalan (26 Agu 2026).
 *
 * <b>`open` berupa DAFTAR, bukan satu — dan itu bedanya yang paling menentukan dari hub
 * outlet.</b> Satu outlet paling banyak punya satu kunjungan terbuka, sehingga hub-nya bisa
 * melempar sales ke sana tanpa bertanya. Di depan van tidak begitu: sales boleh melayani
 * pembeli kedua sementara penjualan pertama belum lunas, dan lemparan otomatis akan membuka
 * penjualan yang bukan yang sedang dihadapinya.
 */
export function useWalkInActivities(): {
  open: Activity[];
  history: Activity[];
  pendingIds: Set<UUID>;
  tripId: UUID | null;
} {
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());
  const { data: activityRows } = useLiveQuery(activitiesDao.activitiesQuery());

  const tripId = useMemo(() => tripsDao.toDomain(tripRows)[0]?.id ?? null, [tripRows]);
  const all = useMemo(() => activitiesDao.toDomain(activityRows), [activityRows]);
  const pendingIds = useMemo(
    () => new Set(activitiesDao.toPendingIds(activityRows)),
    [activityRows],
  );

  const history = useMemo(() => {
    if (!tripId) return [];
    return all
      .filter((activity) => activity.tripId === tripId && activity.kind === "WALK_IN")
      .sort((a, b) => b.checkInAt.localeCompare(a.checkInAt));
  }, [all, tripId]);

  /*
   * `serviceType` sengaja TIDAK ikut disyaratkan, berbeda dari hub outlet. Walk-in mustahil
   * ber-`CLOSED` — DDL menolaknya lewat CHECK `kind = 'OUTLET_VISIT' OR service_type =
   * 'NORMAL'`, dan usecase memaksanya `NORMAL` — jadi syarat itu hanya akan menyalin aturan
   * yang sudah dijamin di dua tempat lain.
   */
  const open = useMemo(
    () => history.filter((activity) => activity.status === "STARTED"),
    [history],
  );

  return { open, history, pendingIds, tripId };
}
