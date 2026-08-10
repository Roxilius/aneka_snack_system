import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SyncPullData } from "@anekasnack/contracts";

/**
 * Adapter ini memetakan SATU port (`SyncCachePort`) ke ENAM DAO dengan tangan. Wiring
 * seperti itu diam-diam melenceng: satu baris tertukar (`upsertPrices` → `upsertMany`)
 * tetap ter-compile karena tanda tangannya mirip, dan gejalanya baru muncul sebagai
 * "harga outlet tidak pernah berubah setelah sync".
 *
 * DAO di-mock supaya test tetap murni Node — tanpa SQLite, tanpa emulator.
 */
vi.mock("@/src/db/dao", () => ({
  catalogDao: { upsertProducts: vi.fn() },
  outletsDao: { upsertMany: vi.fn(), upsertPrices: vi.fn() },
  tripsDao: { setActive: vi.fn() },
  invoicesDao: { upsertMany: vi.fn() },
  receivablesDao: { upsertMany: vi.fn(), upsertCreditBalances: vi.fn() },
  syncMetaDao: { getSyncedAt: vi.fn(() => "2026-07-30T00:00:00Z"), setSyncedAt: vi.fn() },
}));

const {
  catalogDao,
  outletsDao,
  tripsDao,
  invoicesDao,
  receivablesDao,
  syncMetaDao,
} = await import("@/src/db/dao");
const { syncCache } = await import("./sync-cache");

const products = [{ id: "P1" }] as unknown as SyncPullData["products"];
const outlets = [{ id: "O1" }] as unknown as SyncPullData["outletsAssigned"];
const prices = [{ outletId: "O1", productId: "P1" }] as unknown as SyncPullData["outletProductPrices"];
const trip = { id: "T1", routeId: "R1", outletsInRoute: [] };
const invoices = [{ id: "I1" }] as unknown as SyncPullData["outstandingInvoices"];
const receivables = [{ outletId: "O1" }] as unknown as SyncPullData["receivables"];
const credits = [{ outletId: "O1" }] as unknown as SyncPullData["customerCreditBalances"];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("syncCache — pemetaan port → DAO", () => {
  it("mengarahkan tiap method ke DAO yang benar, tanpa mengubah payload", () => {
    syncCache.upsertProducts(products);
    syncCache.upsertOutlets(outlets);
    syncCache.upsertPrices(prices);
    syncCache.setActiveTrip(trip);
    syncCache.upsertInvoices(invoices);
    syncCache.upsertReceivables(receivables);
    syncCache.upsertCreditBalances(credits);

    expect(catalogDao.upsertProducts).toHaveBeenCalledWith(products);
    expect(outletsDao.upsertMany).toHaveBeenCalledWith(outlets);
    expect(outletsDao.upsertPrices).toHaveBeenCalledWith(prices);
    expect(tripsDao.setActive).toHaveBeenCalledWith(trip);
    expect(invoicesDao.upsertMany).toHaveBeenCalledWith(invoices);
    expect(receivablesDao.upsertMany).toHaveBeenCalledWith(receivables);
    expect(receivablesDao.upsertCreditBalances).toHaveBeenCalledWith(credits);
  });

  it("outlet & harga tidak tertukar (keduanya milik outletsDao)", () => {
    syncCache.upsertOutlets(outlets);
    expect(outletsDao.upsertPrices).not.toHaveBeenCalled();

    vi.clearAllMocks();
    syncCache.upsertPrices(prices);
    expect(outletsDao.upsertMany).not.toHaveBeenCalled();
  });

  it("piutang & saldo kredit tidak tertukar (keduanya milik receivablesDao)", () => {
    syncCache.upsertReceivables(receivables);
    expect(receivablesDao.upsertCreditBalances).not.toHaveBeenCalled();

    vi.clearAllMocks();
    syncCache.upsertCreditBalances(credits);
    expect(receivablesDao.upsertMany).not.toHaveBeenCalled();
  });

  it("trip aktif null diteruskan apa adanya (kondisi antar-trip)", () => {
    syncCache.setActiveTrip(null);
    expect(tripsDao.setActive).toHaveBeenCalledWith(null);
  });

  it("penanda sync dibaca & ditulis lewat syncMetaDao", () => {
    expect(syncCache.getSyncedAt()).toBe("2026-07-30T00:00:00Z");
    syncCache.setSyncedAt("2026-07-30T05:00:00Z");
    expect(syncMetaDao.setSyncedAt).toHaveBeenCalledWith("2026-07-30T05:00:00Z");
  });
});
