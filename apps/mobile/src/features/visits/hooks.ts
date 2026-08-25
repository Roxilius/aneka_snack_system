import { useMemo } from "react";
import type { Outlet, Trip, UUID } from "@anekasnack/types";
import { activitiesDao, outletsDao, tripsDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { cacahKunjungan, petaKunjungan, type VisitStatus } from "./visit-status";

/**
 * Screen → hook → DAO. Seluruh bacaan REAKTIF terhadap SQLite, jadi daftar ini terisi
 * sendiri begitu sinkron selesai tanpa layar perlu ditutup dan dibuka lagi.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

/**
 * Trip berjalan — layar ini memakainya untuk nama rute dan untuk membedakan "belum ada
 * trip" dari "rute kosong".
 *
 * Berdiri sendiri, tidak diimpor dari `features/trip`: impor lintas-fitur dilarang dan
 * ditegakkan lint, sedangkan `shared/` tidak boleh mengimpor `db/`. Yang dipakai bersama
 * adalah `tripsDao` — lapisan yang memang boleh dibaca setiap fitur. Alasan lengkap pilihan
 * ini ada di `features/trip/hooks.ts`.
 */
export function useCurrentTrip(): { data: Trip | null } {
  const { data } = useLiveQuery(tripsDao.activeTripQuery());
  return { data: useMemo(() => tripsDao.toTripDomain(data)[0] ?? null, [data]) };
}

/**
 * Referensi array kosong yang STABIL. Tanpa ini, `?? []` melahirkan array baru tiap render
 * dan `useMemo` di bawahnya menghitung ulang setiap kali — pada layar yang isinya justru
 * tidak berubah.
 */
const TANPA_OUTLET: UUID[] = [];

/**
 * Susunan outlet pada rute trip aktif — masukan layar "Rencana kunjungan".
 *
 * Tiga hal yang perlu diketahui pemakainya:
 *
 * 1. **Urutannya TIDAK diurutkan ulang di sini.** `outletsInRoute` datang dari
 *    `/sync/pull` sudah dalam `sequenceOrder` yang ditetapkan server (§15.1), dan itulah
 *    urutan kunjungan yang direncanakan. Mengurutkannya ulang menurut nama atau kota akan
 *    memajang rencana yang tidak pernah dibuat siapa pun.
 * 2. **Outlet yang tidak ada di cache DIHITUNG, bukan dilewati diam-diam.** Rute berisi 12
 *    id sementara hanya 9 yang tersalin bukan rute yang berisi 9 outlet — itu perangkat
 *    yang belum tuntas menyinkron, dan layar harus bisa mengatakannya.
 * 3. **Keduanya reaktif** terhadap SQLite, jadi daftar ini terisi sendiri begitu sinkron
 *    selesai tanpa layar perlu ditutup dan dibuka lagi.
 */
export function useRouteOutlets(): {
  outletIds: UUID[];
  outlets: Outlet[];
  hilang: number;
  cacheKosong: boolean;
} {
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());
  const { data: outletRows } = useLiveQuery(outletsDao.outletsQuery());

  const outletIds = useMemo(
    () => tripsDao.toDomain(tripRows)[0]?.outletsInRoute ?? TANPA_OUTLET,
    [tripRows],
  );
  const semua = useMemo(() => outletsDao.toDomain(outletRows), [outletRows]);

  const { outlets, hilang } = useMemo(() => {
    const peta = new Map(semua.map((o) => [o.id, o]));
    const urut: Outlet[] = [];
    let belumTersalin = 0;
    for (const id of outletIds) {
      const outlet = peta.get(id);
      if (outlet) urut.push(outlet);
      else belumTersalin += 1;
    }
    return { outlets: urut, hilang: belumTersalin };
  }, [semua, outletIds]);

  return { outletIds, outlets, hilang, cacheKosong: semua.length === 0 };
}

/**
 * Peta `outletId` → penanda kunjungan pada trip AKTIF, plus cacahnya.
 *
 * Dipisah dari `useRouteOutlets` alih-alih ditempelkan padanya, sebab keduanya menjawab
 * pertanyaan yang berbeda dan berubah pada waktu yang berbeda: susunan rute datang dari
 * `/sync/pull` dan hampir tak pernah berganti di tengah hari, sedangkan kunjungan berubah
 * setiap kali `GET /activities` ditarik ulang.
 *
 * `belumAdaData` MEMBEDAKAN "tak ada satu pun kunjungan" dari "kunjungan belum pernah
 * tertarik ke perangkat ini". Keduanya menghasilkan peta kosong, tetapi hanya yang kedua
 * berarti seluruh penanda di layar tidak bisa dipercaya — dan layar harus bisa
 * mengatakannya alih-alih memajang belasan baris "belum dikunjungi" yang terlihat
 * meyakinkan.
 *
 * **Pembedaan itu sempat MUSTAHIL, dan itu bug yang diperbaiki 21 Agu 2026.** Dulu ia
 * dihitung dari "adakah baris untuk trip ini" — persis pertanyaan yang tidak bisa
 * membedakan keduanya, sebab jawabannya sama-sama "tidak ada". Akibatnya peringatan itu
 * muncul di SETIAP trip yang belum ada kunjungannya, yakni setiap trip yang baru dimulai,
 * bahkan sesudah sinkron berhasil. Peringatan yang selalu muncul berhenti dibaca — dan
 * kelak, saat perangkat benar-benar belum menarik apa pun, tak ada yang menoleh.
 *
 * Yang dipakai sekarang PENANDA PENARIKAN (`activities.fetchedAt.<tripId>`), ditulis
 * `refreshActivities` sesudah server menjawab — termasuk saat jawabannya kosong.
 */
export function useOutletVisits(): {
  status: Map<UUID, VisitStatus>;
  dikunjungi: number;
  tutup: number;
  berlangsung: number;
  belumAdaData: boolean;
} {
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());
  const { data: activityRows } = useLiveQuery(activitiesDao.activitiesQuery());
  const { data: markerRows } = useLiveQuery(activitiesDao.fetchMarkersQuery());

  const tripId = useMemo(() => tripsDao.toDomain(tripRows)[0]?.id ?? null, [tripRows]);
  const semua = useMemo(() => activitiesDao.toDomain(activityRows), [activityRows]);

  const status = useMemo(
    () => (tripId ? petaKunjungan(semua, tripId) : new Map<UUID, VisitStatus>()),
    [semua, tripId],
  );

  return {
    ...cacahKunjungan(status),
    status,
    /*
     * Penandanya per TRIP: cache boleh memuat sisa trip sebelumnya, dan penarikan trip
     * kemarin tidak mengatakan apa pun tentang trip yang sedang berjalan. Tanpa trip aktif,
     * tak ada yang bisa dipercaya sama sekali.
     */
    belumAdaData: !activitiesDao.toFetched(markerRows, tripId),
  };
}
