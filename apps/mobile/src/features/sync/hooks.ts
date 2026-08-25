import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import type { OutboxEntry } from "@/src/core/types";
import { activitiesDao, catalogDao, outboxDao, outletsDao, syncMetaDao, tripsDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { labelProduk } from "@/src/shared/lib/product-label";
import { buildVisitQueue, type VisitQueue } from "./visit-queue";
import { groupOf } from "./queue-groups";
import { isPushing } from "@/src/sync/engine";

/**
 * Screen → hook → DAO. Setiap hook MENGANOTASI return type secara eksplisit: tanpa itu
 * inferensi bisa membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang, dan
 * lint tak akan menangkapnya karena memang tak ada impor yang salah.
 *
 * Hook di sini beririsan dengan yang ada di `features/profile` dan `features/dashboard`,
 * dan itu disengaja: impor lintas-fitur dilarang dan ditegakkan lint. Yang dipakai
 * bersama adalah DAO-nya — lapisan yang memang boleh dipakai ketiganya.
 */

/** Reaktif: mutasi yang masih mengantre. */
export function usePendingOutbox(): OutboxEntry[] {
  const { data } = useLiveQuery(outboxDao.pendingQuery());
  return outboxDao.toDomain(data);
}

/**
 * Reaktif: mutasi yang BERHENTI mencoba.
 *
 * Dipisah dari antrean biasa karena artinya berbeda secara mendasar. Yang `pending` akan
 * terkirim sendiri begitu ada sinyal; yang `needs_review` tidak akan pernah — ia ditolak
 * server atau payload-nya rusak, dan menunggu lebih lama tidak mengubah apa pun. Menyatukan
 * keduanya dalam satu angka membuat sales menunggu sesuatu yang tak akan datang.
 */
export function useNeedsReviewOutbox(): OutboxEntry[] {
  const { data } = useLiveQuery(outboxDao.needsReviewQuery());
  return outboxDao.toDomain(data);
}

/**
 * Waktu sinkron terakhir yang BERHASIL, dibaca ulang saat layar mendapat fokus dan
 * setiap kali `tandaiBerubah()` dipanggil (yaitu setelah satu siklus sync selesai).
 *
 * `sync_meta` adalah satu baris kunci-nilai, bukan daftar yang berubah terus-menerus;
 * menempelkan langganan reaktif padanya menambah mesin tanpa menambah kebenaran.
 *
 * `null` = perangkat ini belum pernah menarik data. Keadaan yang SAH, dan layar wajib
 * mengatakannya begitu alih-alih memajang tanggal karangan.
 */
export function useLastSyncedAt(): { value: string | null; tandaiBerubah: () => void } {
  const [value, setValue] = useState<string | null>(() => syncMetaDao.getSyncedAt());
  const tandaiBerubah = useCallback(() => setValue(syncMetaDao.getSyncedAt()), []);

  useFocusEffect(tandaiBerubah);

  return { value, tandaiBerubah };
}

/**
 * Nama produk menurut katalog yang ada DI PERANGKAT ini — dibaca SEKALI di layar lalu
 * dioperkan ke tiap baris antrean sebagai prop.
 *
 * Salinan dari hook senama di `features/cargo`, dan itu disengaja: impor lintas-fitur
 * dilarang dan ditegakkan lint, sedangkan yang dipakai bersama — `catalogDao` dan
 * `labelProduk` — memang sudah berada di lapisan yang boleh dipakai keduanya.
 *
 * Alasan ia dipanggil di layar dan bukan di dalam baris tetap sama: memanggilnya per baris
 * berarti satu langganan `useLiveQuery` atas SELURUH katalog untuk setiap entri antrean.
 *
 * Cadangannya `labelProduk` — produk yang tak ada di katalog perangkat MENGAKU tidak
 * dikenali alih-alih memuntahkan UUID, yang tak bisa ditindaklanjuti siapa pun di lapangan.
 */
export function useNamaProduk(): (productId: string) => string {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  const peta = useMemo(
    () => new Map(catalogDao.toDomain(data).map((p) => [p.id, p.name])),
    [data],
  );
  return useCallback((productId: string) => labelProduk(peta.get(productId)), [peta]);
}

/** Selang penjajakan `isPushing()` — cukup rapat untuk terasa, cukup jarang untuk gratis. */
const SELANG_JAJAK_MS = 500;

/**
 * Apakah satu siklus push sedang berjalan.
 *
 * DIJAJAKI berkala, bukan dilanggan: `sync/engine` menyimpan flag-nya sebagai variabel
 * modul karena ia guard re-entrancy milik mesin sync, bukan state UI — dan menaikkannya
 * jadi store berarti setiap pemicu sync (netinfo, tombol, bootstrap) ikut memikul
 * pemeliharaannya. Yang membutuhkannya cuma layar ini.
 *
 * Yang dijaganya: tombol Batalkan & Coba lagi mati selama pengiriman berlangsung. Entri
 * yang dihapus tepat saat sedang dikirim bisa saja SUDAH diterima server, dan perangkat
 * tak akan pernah tahu yang mana — yang tersisa hanya dokumen di server tanpa jejak apa pun
 * di aplikasi. Push bisa dimulai tanpa layar ini menekan apa-apa (netinfo memicunya begitu
 * sinyal kembali), jadi menandai tombol lewat state tombol Sinkron saja tidak cukup.
 *
 * Penjajakan berhenti saat tab kehilangan fokus — tak ada tombol untuk dimatikan di layar
 * yang tidak terlihat.
 */
export function useSedangPush(): boolean {
  const [aktif, setAktif] = useState(false);
  const [terlihat, setTerlihat] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setTerlihat(true);
      return () => setTerlihat(false);
    }, []),
  );

  useEffect(() => {
    if (!terlihat) return;
    setAktif(isPushing());
    const timer = setInterval(() => setAktif(isPushing()), SELANG_JAJAK_MS);
    return () => clearInterval(timer);
  }, [terlihat]);

  return aktif;
}

