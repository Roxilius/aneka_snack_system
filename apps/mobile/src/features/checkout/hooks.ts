import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Activity, FocTransaction, Product, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  catalogDao,
  focDao,
  invoicesDao,
  outboxDao,
  quotationsDao,
  receiptsDao,
  stockBalancesDao,
  syncMetaDao,
  tripsDao,
  visitBalancesDao,
  visitDraftsDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";

/**
 * Screen → hook → DAO untuk CHECKOUT (§10.A.1). Bacaan REAKTIF terhadap SQLite, jadi barang
 * gratis yang baru diantre langsung mengubah layar tanpa layar perlu tahu apa pun tentang
 * outbox.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit — tanpa itu inferensi bisa membocorkan
 * bentuk tabel ke layar tanpa satu pun impor terlarang.
 *
 * Beberapa hook di sini KEMBAR dengan milik `features/slip`, `features/balance-stock`, dan
 * `features/payment`. Itu disengaja: `features/*` dilarang saling impor, dan yang dipakai
 * bersama adalah DAO-nya — bukan hook-nya.
 */

/** Kunjungan pemilik layar ini — penentu layar boleh diisi atau baca-saja. */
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

/** Satu produk yang boleh digratiskan, beserta sisa muatan vannya. */
export interface GiveableProduct {
  product: Product;
  /** Sisa di van, kondisi `GOOD` saja — barang OBBF/rusak tak pernah digratiskan (J14). */
  available: number;
}

/**
 * Katalog beserta sisa muatan van — bahan pemilih barang gratis.
 *
 * <b>TANPA harga sama sekali</b>, dan di situlah ia berbeda dari `useVanCatalog` milik
 * `features/slip` yang bentuknya mirip. Nilai FOC ditetapkan SERVER dari harga dasar produk
 * (keputusan pemilik proyek), jadi meresolusi harga di sini hanya melahirkan angka yang boleh
 * jadi berselisih dengan yang akhirnya tercatat — dan layar ini memang tak memajang rupiah.
 */
export function useGiveableProducts(): { items: GiveableProduct[]; vanEmpty: boolean } {
  const { data: productRows } = useLiveQuery(catalogDao.productsQuery());
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());

  const vanLocationId = useMemo(
    () => tripsDao.toTripDomain(tripRows)[0]?.vanLocationId ?? null,
    [tripRows],
  );

  /*
   * `deps: [vanLocationId]` WAJIB — `useLiveQuery` merakit langganannya SEKALI dari query
   * yang diterimanya, sementara `vanLocationId` masih null pada render pertama. Tanpa deps,
   * langganan menempel selamanya pada lokasi `""` dan layar memajang "sisa van 0" untuk
   * SETIAP produk. Alasan lengkapnya di `features/slip/hooks.ts`.
   */
  const { data: balanceRows } = useLiveQuery(
    stockBalancesDao.balancesQuery(vanLocationId ?? ""),
    [vanLocationId],
  );

  const available = useMemo(() => {
    const map = new Map<string, number>();
    if (!vanLocationId) return map;
    for (const balance of stockBalancesDao.toDomain(balanceRows)) {
      if (balance.condition !== "GOOD") continue;
      map.set(balance.productId, (map.get(balance.productId) ?? 0) + balance.qty);
    }
    return map;
  }, [balanceRows, vanLocationId]);

  const items = useMemo(
    () =>
      catalogDao.toDomain(productRows).map((product) => ({
        product,
        available: available.get(product.id) ?? 0,
      })),
    [productRows, available],
  );

  return {
    items,
    // Van yang benar-benar kosong dibedakan dari katalog kosong: yang pertama berarti muat
    // van belum tersinkron, yang kedua berarti perangkat belum pernah menarik apa pun.
    vanEmpty: items.length > 0 && items.every((item) => item.available === 0),
  };
}

/** Barang gratis milik SATU kunjungan — urut waktu pemberian, yang paling awal lebih dulu. */
export function useFocOfActivity(activityId: string): { data: FocTransaction[] } {
  const { data } = useLiveQuery(focDao.allQuery());
  return {
    data: useMemo(
      () =>
        focDao
          .toDomain(data)
          .filter((foc) => foc.activityId === activityId)
          .sort((a, b) => (a.givenAt ?? "").localeCompare(b.givenAt ?? "")),
      [data, activityId],
    ),
  };
}

/**
 * Keadaan kunjungan yang dibutuhkan BILAH ROADMAP — bukan oleh layar checkout itu sendiri.
 *
 * Dibaca di sini supaya pil yang dipajang layar ini SAMA dengan yang dipajang layar langkah
 * lain. Kalau tiap layar menyimpulkan daftar langkahnya dari apa yang kebetulan sudah
 * dipegangnya, pil bisa muncul di satu layar lalu hilang di layar berikutnya — pada kunjungan
 * yang sama.
 */
