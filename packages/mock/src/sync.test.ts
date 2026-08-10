import { describe, expect, it } from "vitest";
import { syncPullSchema } from "@anekasnack/contracts";
import { mockSyncPull } from "./sync";

/**
 * Mode BE memvalidasi respons `/sync/pull` lewat `syncPullSchema`; mode mock melewatinya
 * sepenuhnya — `bootstrap/seed.ts` menyuntikkan bundle ini langsung ke cache SQLite.
 * Artinya fixture bisa menyimpang dari kontrak berbulan-bulan tanpa satu pun test merah,
 * dan penyimpangannya baru terasa persis di hari peralihan ke backend sungguhan.
 *
 * Test ini menutup celah itu: bundle mock harus lolos skema yang SAMA dengan respons asli.
 *
 * Catatan arah dependensi: `@anekasnack/contracts` di sini hanya devDependency, jadi graf
 * runtime paket (`mock → types`) tidak berubah.
 */
describe("mockSyncPull", () => {
  it("lolos syncPullSchema — bentuknya benar-benar sama dengan respons /sync/pull (§15.1)", () => {
    const parsed = syncPullSchema.safeParse(mockSyncPull);

    // Tampilkan issue-nya bila gagal, supaya pesannya menunjuk field, bukan sekadar "false".
    expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
    expect(parsed.success).toBe(true);
  });

  it("berisi data, bukan koleksi kosong — seed yang kosong membuat layar tampak rusak", () => {
    expect(mockSyncPull.products.length).toBeGreaterThan(0);
    expect(mockSyncPull.outletsAssigned.length).toBeGreaterThan(0);
    expect(mockSyncPull.outletProductPrices.length).toBeGreaterThan(0);
  });

  it("hanya outlet ACTIVE yang ikut — outlet menunggu persetujuan tak boleh bisa ditransaksikan", () => {
    expect(mockSyncPull.outletsAssigned.every((o) => o.status === "ACTIVE")).toBe(true);
  });
});
