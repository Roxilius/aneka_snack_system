import { env } from "@/src/config/env";
import { mockSyncPull } from "@anekasnack/mock";
import { catalogDao, invoicesDao, outletsDao, receivablesDao, syncMetaDao, tripsDao } from "@/src/db/dao";

/**
 * Seed cache SQLite dari @anekasnack/mock — HANYA saat mode mock (env.useMock). Sengaja
 * memakai bundle `mockSyncPull` (bentuk IDENTIK `/sync/pull` §15.1) supaya cache mock =
 * apa yang akan dikirim backend nyata. Mode real mengisi cache lewat pull. Idempoten:
 * seed hanya bila cache produk masih kosong.
 */
export function seedMockData(): void {
  if (!env.useMock) return;
  if (catalogDao.count() > 0) return;

  catalogDao.upsertProducts(mockSyncPull.products);
  outletsDao.upsertMany(mockSyncPull.outletsAssigned);
  outletsDao.upsertPrices(mockSyncPull.outletProductPrices);
  tripsDao.setActive(mockSyncPull.activeTrip);
  invoicesDao.upsertMany(mockSyncPull.outstandingInvoices);
  receivablesDao.upsertMany(mockSyncPull.receivables);
  receivablesDao.upsertCreditBalances(mockSyncPull.customerCreditBalances);
  syncMetaDao.setSyncedAt(mockSyncPull.syncedAt);
}
