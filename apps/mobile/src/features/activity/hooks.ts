import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import type { Activity, Outlet, Quotation, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  invoicesDao,
  outboxDao,
  outletsDao,
  quotationsDao,
  receiptsDao,
  swapsDao,
  syncMetaDao,
  tripsDao,
  visitBalancesDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";
import {
  rakitPiutangOutlet,
  tanggalLokal,
  type PiutangOutlet,
} from "@/src/db/read/receivables";
import { systemClock } from "@/src/adapters/system";
import { pendingEntriesOfVisit } from "@/src/shared/lib/visit-outbox";

/**
 * Screen → hook → DAO. Seluruh bacaan REAKTIF terhadap SQLite, jadi layar terisi sendiri
 * begitu check-in tersimpan maupun begitu sinkron selesai — tanpa perlu ditutup dan dibuka.
 *
 * <b>Fitur ini berdiri terpisah dari `features/visits`</b>, dan itu bukan pembagian
 * sembarang: yang itu menjawab "outlet mana lagi yang harus didatangi" (rencana rute),
 * sedangkan yang ini menjawab "apa yang saya kerjakan DI outlet ini". Keduanya berubah pada
 * waktu yang berbeda dan dibuka pada momen yang berbeda. `features/*` dilarang saling
 * impor, jadi apa yang dipakai bersama dibaca dari `db/dao` — lapisan yang memang boleh
 * disentuh setiap fitur.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan
 * menangkapnya karena memang tak ada impor yang salah.
 */

/**
 * Kunjungan pada SATU outlet di trip berjalan.
 *
 * Tiga keluarannya sengaja dipisah karena menjawab pertanyaan yang berbeda:
 *
 * - `open` — kunjungan `NORMAL` + `STARTED` di outlet ini; ia yang membuat layar
 *   menampilkan alur kerja alih-alih form check-in. Hanya SATU yang dianggap terbuka meski
 *   datanya memuat lebih (server sengaja tidak melarangnya, keputusan 21 Agu 2026), dan
 *   yang dipilih adalah yang TERBARU — itulah yang baru saja dibuat sales.
 * - `history` — seluruh kunjungan outlet ini pada trip yang sama, terbaru dulu. Satu outlet
 *   boleh didatangi dua kali (tutup saat pergi, buka saat pulang), dan yang pertama tetap
 *   bagian dari cerita hari itu.
 * - `pendingIds` — kunjungan yang masih mengantre. Dibaca dari baris yang SAMA, jadi tidak
 *   ada langganan kedua atas tabel yang sama.
 */
export function useOutletActivities(outletId: UUID | null): {
  open: Activity | null;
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
    if (!tripId || !outletId) return [];
    return all
      .filter((activity) => activity.tripId === tripId && activity.outletId === outletId)
      .sort((a, b) => b.checkInAt.localeCompare(a.checkInAt));
  }, [all, tripId, outletId]);

  const open = useMemo(
    () =>
      history.find(
        (activity) => activity.status === "STARTED" && activity.serviceType === "NORMAL",
      ) ?? null,
    [history],
  );

  return { open, history, pendingIds, tripId };
}

/** Satu outlet dari cache — layar memakainya untuk nama, alamat, dan statusnya. */
export function useOutlet(outletId: UUID | null): { data: Outlet | null } {
  const { data } = useLiveQuery(outletsDao.outletsQuery());
  return {
    data: useMemo(
      () =>
        outletId
          ? (outletsDao.toDomain(data).find((outlet) => outlet.id === outletId) ?? null)
          : null,
      [data, outletId],
    ),
  };
}

/**
 * Slip yang masih terbuka di outlet ini — penentu langkah mana yang bisa ditempuh.
 *
 * Dibaca dari `db/dao`, BUKAN diimpor dari `features/balance-stock`: `features/*` dilarang
 * saling impor, dan yang dipakai bersama memang lapisan DAO. Yang berpindah lewat route
 * adalah layarnya, bukan datanya.
 */
