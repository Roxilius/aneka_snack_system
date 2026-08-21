import { describe, expect, it, vi } from "vitest";
import { pullDelta, type PullDeltaDeps } from "./pull-delta";
import { fakePullTransport, fakeSyncCache, makePullData } from "./fakes";
import type { SyncPullData } from "@anekasnack/contracts";

function setup(data: SyncPullData = makePullData(), syncedAt: string | null = null) {
  const cache = fakeSyncCache(syncedAt);
  const transport = fakePullTransport(data);
  return { deps: { cache, transport } as PullDeltaDeps, cache, transport };
}

describe("pullDelta — parameter since", () => {
  it("mengirim null pada pull pertama", async () => {
    const { deps, transport } = setup();
    await pullDelta(deps);
    expect(transport.fetchDelta).toHaveBeenCalledWith(null);
  });

  it("mengirim syncedAt tersimpan pada pull berikutnya", async () => {
    const { deps, transport } = setup(makePullData(), "2026-07-29T10:00:00.000Z");
    await pullDelta(deps);
    expect(transport.fetchDelta).toHaveBeenCalledWith("2026-07-29T10:00:00.000Z");
  });
});

describe("pullDelta — urutan tulis", () => {
  it("menulis syncedAt PALING AKHIR", async () => {
    const { deps, cache } = setup();
    await pullDelta(deps);
    expect(cache.calls.at(-1)).toBe("setSyncedAt");
  });

  it("menulis produk & outlet sebelum harga yang merujuk keduanya", async () => {
    const { deps, cache } = setup();
    await pullDelta(deps);
    expect(cache.calls.indexOf("replaceProducts")).toBeLessThan(
      cache.calls.indexOf("replacePriceCodeItems"),
    );
    expect(cache.calls.indexOf("replaceOutlets")).toBeLessThan(
      cache.calls.indexOf("replacePriceCodeItems"),
    );
  });

  it("menetapkan trip aktif sebelum invoice & piutang yang menempel padanya", async () => {
    const { deps, cache } = setup();
    await pullDelta(deps);
    expect(cache.calls.indexOf("setActiveTrip")).toBeLessThan(
      cache.calls.indexOf("replaceInvoices"),
    );
    expect(cache.calls.indexOf("setActiveTrip")).toBeLessThan(
      cache.calls.indexOf("replaceReceivables"),
    );
  });
});

describe("pullDelta — kegagalan tidak boleh memajukan syncedAt", () => {
  it("transport gagal ⇒ tidak ada tulisan sama sekali", async () => {
    const cache = fakeSyncCache("2026-07-29T10:00:00.000Z");
    const transport = { fetchDelta: vi.fn(async () => Promise.reject(new Error("offline"))) };

    await expect(pullDelta({ cache, transport } as unknown as PullDeltaDeps)).rejects.toThrow(
      "offline",
    );

    expect(cache.calls).toEqual([]);
    expect(cache.syncedAt()).toBe("2026-07-29T10:00:00.000Z");
  });

  it("upsert gagal di tengah ⇒ syncedAt TETAP di titik lama", async () => {
    // Kalau syncedAt terlanjur maju, pull berikutnya meminta delta setelah titik itu
    // dan baris yang gagal tersimpan hilang selamanya tanpa jejak.
    const cache = fakeSyncCache("2026-07-29T10:00:00.000Z");
    cache.replaceInvoices = () => {
      throw new Error("SQLITE_FULL");
    };
    const transport = fakePullTransport(makePullData({ syncedAt: "2026-07-30T00:00:00.000Z" }));

    await expect(pullDelta({ cache, transport } as unknown as PullDeltaDeps)).rejects.toThrow(
      "SQLITE_FULL",
    );

    expect(cache.syncedAt()).toBe("2026-07-29T10:00:00.000Z");
    expect(cache.calls).not.toContain("setSyncedAt");
  });
});

describe("pullDelta — hasil", () => {
  it("melaporkan syncedAt baru dan jumlah koleksi utama", async () => {
    const data = makePullData({
      syncedAt: "2026-07-30T05:00:00.000Z",
      products: [{ id: "P1" }, { id: "P2" }],
      outletsAssigned: [{ id: "O1" }],
      outstandingInvoices: [{ id: "I1" }, { id: "I2" }, { id: "I3" }],
    } as unknown as Partial<SyncPullData>);
    const { deps } = setup(data);

    expect(await pullDelta(deps)).toEqual({
      syncedAt: "2026-07-30T05:00:00.000Z",
      products: 2,
      outlets: 1,
      invoices: 3,
    });
  });
});