export function useRoadmapState(
  outletId: UUID | null,
  activityId: string,
): {
  hasOtherOpenQuotation: boolean;
  hasQuotationContent: boolean;
  hasOutstandingInvoice: boolean;
  hasBalanceContent: boolean;
  hasReceiptContent: boolean;
} {
  const { data: openRows } = useLiveQuery(quotationsDao.openQuery());
  const { data: allQuotationRows } = useLiveQuery(quotationsDao.allQuery());
  const { data: invoiceRows } = useLiveQuery(invoicesDao.invoicesQuery());
  const docs = useVisitDocs(activityId);

  return useMemo(() => {
    const hasOtherOpenQuotation =
      !!outletId &&
      quotationsDao
        .toDomain(openRows)
        .some((slip) => slip.outletId === outletId && slip.activityId !== activityId);

    const hasQuotationContent = quotationsDao
      .toDomain(allQuotationRows)
      .some((slip) => slip.activityId === activityId);

    const hasOutstandingInvoice =
      !!outletId &&
      invoicesDao
        .toDomain(invoiceRows)
        .some(
          (invoice) =>
            invoice.outletId === outletId &&
            invoice.status !== "PAID" &&
            invoice.status !== "VOID" &&
            (invoice.outstandingAmount ?? 0) > 0,
        );

    return {
      hasOtherOpenQuotation,
      hasQuotationContent,
      hasOutstandingInvoice,
      /*
       * Balance & kuitansi kunjungan INI. Tanpa keduanya, pil Balance stock dan Pembayaran
       * lenyap dari roadmap begitu pekerjaannya selesai — dan layar checkout, yang justru
       * paling sering jadi tempat sales menengok ke belakang, memajang riwayat yang bolong.
       */
      hasBalanceContent: docs.balance != null,
      hasReceiptContent: docs.payments.length > 0,
    };
  }, [openRows, allQuotationRows, invoiceRows, outletId, activityId, docs]);
}

/** Umur pencarian entri antrean — kembar dengan `features/slip`. */
const ENTRY_MAX_AGE_DAYS = 30;

/** Dokumen milik satu kunjungan — hook tipis di atas `rakitDokumenKunjungan`. */
export function useVisitDocs(activityId: string): DokumenKunjungan {
  const since = useMemo(
    () => new Date(Date.now() - ENTRY_MAX_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    [],
  );
  const { data: quotationRows } = useLiveQuery(quotationsDao.allQuery());
  const { data: balanceRows } = useLiveQuery(visitBalancesDao.allQuery());
  const { data: receiptRows } = useLiveQuery(receiptsDao.allQuery());
  // `deps: [since]` WAJIB — lihat catatan di `outboxDao.sinceQuery`.
  const { data: outboxRows } = useLiveQuery(outboxDao.sinceQuery(since), [since]);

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
          belumTerkirim: false,
          macet: false,
        })),
        receiptsDao.toDomain(receiptRows),
      ),
    [activityId, quotationRows, outboxRows, balanceRows, receiptRows],
  );
}

/**
 * Draf isian yang SELAMAT dari aplikasi mati — kembar dengan milik `features/slip`.
 *
 * Alasan lengkapnya ada di sana; yang penting di sini: foto bukti diambil lewat kamera, dan
 * kamera adalah saat aplikasi PALING mungkin dimatikan sistem karena memori menipis. Isian
 * yang hilang di situ berarti barang gratis yang sudah diserahkan tidak tercatat sama sekali.
 */
const WRITE_DELAY_MS = 400;

export function useDraft<T>(
  activityId: string,
  step: string,
  value: T,
  /** Dipanggil SEKALI dengan isi draf tersimpan. Draf rusak diperlakukan seperti tak ada. */
  onRestore: (payload: unknown) => void,
  options?: { recordStep?: boolean; enabled?: boolean },
): { discard: () => void } {
  const recordStep = options?.recordStep ?? true;
  const enabled = options?.enabled ?? true;
  const restored = useRef(false);
  const latest = useRef(value);
  latest.current = value;

  useEffect(() => {
    if (!enabled || restored.current) return;
    restored.current = true;
    if (recordStep) syncMetaDao.setVisitStep(activityId, step);
    const draft = visitDraftsDao.find(activityId, step);
    if (draft?.payload != null) onRestore(draft.payload);
  }, [activityId, step, onRestore, recordStep, enabled]);

  useEffect(() => {
    if (!enabled || !restored.current) return;
    const timer = setTimeout(() => {
      visitDraftsDao.save(activityId, step, latest.current, new Date().toISOString());
    }, WRITE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [activityId, step, value, enabled]);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      // Tulisan terakhir tanpa jeda: layar yang ditinggalkan tepat di dalam jeda tak boleh
      // kehilangan ketikan yang sudah terlihat di layarnya.
      visitDraftsDao.save(activityId, step, latest.current, new Date().toISOString());
    };
  }, [activityId, step, enabled]);

  return {
    discard: useCallback(() => visitDraftsDao.clearStep(activityId, step), [activityId, step]),
  };
}
