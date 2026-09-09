import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Activity, Product, Quotation, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  catalogDao,
  invoicesDao,
  outboxDao,
  quotationsDao,
  receiptsDao,
  stockBalancesDao,
  swapsDao,
  syncMetaDao,
  tripsDao,
  visitBalancesDao,
  visitDraftsDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";

/**
 * Screen → hook → DAO, reaktif terhadap SQLite. Kembar dengan hook senama di
 * `features/balance-stock` dan `features/slip`: `features/*` dilarang saling impor, jadi yang
 * dipakai bersama adalah DAO-nya, bukan hooknya.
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

/**
 * SELURUH slip sebuah outlet, terbaru lebih dulu — termasuk yang sudah di-balance.
 *
 * <b>Yang sudah ditutup IKUT</b>, dan itu bukan kelonggaran: barang yang bisa ditukar adalah
 * barang yang sudah TERTAGIH, dan yang tertagih adalah barang yang perhitungannya sudah
 * selesai. Menyaring slip tertutup di sini akan mengosongkan layar tepat pada kasus yang
 * melahirkan menu ini.
 *
 * Terbaru lebih dulu: barang yang ditukar hampir selalu berasal dari penyerahan terakhir, dan
 * baku pilihan layar mengambil yang teratas.
 */
export function useOutletQuotations(outletId: UUID | null): { data: Quotation[] } {
  const { data } = useLiveQuery(quotationsDao.allQuery());
  return {
    data: useMemo(() => {
      if (!outletId) return [];
      return quotationsDao
        .toDomain(data)
        .filter((quotation) => quotation.outletId === outletId)
        .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    }, [data, outletId]),
  };
}

/**
 * Nama produk untuk baris slip.
 *
 * Dilanggan SEKALI di layar lalu dioperkan ke tiap baris — melanggannya di dalam baris berarti
 * satu `useLiveQuery` atas seluruh katalog untuk setiap produk yang ditukar.
 */
export function useProductNames(): Map<UUID, Product> {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  return useMemo(
    () => new Map(catalogDao.toDomain(data).map((product) => [product.id, product])),
    [data],
  );
}

/**
 * Sisa muatan van per produk, kondisi `GOOD` — batas barang PENGGANTI.
 *
 * `null` berarti BELUM DIKETAHUI, bukan nol, dan layar wajib membedakannya: memajang "0 pcs"
 * pada perangkat yang belum menyalin saldonya melaporkan van kosong kepada sales yang vannya
 * penuh, lalu menahan penukaran yang sebetulnya bisa dilakukan.
 *
 * Kembar dengan `features/balance-stock` — lihat catatan `deps: [vanLocationId]` di sana.
 */
export function useVanStock(): Map<UUID, number> | null {
  const { data: tripRows } = useLiveQuery(tripsDao.activeTripQuery());
  const vanLocationId = useMemo(
    () => tripsDao.toTripDomain(tripRows)[0]?.vanLocationId || null,
    [tripRows],
  );

  const { data: saldoRows } = useLiveQuery(
    stockBalancesDao.balancesQuery(vanLocationId ?? ""),
    [vanLocationId],
  );

  return useMemo(() => {
    if (!vanLocationId) return null;
    const peta = new Map<UUID, number>();
    for (const saldo of stockBalancesDao.toDomain(saldoRows)) {
      if (saldo.condition === "GOOD") peta.set(saldo.productId, saldo.qty);
    }
    return peta;
  }, [saldoRows, vanLocationId]);
}

/** Umur pencarian entri antrean — kembar dengan `features/balance-stock`. */
const UMUR_ENTRI_HARI = 30;

/**
 * Dokumen milik satu kunjungan — hook tipis di atas `rakitDokumenKunjungan`.
 *
 * Seluruh aturannya ada di `db/read`, supaya keenam fitur yang membutuhkannya tidak menyalin
 * aturannya masing-masing. Yang disalin hanyalah langganannya.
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
  const { data: balanceRows } = useLiveQuery(visitBalancesDao.allQuery());
  const { data: receiptRows } = useLiveQuery(receiptsDao.allQuery());
  const { data: swapRows } = useLiveQuery(swapsDao.allQuery());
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
        swapsDao.toDomain(swapRows),
        outletId,
      ),
    [activityId, quotationRows, outboxRows, balanceRows, receiptRows, swapRows, outletId],
  );
}

/**
 * Adakah TAGIHAN BEREDAR di outlet ini — penentu munculnya langkah Pembayaran.
 *
 * <b>Kembar dengan milik `features/payment` & `features/balance-stock`</b>, dan itu disengaja:
 * `features/*` dilarang saling impor, dan yang dipakai bersama adalah DAO-nya. Aturan
 * penyaringnya WAJIB sama persis dengan yang di sana; kalau berselisih, satu layar menawarkan
 * langkah yang layar berikutnya nyatakan tidak ada.
 */
export function useHasOutstandingInvoice(outletId: UUID | null): boolean {
  const { data } = useLiveQuery(invoicesDao.invoicesQuery());
  return useMemo(
    () =>
      !!outletId &&
      invoicesDao
        .toDomain(data)
        .some(
          (invoice) =>
            invoice.outletId === outletId &&
            invoice.status !== "PAID" &&
            invoice.status !== "VOID" &&
            (invoice.outstandingAmount ?? 0) > 0,
        ),
    [data, outletId],
  );
}

/**
 * Draf isian yang SELAMAT dari aplikasi mati — kembar dengan milik `features/balance-stock`.
 *
 * Alasan lengkapnya ada di sana. Yang penting di sini: foto bukti WAJIB, dan sales yang
 * kehilangan draf sesudah memotret harus memotret ulang barang yang mungkin sudah masuk
 * kardus.
 */
const JEDA_TULIS = 400;

export function useDraft<T>(
  activityId: string,
  step: string,
  nilai: T,
  onPulihkan: (payload: unknown) => void,
  opsi?: { catatLangkah?: boolean; enabled?: boolean },
): { buang: () => void } {
  const catatLangkah = opsi?.catatLangkah ?? true;
  const enabled = opsi?.enabled ?? true;
  const sudahDipulihkan = useRef(false);
  const terakhir = useRef(nilai);
  terakhir.current = nilai;

  useEffect(() => {
    if (!enabled || sudahDipulihkan.current) return;
    sudahDipulihkan.current = true;
    if (catatLangkah) syncMetaDao.setVisitStep(activityId, step);
    const draf = visitDraftsDao.find(activityId, step);
    if (draf?.payload != null) onPulihkan(draf.payload);
  }, [activityId, step, onPulihkan, catatLangkah, enabled]);

  useEffect(() => {
    if (!enabled || !sudahDipulihkan.current) return;
    const timer = setTimeout(() => {
      visitDraftsDao.save(activityId, step, terakhir.current, new Date().toISOString());
    }, JEDA_TULIS);
    return () => clearTimeout(timer);
  }, [activityId, step, nilai, enabled]);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      // Tulisan terakhir tanpa jeda — layar yang ditinggalkan tepat di dalam jeda tak boleh
      // kehilangan ketikan yang sudah terlihat di layarnya.
      visitDraftsDao.save(activityId, step, terakhir.current, new Date().toISOString());
    };
  }, [activityId, step, enabled]);

  return {
    buang: useCallback(() => visitDraftsDao.clearStep(activityId, step), [activityId, step]),
  };
}
