import type { SyncCachePort } from "@/src/core/ports";
import {
  catalogDao,
  invoicesDao,
  outletsDao,
  receivablesDao,
  syncMetaDao,
  tripsDao,
} from "@/src/db/dao";

/**
 * Adapter cache pull: memetakan port tunggal ke enam DAO. Nama method di port sengaja
 * seragam (`upsertOutlets`, bukan `outletsDao.upsertMany`) supaya usecase tidak
 * mewarisi cara DAO dinamai.
 */
export const syncCache: SyncCachePort = {
  getSyncedAt: () => syncMetaDao.getSyncedAt(),
  upsertProducts: (items) => catalogDao.upsertProducts(items),
  upsertOutlets: (items) => outletsDao.upsertMany(items),
  upsertPrices: (items) => outletsDao.upsertPrices(items),
  setActiveTrip: (trip) => tripsDao.setActive(trip),
  upsertInvoices: (items) => invoicesDao.upsertMany(items),
  upsertReceivables: (items) => receivablesDao.upsertMany(items),
  upsertCreditBalances: (items) => receivablesDao.upsertCreditBalances(items),
  setSyncedAt: (value) => syncMetaDao.setSyncedAt(value),
};
