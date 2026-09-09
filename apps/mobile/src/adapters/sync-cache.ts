import type { SyncCachePort } from "@/src/core/ports";
import {
  catalogDao,
  focDao,
  invoicesDao,
  outletsDao,
  priceCodesDao,
  provincesDao,
  quotationsDao,
  receiptsDao,
  receivablesDao,
  swapsDao,
  syncMetaDao,
  tripsDao,
  visitBalancesDao,
} from "@/src/db/dao";

/**
 * Adapter cache pull: memetakan port tunggal ke delapan DAO. Nama method di port sengaja
 * seragam (`replaceOutlets`, bukan `outletsDao.replaceAll`) supaya usecase tidak
 * mewarisi cara DAO dinamai.
 */
export const syncCache: SyncCachePort = {
  getSyncedAt: () => syncMetaDao.getSyncedAt(),
  replaceProducts: (items) => catalogDao.replaceProducts(items),
  replaceOutlets: (items) => outletsDao.replaceAll(items),
  replacePriceCodeItems: (items) => priceCodesDao.replaceItems(items),
  replaceProvinces: (items) => provincesDao.replaceAll(items),
  replacePriceCodeOptions: (items) => priceCodesDao.replaceOptions(items),
  setWalkInPriceCodeId: (value) => syncMetaDao.setWalkInPriceCodeId(value ?? null),
  setActiveTrip: (trip) => tripsDao.setActive(trip),
  replaceInvoices: (items) => invoicesDao.replaceAll(items),
  replaceReceivables: (items) => receivablesDao.replaceAll(items),
  /*
   * LIMA tabel sekaligus, dan pembelahannya bukan kerapian: slip punya tabelnya sendiri sejak
   * awal (dipakai menu Balance stock), dokumen balance sejak muatan ini lahir, kuitansi sejak
   * jalur pembayaran lapangan dibuka, barang gratis sejak checkout dibangun (24 Agu 2026), dan
   * tukar barang sejak `POST /swaps` (29 Agu 2026). Yang menyatukan kelimanya adalah
   * pertanyaannya — "apa yang terjadi di kunjungan itu" — bukan tabelnya.
   */
  replaceVisitDocuments: (docs) => {
    quotationsDao.replaceFromSync(
      docs.quotations.map((q) => ({
        id: q.id,
        docNo: q.docNo,
        activityId: q.activityId ?? undefined,
        outletId: q.outletId ?? undefined,
        tripId: q.tripId ?? undefined,
        // Tautan slip→tagihan, satu-satunya yang bisa memisahkan dua penjualan walk-in
        // terbuka di perangkat yang sama (keduanya ber-`outletId` null).
        invoiceId: q.invoiceId ?? null,
        status: q.status as never,
        isReturned: q.isReturned,
        subtotal: q.subtotal,
        notes: q.notes ?? null,
        createdAt: q.createdAt ?? undefined,
        photoUrls: q.photoUrls,
        createdTz: q.createdTz,
        items: q.items.map((it) => ({
          productId: it.productId,
          qty: it.qty,
          unitPrice: it.unitPrice,
          subtotal: it.subtotal,
        })),
      })),
    );
    visitBalancesDao.replaceAll(
      docs.balances.map((b) => ({
        activityId: b.activityId,
        quotationId: b.quotationId ?? null,
        notes: b.notes ?? null,
        createdAt: b.createdAt ?? null,
        createdTz: b.createdTz,
        returnItems: b.returnItems,
        photoUrls: b.photoUrls,
      })),
    );
    receiptsDao.replaceFromSync(
      docs.receipts.map((r) => ({
        id: r.id,
        docNo: r.docNo,
        activityId: r.activityId ?? null,
        outletId: r.outletId ?? null,
        tripId: r.tripId ?? null,
        // Walk-in punya jalur dokumennya sendiri (§10.1) dan tak pernah ikut muatan ini.
        isWalkIn: false,
        totalAmount: r.totalAmount,
        cashAmount: r.cashAmount,
        transferAmount: r.transferAmount,
        transferRef: r.transferRef ?? null,
        notes: r.notes ?? null,
        receivedAt: r.receivedAt ?? "",
        // Tak ikut di-cache: satu-satunya pembacanya adalah perangkat sales yang menerima
        // uangnya sendiri — lihat catatan di `receipts.mapper.ts`.
        receivedByUserId: "",
        status: r.status as never,
        allocations: r.allocations.map((a) => ({
          invoiceId: a.invoiceId,
          // `?? undefined`: tipe domain memakai opsional, dan `null` yang lolos akan
          // tercetak sebagai nomor kosong alih-alih memicu cadangan layar.
          invoiceDocNo: a.invoiceDocNo ?? undefined,
          allocatedAmount: a.allocatedAmount,
        })),
        evidenceUrls: r.evidenceUrls,
        createdTz: r.createdTz,
      })),
    );
    focDao.replaceFromSync(
      docs.foc.map((f) => ({
        id: f.id,
        docNo: f.docNo,
        activityId: f.activityId ?? null,
        outletId: f.outletId ?? null,
        tripId: f.tripId ?? "",
        isWalkIn: f.isWalkIn,
        // Tak ikut di-cache: perangkat memegang katalog outletnya sendiri, dan nama yang
        // disalin ke dokumen akan membeku pada ejaan lama — lihat `foc.mapper.ts`.
        outletName: null,
        recipientName: null,
        reason: f.reason as never,
        totalValue: f.totalValue,
        notes: f.notes ?? null,
        items: f.items,
        photos: f.photoUrls.map((photoUrl) => ({ id: photoUrl, photoUrl })),
        givenAt: f.givenAt ?? "",
        givenByUserId: "",
        givenByUserName: null,
        createdTz: f.createdTz,
      })),
    );
    swapsDao.replaceFromSync(
      docs.swaps.map((s) => ({
        id: s.id,
        quotationId: s.quotationId,
        quotationDocNo: s.quotationDocNo ?? null,
        activityId: s.activityId ?? null,
        outletId: s.outletId ?? null,
        tripId: s.tripId ?? null,
        notes: s.notes ?? null,
        createdAt: s.createdAt ?? null,
        createdTz: s.createdTz,
        /*
         * Kondisi datang sebagai TEKS dari wire; mapper-nya yang menyaring nilai di luar
         * katalog, bukan di sini. Satu tempat penyaringan berarti baris dari sinkron dan baris
         * optimistic diperlakukan dengan aturan yang sama.
         */
        items: s.items.map((it) => ({
          productId: it.productId,
          qty: it.qty,
          returnedCondition: it.returnedCondition as never,
        })),
        photoUrls: s.photoUrls,
      })),
    );
  },
  setSyncedAt: (value) => syncMetaDao.setSyncedAt(value),
};
