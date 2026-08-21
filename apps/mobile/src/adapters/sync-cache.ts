import type { SyncCachePort } from "@/src/core/ports";
import {
  catalogDao,
  invoicesDao,
  outletsDao,
  priceCodesDao,
  receivablesDao,
  syncMetaDao,
  tripsDao,
} from "@/src/db/dao";

/**
 * Adapter cache pull: memetakan port tunggal ke tujuh DAO. Nama method di port sengaja
 * seragam (`replaceOutlets`, bukan `outletsDao.replaceAll`) supaya usecase tidak
 * mewarisi cara DAO dinamai.
 */
export const syncCache: SyncCachePort = {
  getSyncedAt: () => syncMetaDao.getSyncedAt(),
  replaceProducts: (items) => catalogDao.replaceProducts(items),
  replaceOutlets: (items) => outletsDao.replaceAll(items),
  replacePriceCodeItems: (items) => priceCodesDao.replaceItems(items),
  setActiveTrip: (trip) => tripsDao.setActive(trip),
  replaceInvoices: (items) => invoicesDao.replaceAll(items),
  replaceReceivables: (items) => receivablesDao.replaceAll(items),
  setSyncedAt: (value) => syncMetaDao.setSyncedAt(value),
};
