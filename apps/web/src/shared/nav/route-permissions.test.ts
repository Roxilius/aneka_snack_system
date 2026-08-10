import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OWNER_NAV, WAREHOUSE_NAV } from "./nav-config";
import { ROUTE_PERMISSIONS, permissionForRoute } from "./route-permissions";

/**
 * Menjaga tiga invarian yang selama ini hanya bisa diperiksa dengan membuka browser satu per
 * satu — dan pernah bobol: nav-config sempat menunjuk 17 rute yang tak punya `page.tsx`, jadi
 * setiap entri menu yang permission-nya dimiliki user berujung 404.
 *
 * Test ini membaca pohon `src/app` sungguhan, bukan daftar yang ditulis ulang, supaya
 * menambah entri menu tanpa membuat halamannya langsung merahkan gate.
 */

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../app");

/** Kumpulkan URL dari pohon App Router: grup `(…)` bukan segmen, `_…` bukan rute. */
function collectRoutes(dir: string, segments: string[] = []): string[] {
  const routes: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      // `app/api/**` adalah route handler (klaster mock), bukan halaman.
      if (entry.name.startsWith("_") || (segments.length === 0 && entry.name === "api")) continue;
      const isGroup = entry.name.startsWith("(");
      routes.push(
        ...collectRoutes(
          path.join(dir, entry.name),
          isGroup ? segments : [...segments, entry.name],
        ),
      );
    } else if (entry.name === "page.tsx") {
      routes.push(`/${segments.join("/")}`);
    }
  }
  return routes;
}

const PAGE_ROUTES = new Set(collectRoutes(APP_DIR));
const NAV_ITEMS = [...OWNER_NAV, ...WAREHOUSE_NAV].flatMap((section) => section.items);

describe("rute halaman vs nav-config", () => {
  it("menemukan pohon app (sanity: peta rute tidak kosong)", () => {
    expect(PAGE_ROUTES.size).toBeGreaterThan(1);
    expect(PAGE_ROUTES.has("/owner/dashboard")).toBe(true);
  });

  it("setiap entri menu punya halaman — tidak ada tautan menu yang berujung 404", () => {
    const menuTanpaHalaman = NAV_ITEMS.filter((item) => !PAGE_ROUTES.has(item.href)).map(
      (item) => `${item.label} → ${item.href}`,
    );
    expect(menuTanpaHalaman).toEqual([]);
  });

  it("setiap rute yang terdaftar di ROUTE_PERMISSIONS punya halaman", () => {
    const tanpaHalaman = Object.keys(ROUTE_PERMISSIONS).filter((href) => !PAGE_ROUTES.has(href));
    expect(tanpaHalaman).toEqual([]);
  });
});

describe("permissionForRoute", () => {
  it("mengembalikan permission yang sama persis dengan nav-config", () => {
    for (const item of NAV_ITEMS) {
      if (!item.permission) continue;
      expect(permissionForRoute(item.href)).toBe(item.permission);
    }
  });

  it("melayani rute yang sengaja tak muncul di menu", () => {
    expect(permissionForRoute("/owner/invoices")).toBe("invoice:read");
  });

  /**
   * Gate menu tak boleh LEBIH LONGGAR daripada gate endpoint yang melayaninya.
   * Layar penjualan (§8) dilayani `invoice:read`; ketika keduanya berbeda, pengguna
   * yang lolos menu justru menemui 403 di dalam layar — penolakan yang berpindah ke
   * tempat yang tidak bisa dijelaskan.
   */
  it("layar penjualan memakai izin yang sama dengan endpointnya", () => {
    expect(permissionForRoute("/owner/invoices")).toBe("invoice:read");
    expect(permissionForRoute("/owner/receivables")).toBe("invoice:read");
  });

  it("melempar untuk rute tak dikenal — bukan diam-diam lolos tanpa izin", () => {
    expect(() => permissionForRoute("/owner/entah-apa")).toThrow(/tidak punya permission/);
  });
});
