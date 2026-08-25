import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Activity, Invoice, Receipt, UUID } from "@anekasnack/types";
import {
  activitiesDao,
  invoicesDao,
  outboxDao,
  outletsDao,
  quotationsDao,
  receiptsDao,
  receivablesDao,
  syncMetaDao,
  visitBalancesDao,
  visitDraftsDao,
} from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { rakitDokumenKunjungan, type DokumenKunjungan } from "@/src/db/read/visit-docs";

/**
 * Screen → hook → DAO untuk PEMBAYARAN (§8.5). Bacaan REAKTIF terhadap SQLite, jadi kuitansi
 * yang baru diantre langsung mengubah layar tanpa layar perlu tahu apa pun tentang outbox.
 *
 * Setiap hook MENGANOTASI return type secara eksplisit — tanpa itu inferensi bisa
 * membocorkan bentuk tabel ke layar tanpa satu pun impor terlarang.
 *
 * Beberapa hook di sini KEMBAR dengan milik `features/slip` dan `features/balance-stock`.
 * Itu disengaja: `features/*` dilarang saling impor, dan yang dipakai bersama adalah DAO-nya
 * — bukan hook-nya.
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
 * Tagihan BEREDAR milik satu outlet — bahan daftar pilih di layar Pembayaran.
 *
 * <b>Yang lunas & yang dibatalkan disaring di sini</b>, bukan dibiarkan tampil bertanda:
 * keduanya pasti ditolak server, dan menawarkannya berarti mengantre kiriman yang tak akan
 * pernah diterima. Aturannya sama persis dengan `FieldDocsCachePort.listOutstandingInvoices`
 * yang dipakai usecase — kalau keduanya berselisih, layar akan menawarkan tagihan yang
 * usecase-nya sendiri tolak, dan sales melihat tombol yang menolak dirinya sendiri.
 *
 * <b>Tagihan yang lahir di perangkat IKUT</b> (`docNo` kosong). Justru itu inti J8: slip
 * direct sale menerbitkan invoicenya seketika, dan outlet membayarnya di detik yang sama.
 * Layar yang wajib mengatakan apa adanya bahwa nomornya belum ada — bukan mengarangnya.
 */
export function useOutstandingInvoices(outletId: UUID | null): { data: Invoice[] } {
  const { data } = useLiveQuery(invoicesDao.invoicesQuery());
  return {
    data: useMemo(() => {
      if (!outletId) return [];
      return (
        invoicesDao
          .toDomain(data)
          .filter(
            (invoice) =>
              invoice.outletId === outletId &&
              invoice.status !== "PAID" &&
              invoice.status !== "VOID" &&
              (invoice.outstandingAmount ?? 0) > 0,
          )
          /* Tertua lebih dulu — urutan yang sama dengan alokasi FIFO server, sehingga daftar
             di layar terbaca sebagai urutan uang akan dibagikan. */
          .sort((a, b) => (a.issuedAt ?? "").localeCompare(b.issuedAt ?? ""))
      );
    }, [data, outletId]),
  };
}

/**
 * Adakah slip TERBUKA di outlet ini yang bukan milik kunjungan ini.
 *
 * Dibaca layar Pembayaran hanya untuk satu hal: menyusun bilah roadmap yang SAMA dengan
 * layar langkah lain. Kalau tiap layar menyimpulkan daftar langkahnya dari apa yang kebetulan
 * sudah dipegangnya, pil "Balance stock" bisa ada di satu layar lalu hilang di layar
 * berikutnya — pada kunjungan yang sama.
 */
export function useHasOtherOpenQuotation(outletId: UUID | null, activityId: string): boolean {
  const { data } = useLiveQuery(quotationsDao.openQuery());
  return useMemo(
    () =>
      !!outletId &&
      quotationsDao
        .toDomain(data)
        .some((slip) => slip.outletId === outletId && slip.activityId !== activityId),
    [data, outletId, activityId],
  );
}

/** Kuitansi milik SATU kunjungan — urut waktu terima, yang paling awal lebih dulu. */
export function useReceiptsOfActivity(activityId: string): { data: Receipt[] } {
  const { data } = useLiveQuery(receiptsDao.allQuery());
  return {
    data: useMemo(
      () =>
        receiptsDao
          .toDomain(data)
          .filter((receipt) => receipt.activityId === activityId)
          .sort((a, b) => (a.receivedAt ?? "").localeCompare(b.receivedAt ?? "")),
      [data, activityId],
    ),
  };
}