/** Tak ada trip berjalan = tak ada kartu kunjungan, dan itu jawaban yang sah. */
const ANTREAN_KUNJUNGAN_KOSONG: VisitQueue = { cards: [], lainnya: [] };

/**
 * Potret antrean kunjungan trip berjalan, dikelompokkan per outlet.
 *
 * Tiga langganan dirakit di sini alih-alih di dalam `buildVisitQueue`: fungsi itu murni dan
 * bisa dibaca tanpa mengenal SQLite, dan itu pula yang membuat aturan langkahnya bisa
 * diperiksa dengan mata. Hook-nya yang mengurus reaktivitas.
 */
export function useVisitQueue(): VisitQueue {
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());
  const trip = useMemo(() => tripsDao.toTripDomain(tripRows)[0] ?? null, [tripRows]);

  /*
   * `deps: [sejak]` WAJIB — lihat `outboxDao.sinceQuery`. Pada render pertama `trip` masih
   * null, jadi tanpa deps langganannya menempel pada rentang kosong selamanya dan seluruh
   * bagian kunjungan tampil kosong pada perangkat yang antreannya justru penuh.
   */
  const sejak = trip?.plannedStartDate ?? "";
  const { data: entryRows } = useLiveQuery(outboxDao.sinceQuery(sejak), [sejak]);

  const { data: activityRows } = useLiveQuery(activitiesDao.activitiesQuery());
  const { data: outletRows } = useLiveQuery(outletsDao.outletsQuery());

  return useMemo(() => {
    if (!trip) return ANTREAN_KUNJUNGAN_KOSONG;

    const kunjungan = activitiesDao
      .toDomain(activityRows)
      .filter((activity) => activity.tripId === trip.id);

    const nama = new Map(outletsDao.toDomain(outletRows).map((outlet) => [outlet.id, outlet.name]));

    return buildVisitQueue(
      outboxDao.toDomain(entryRows).filter((entry) => groupOf(entry.entity) === "VISIT"),
      kunjungan,
      /*
       * Outlet yang tak ada di katalog perangkat TETAP berkartu, dengan nama seadanya.
       * Menjatuhkannya berarti menyembunyikan kunjungan yang belum terkirim hanya karena
       * penyegaran katalognya tertinggal — persis keadaan yang paling mungkin terjadi pada
       * outlet yang baru dibuat sales sendiri di lapangan.
       */
      (outletId) => nama.get(outletId) ?? "Outlet tanpa nama",
    );
  }, [trip, entryRows, activityRows, outletRows]);
}
