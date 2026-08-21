import { env } from "@/src/config/env";
import {
  mockActiveTrip,
  mockCargoShipments,
  mockExpenses,
  mockStockTitips,
  mockSyncPull,
  mockTopupRequests,
} from "@anekasnack/mock";
import {
  cargoShipmentsDao,
  catalogDao,
  invoicesDao,
  outletsDao,
  priceCodesDao,
  receivablesDao,
  stockTitipsDao,
  syncMetaDao,
  topupRequestsDao,
  tripExpensesDao,
  tripsDao,
} from "@/src/db/dao";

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
  priceCodesDao.upsertItems(mockSyncPull.priceCodeItems);
  tripsDao.setActive(mockSyncPull.activeTrip);
  invoicesDao.upsertMany(mockSyncPull.outstandingInvoices);
  receivablesDao.upsertMany(mockSyncPull.receivables);
  syncMetaDao.setSyncedAt(mockSyncPull.syncedAt);

  /**
   * Modul Trip (§6, §12) — dua langkah, dan urutannya WAJIB begini.
   *
   * `setActive` di atas hanya menulis working-set §15.1 (id, routeId, outletsInRoute), yang
   * memang seluruh isi `mockSyncPull.activeTrip`. Baris hasilnya TIDAK punya `status`, dan
   * `tripToDomain` menerjemahkan status kosong menjadi `PLANNED` — sehingga layar Trip akan
   * menutup keempat pintu aksinya dan mode mock jadi tak bisa dipakai membuktikan apa pun.
   *
   * `saveCurrent` melengkapinya ke bentuk §6.1 (persis yang dibalas `GET /trips/current` di
   * mode nyata) sambil MEMPERTAHANKAN `outletsInRoute` yang baru ditulis — itu perilaku
   * bawaannya, dan justru alasan ia tak boleh dipanggil lebih dulu.
   *
   * KLASTER MOCK: seluruh blok di bawah dihapus saat BE rilis (docs/FE-MOCK-CHECKLIST.md);
   * penggantinya jalur baca per-endpoint milik tiap fitur lapangan, yang dirangkai
   * `src/sync/field.ts`.
   */
  tripsDao.saveCurrent(mockActiveTrip);
  tripExpensesDao.upsertMany(mockExpenses);
  topupRequestsDao.upsertMany(mockTopupRequests);
  cargoShipmentsDao.upsertMany(mockCargoShipments);
  stockTitipsDao.upsertMany(mockStockTitips);
}