/** Kuitansi milik satu OUTLET — dipakai pintu pembayaran di luar kunjungan, terbaru dulu. */
export function useReceiptsOfOutlet(outletId: UUID | null): { data: Receipt[] } {
  const { data } = useLiveQuery(receiptsDao.allQuery());
  return {
    data: useMemo(
      () =>
        outletId
          ? receiptsDao
              .toDomain(data)
              .filter((receipt) => receipt.outletId === outletId)
              .sort((a, b) => (b.receivedAt ?? "").localeCompare(a.receivedAt ?? ""))
          : [],
      [data, outletId],
    ),
  };
}

/** Satu baris pintu pembayaran di luar kunjungan: outlet + berapa yang masih ditagih. */
export interface OutletWithReceivable {
  outletId: string;
  outletName: string;
  /** Jumlah tagihan beredar menurut CACHE PERANGKAT, bukan agregat `receivables`. */
  invoiceCount: number;
  outstandingAmount: number;
}

/**
 * Outlet yang punya tagihan beredar — daftar pembuka menu Pembayaran tingkat trip.
 *
 * <b>Dihitung dari `invoices`, bukan dari cache `receivables`.</b> Keduanya ada di perangkat
 * dan keduanya menjawab "berapa piutang outlet ini", tetapi hanya yang pertama yang IKUT
 * BERGESER saat sales mencatat pembayaran tanpa sinyal — `receivables` adalah agregat server
 * dan baru berubah pada penyegaran berikutnya. Memakai agregat di sini berarti daftar tetap
 * menawarkan outlet yang barusan melunasi, dengan angka yang sudah tidak benar.
 *
 * Nama outlet diambil dari katalog; `receivables` hanya dipakai sebagai cadangan nama pada
 * outlet yang belum tersalin ke katalog perangkat ini.
 */
export function useOutletsWithReceivable(): { data: OutletWithReceivable[] } {
  const { data: invoiceRows } = useLiveQuery(invoicesDao.invoicesQuery());
  const { data: outletRows } = useLiveQuery(outletsDao.outletsQuery());
  const { data: receivableRows } = useLiveQuery(receivablesDao.receivablesQuery());

  return {
    data: useMemo(() => {
      const nameOf = new Map<string, string>();
      for (const outlet of outletsDao.toDomain(outletRows)) nameOf.set(outlet.id, outlet.name);
      for (const row of receivablesDao.toDomain(receivableRows)) {
        if (row.outletName && !nameOf.has(row.outletId)) nameOf.set(row.outletId, row.outletName);
      }

      const perOutlet = new Map<string, OutletWithReceivable>();
      for (const invoice of invoicesDao.toDomain(invoiceRows)) {
        const outstanding = invoice.outstandingAmount ?? 0;
        if (!invoice.outletId || outstanding <= 0) continue;
        if (invoice.status === "PAID" || invoice.status === "VOID") continue;
        const row = perOutlet.get(invoice.outletId) ?? {
          outletId: invoice.outletId,
          // Outlet yang belum tersalin ke perangkat tetap DITAMPILKAN, mengaku tak tahu
          // namanya: menyembunyikannya berarti menyembunyikan uang yang harus ditagih.
          outletName: nameOf.get(invoice.outletId) ?? "Outlet tanpa nama",
          invoiceCount: 0,
          outstandingAmount: 0,
        };
        row.invoiceCount += 1;
        row.outstandingAmount += outstanding;
        perOutlet.set(invoice.outletId, row);
      }

      /* Tunggakan terbesar di atas: itu yang paling perlu ditagih lebih dulu. */
      return [...perOutlet.values()].sort((a, b) => b.outstandingAmount - a.outstandingAmount);
    }, [invoiceRows, outletRows, receivableRows]),
  };
}

/**
 * Draf isian yang SELAMAT dari aplikasi mati — kembar dengan milik `features/slip`.
 *
 * Alasan lengkapnya ada di sana; yang penting di sini: pembayaran diketik di depan orang yang
 * sedang menunggu, dan isian yang hilang karena sistem membunuh aplikasi saat kamera dibuka
 * akan diketik ulang dari INGATAN, bukan dari uang yang dihitung.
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
