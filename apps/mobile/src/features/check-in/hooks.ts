import { useMemo } from "react";
import type { Activity, Outlet, Quotation, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  outboxDao,
  outletsDao,
  quotationsDao,
  receiptsDao,
  swapsDao,
  tripsDao,
  visitBalancesDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";

/**
 * Bacaan layar Check-in — screen → hook → DAO, seluruhnya REAKTIF terhadap SQLite.
 *
 * <b>Fitur ini berdiri terpisah dari `features/activity`</b>, dan pemisahannya bukan
 * kerapian belaka: yang itu menjawab "apa yang sudah terjadi di outlet ini" (hub: detail
 * outlet + riwayat kunjungan), sedangkan yang ini satu LANGKAH di dalam kunjungan — sama
 * kedudukannya dengan `features/balance-stock` dan `features/slip`, dan berpasangan dengan
 * satu rute sendiri. Menggabungkannya kembali ke `features/activity` adalah persis keadaan
 * yang dirombak 23 Agu 2026: satu berkas yang memikul hub, form, dan layar keadaan sekaligus.
 *
 * Karena `features/*` dilarang saling impor, hook di bawah sengaja KEMBAR dengan yang ada di
 * fitur tetangga. Yang dipakai bersama adalah lapisan DAO-nya, bukan hook-nya — pola yang
 * sama dengan `useDraft` di `features/slip` dan `features/balance-stock`.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit. Tanpa itu, inferensi bisa membocorkan
 * bentuk tabel ke layar tanpa satu pun impor terlarang — dan lint tak akan menangkapnya
 * karena memang tak ada impor yang salah.
 */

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
 * Satu kunjungan menurut idnya — penentu layar ini form atau rincian baca-saja.
 *
 * Dibaca dari cache, BUKAN dititipkan lewat penanda di URL: expo-router menggabungkan
 * parameter pada rute yang sama, jadi penanda lama bisa tertinggal — dan penanda yang salah di
 * sini berarti form yang hidup pada kunjungan yang sudah ditutup.
 */
export function useActivity(activityId: UUID | null): { data: Activity | null } {
  const { data } = useLiveQuery(activitiesDao.activitiesQuery());
  return {
    data: useMemo(
      () =>
        activityId
          ? (activitiesDao.toDomain(data).find((row) => row.id === activityId) ?? null)
          : null,
      [data, activityId],
    ),
  };
}

/**
 * Kunjungan outlet ini pada trip berjalan — dipakai dua hal saja oleh layar Check-in:
 * memastikan tripnya ada (tanpa trip, `checkIn()` pasti menolak) dan mengetahui outlet ini
 * sudah pernah didatangi hari ini, yang mengubah judul form menjadi "Kunjungi lagi".
 */
export function useOutletVisitHistory(outletId: UUID | null): {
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

  return { history, pendingIds, tripId };
}

/**
 * Slip yang masih terbuka di outlet ini — penentu langkah mana yang ditempuh sesudah check-in.
 *
 * Balance stock hanya berlaku bila ada slip yang belum dihitung; tanpa pembacaan ini, rantai
 * akan mengantar sales ke layar yang berkata tak ada pekerjaan di sana.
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
 * Outlet ini punya slip yang barangnya bisa DITUKAR — penentu langkah Swap sesudah check-in.
 *
 * Terpisah dari `useOpenQuotation` di atas, dan bedanya justru yang penting: yang ditanyakan
 * di sini adalah slip MANA PUN milik outlet, termasuk yang sudah ditutup — dan itu bentuk yang
 * paling lazim, sebab barang yang bisa ditukar adalah barang yang sudah tertagih. Aturannya
 * sama persis dengan `adaSlipUntukSwap` di `db/read/visit-docs`; yang tak bisa dipakai di sini
 * hanyalah jalurnya, sebab kunjungannya belum lahir saat form check-in dibuka.
 *
 * Ia dibutuhkan sejak Swap mendahului Stock in slip (30 Agu 2026): tanpa pembacaan ini, rantai
 * sesudah check-in melompati Swap ke Stock in slip, dan langkah yang dilompati rantai hanya
 * bisa ditemukan sales lewat bilah roadmap — kalau ia tahu harus mencarinya di sana.
 *
 * `false` bila tak ada outlet: rantai walk-in memang tak punya langkah Swap.
 */
export function useAdaSlipUntukSwap(outletId: UUID | null): boolean {
  const { data } = useLiveQuery(quotationsDao.allQuery());
  return useMemo(
    () =>
      outletId != null &&
      quotationsDao.toDomain(data).some((row) => row.outletId === outletId),
    [data, outletId],
  );
}

/** Umur pencarian entri antrean. Balance kunjungan mana pun di trip ini jauh lebih baru. */
const UMUR_ENTRI_HARI = 30;

/**
 * Dokumen milik satu kunjungan — slip yang dibuatnya, dan balance yang dikerjakannya.
 *
 * Hook tipis di atas `rakitDokumenKunjungan`; seluruh aturannya ada di sana, di `db/read`,
 * supaya ketiga fitur yang membutuhkannya tidak menyalin aturannya masing-masing. Yang
 * disalin hanyalah langganannya — `features/*` dilarang saling impor, dan perakitnya sengaja
 * bukan hook justru supaya tiap fitur melanggan sendiri.
 *
 * <b>Ia yang membuat roadmap mode RIWAYAT mustahil berselisih antar-layar.</b> Ketiga layar
 * langkah menghitung `hasBalanceContent`/`hasQuotationContent` dari jawaban yang sama; kalau masing-masing
 * menyimpulkannya dari dokumen yang kebetulan sudah dipegangnya, pil "Balance stock" bisa ada
 * di layar Stock in slip lalu hilang begitu pilnya sendiri ditekan.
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
