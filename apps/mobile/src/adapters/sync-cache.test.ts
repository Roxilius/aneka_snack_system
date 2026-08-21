import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SyncPullData } from "@anekasnack/contracts";

/**
 * Adapter ini memetakan SATU port (`SyncCachePort`) ke TUJUH DAO dengan tangan. Wiring
 * seperti itu diam-diam melenceng: satu baris tertukar (`replaceItems` → `replaceAll`)
 * tetap ter-compile karena tanda tangannya mirip, dan gejalanya baru muncul sebagai
 * "harga outlet tidak pernah berubah setelah sync".
 *
 * DAO di-mock supaya test tetap murni Node — tanpa SQLite, tanpa emulator.
 */
vi.mock("@/src/db/dao", () => ({
  catalogDao: { replaceProducts: vi.fn() },
  outletsDao: { replaceAll: vi.fn() },
  priceCodesDao: { replaceItems: vi.fn() },
  tripsDao: { setActive: vi.fn() },
  invoicesDao: { replaceAll: vi.fn() },
  receivablesDao: { replaceAll: vi.fn() },
  syncMetaDao: { getSyncedAt: vi.fn(() => "2026-07-30T00:00:00Z"), setSyncedAt: vi.fn() },
}));

const {
  catalogDao,
  outletsDao,
  priceCodesDao,
  tripsDao,
  invoicesDao,
  receivablesDao,
  syncMetaDao,
} = await import("@/src/db/dao");
const { syncCache } = await import("./sync-cache");

const products = [{ id: "P1" }] as unknown as SyncPullData["products"];
const outlets = [{ id: "O1" }] as unknown as SyncPullData["outletsAssigned"];
const prices = [
  { priceCodeId: "PC1", productId: "P1", price: 9_000 },
] as unknown as SyncPullData["priceCodeItems"];
const trip = { id: "T1", routeId: "R1", outletsInRoute: [] };
const invoices = [{ id: "I1" }] as unknown as SyncPullData["outstandingInvoices"];
const receivables = [{ outletId: "O1" }] as unknown as SyncPullData["receivables"];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("syncCache — pemetaan port → DAO", () => {
  it("mengarahkan tiap method ke DAO yang benar, tanpa mengubah payload", () => {
    syncCache.replaceProducts(products);
    syncCache.replaceOutlets(outlets);
    syncCache.replacePriceCodeItems(prices);
    syncCache.setActiveTrip(trip);
    syncCache.replaceInvoices(invoices);
    syncCache.replaceReceivables(receivables);

    expect(catalogDao.replaceProducts).toHaveBeenCalledWith(products);
    expect(outletsDao.replaceAll).toHaveBeenCalledWith(outlets);
    expect(priceCodesDao.replaceItems).toHaveBeenCalledWith(prices);
    expect(tripsDao.setActive).toHaveBeenCalledWith(trip);
    expect(invoicesDao.replaceAll).toHaveBeenCalledWith(invoices);
    expect(receivablesDao.replaceAll).toHaveBeenCalledWith(receivables);
  });

  it("outlet & harga tidak tertukar (dua DAO, dua koleksi)", () => {
    syncCache.replaceOutlets(outlets);
    expect(priceCodesDao.replaceItems).not.toHaveBeenCalled();

    vi.clearAllMocks();
    syncCache.replacePriceCodeItems(prices);
    expect(outletsDao.replaceAll).not.toHaveBeenCalled();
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