export function useOpenQuotation(outletId: UUID | null): { data: Quotation | null } {
  const { data } = useLiveQuery(quotationsDao.openQuery());
  return {
    data: useMemo(
      () =>
        outletId
          ? (quotationsDao.toDomain(data).find((row) => row.outletId === outletId) ?? null)
          : null,
      [data, outletId],
    ),
  };
}

/**
 * Piutang outlet ini menurut cache perangkat — kartu penagihan di hub (UC-S-22).
 *
 * <b>Hook TIPIS di atas `rakitPiutangOutlet`</b> (`db/read/receivables.ts`), persis seperti
 * `useVisitDocs` di atas `rakitDokumenKunjungan`. Angkanya wajib sama persis dengan yang
 * dipajang menu Pembayaran (`features/payment`), dan kedua fitur dilarang saling impor —
 * yang dipakai bersama adalah perakit di `db/`, bukan hook-nya. Menulis hitungan kedua di
 * sini berarti dua angka untuk satu pertanyaan, dan yang salah tak akan terlihat salah.
 *
 * `null` = outlet ini TIDAK punya tagihan beredar. Layar menghilangkan kartunya alih-alih
 * memajang Rp 0 — aturan yang sama dengan hilangnya langkah Pembayaran dari roadmap pada
 * outlet tanpa tunggakan: tak ada pekerjaan menagih di sini, dan nol yang terpajang menarik
 * mata ke tempat yang tidak membutuhkannya.
 */
export function useOutletReceivable(outletId: UUID | null): PiutangOutlet | null {
  const { data } = useLiveQuery(invoicesDao.invoicesQuery());
  const hariIni = useMemo(() => tanggalLokal(systemClock.now()), []);
  return useMemo(() => {
    if (!outletId) return null;
    return rakitPiutangOutlet(invoicesDao.toDomain(data), hariIni).get(outletId) ?? null;
  }, [data, outletId, hariIni]);
}

/**
 * Waktu sinkron terakhir yang BERHASIL — umur potret piutang yang dipajang kartu di atas
 * (UC-S-22 A1).
 *
 * KEMBAR dengan milik `features/payment`, `features/profile`, dan `features/sync`; impor
 * lintas-fitur dilarang, dan yang dipakai bersama adalah DAO-nya. Dibaca ulang saat layar
 * mendapat FOKUS, bukan lewat langganan reaktif: `sync_meta` satu baris kunci-nilai yang
 * berubah sekali di akhir siklus pull, dan yang perlu dijamin justru nilainya tidak basi
 * saat sales kembali ke hub setelah menarik sinkron.
 */
export function useLastSyncedAt(): string | null {
  const [value, setValue] = useState<string | null>(() => syncMetaDao.getSyncedAt());
  useFocusEffect(
    useCallback(() => {
      setValue(syncMetaDao.getSyncedAt());
    }, []),
  );
  return value;
}

/** Umur pencarian entri antrean. Balance kunjungan mana pun di trip ini jauh lebih baru. */
const UMUR_ENTRI_HARI = 30;

/**
 * Berapa entri antrean kunjungan ini yang BELUM sampai ke server.
 *
 * Penentu boleh-tidaknya kunjungan dibatalkan dari layar ini. Pembatalan ONLINE-ONLY dan
 * bekerja atas dokumen yang sudah dikenal server; entri yang masih mengantre akan terkirim
 * SESUDAH pembatalannya dan menempel pada kunjungan yang sudah `CANCELED` — ditolak server,
 * lalu berdiri di tab Sinkron sebagai entri macet yang sales tak bisa jelaskan.
 *
 * Aturan penautan entri→kunjungan dibaca dari `shared/lib/visit-outbox`, bukan disalin dari
 * `features/sync`: `features/*` dilarang saling impor, dan yang menyimpang bila disalin justru
 * bentuk keduanya — entri `ACTIVITY` menaruh id kunjungan di `id`, bukan di `activityId`.
 */
