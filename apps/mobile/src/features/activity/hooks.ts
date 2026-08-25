import { useMemo } from "react";
import type { Activity, Outlet, Quotation, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  outboxDao,
  outletsDao,
  quotationsDao,
  receiptsDao,
  tripsDao,
  visitBalancesDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";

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

/** Umur pencarian entri antrean. Balance kunjungan mana pun di trip ini jauh lebih baru. */
const UMUR_ENTRI_HARI = 30;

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
export function useVisitDocs(activityId: string): DokumenKunjungan {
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
      ),
    [activityId, quotationRows, outboxRows, balanceRows, receiptRows],
  );
}