export function usePendingVisitEntries(activityId: UUID | null): number {
  const sejak = useMemo(
    () => new Date(Date.now() - UMUR_ENTRI_HARI * 24 * 60 * 60 * 1000).toISOString(),
    [],
  );
  // `deps: [sejak]` WAJIB — lihat catatan di `outboxDao.sinceQuery`.
  const { data } = useLiveQuery(outboxDao.sinceQuery(sejak), [sejak]);
  return useMemo(
    () =>
      activityId ? pendingEntriesOfVisit(outboxDao.toDomain(data), activityId).length : 0,
    [data, activityId],
  );
}

/**
 * Dokumen milik satu kunjungan — slip yang dibuatnya, dan balance yang dikerjakannya.
 *
 * Hook tipis di atas `rakitDokumenKunjungan`; seluruh aturannya ada di sana, di `db/read`,
 * supaya ketiga fitur yang membutuhkannya tidak menyalinnya masing-masing.
 *
 * Melanggan SELURUH tabel slip, bukan hanya yang terbuka: balance sebuah kunjungan menutup
 * slip yang lahir di kunjungan lain — kerap dari trip berbeda — dan slip itu sudah ditandai
 * diretur sehingga `openQuery()` tak memuatnya.
 */
export function useVisitDocs(
  activityId: string,
  /** Outlet pemilik kunjungan — penentu `adaSlipUntukSwap`; `null` pada rantai walk-in. */
  outletId: string | null = null,
): DokumenKunjungan {
  const sejak = useMemo(
    () => new Date(Date.now() - UMUR_ENTRI_HARI * 24 * 60 * 60 * 1000).toISOString(),
    [],
  );
  const { data: quotationRows } = useLiveQuery(quotationsDao.allQuery());
  /*
   * Dokumen balance yang sudah DIAKUI SERVER. Didahulukan atas payload outbox di dalam
   * perakit: yang dari server adalah dokumen sebagaimana kantor mengetahuinya, dan ia tetap
   * ada di perangkat mana pun — bukan hanya di perangkat yang kebetulan mencatatnya.
   */
  const { data: balanceRows } = useLiveQuery(visitBalancesDao.allQuery());
  /*
   * Kuitansi kunjungan ini — yang lahir di perangkat maupun yang datang dari server; tabelnya
   * satu, dan keduanya berbagi id (J8). Keadaan antreannya dibaca dari outbox di dalam
   * perakit, bukan dari barisnya.
   */
  const { data: receiptRows } = useLiveQuery(receiptsDao.allQuery());
  // `deps: [sejak]` WAJIB — lihat catatan di `outboxDao.sinceQuery`.
  /*
   * Penukaran kunjungan ini — yang lahir di perangkat maupun yang datang dari server;
   * tabelnya satu, dan keduanya berbagi id (J8). Keadaan antreannya dibaca dari outbox
   * di dalam perakit, bukan dari barisnya.
   */
  const { data: swapRows } = useLiveQuery(swapsDao.allQuery());
  const { data: outboxRows } = useLiveQuery(outboxDao.sinceQuery(sejak), [sejak]);

  return useMemo(
    () =>
      rakitDokumenKunjungan(
        activityId,
        quotationsDao.toDomain(quotationRows),
        outboxDao.toDomain(outboxRows),
        visitBalancesDao.toDomain(balanceRows).map((doc) => ({
          activityId: doc.activityId,
          quotationIdRujukan: doc.quotationId,
          returnItems: doc.returnItems,
          notes: doc.notes,
          slipYangDitutup: null,
          /* Sudah ada di cache server = sudah sampai. Tak ada keadaan antrean yang tersisa. */
          belumTerkirim: false,
          macet: false,
        })),
        receiptsDao.toDomain(receiptRows),
        swapsDao.toDomain(swapRows),
        outletId,
      ),
    [activityId, quotationRows, outboxRows, balanceRows, receiptRows, swapRows, outletId],
  );
}
