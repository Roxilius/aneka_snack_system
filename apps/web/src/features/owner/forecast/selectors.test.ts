import { describe, expect, it } from "vitest";
import type { ProductForecast } from "@anekasnack/types";
import { filterRows, sortRows, summarize, toRows } from "./selectors";

const forecast = (over: Partial<ProductForecast> & { productName: string }): ProductForecast => ({
  productId: `p-${over.productName}`,
  movingAverage30: 5,
  currentStock: 50,
  estimatedDaysCover: 10,
  reorderSuggestion: null,
  ...over,
});

describe("toRows — terjemahan sentinel", () => {
  /**
   * Keadaan BAKU instalasi baru: tanpa penjualan tercatat, backend membalas rata-rata 0
   * dan `estimatedDaysCover` 999 (`DAYS_COVER_CAP`) untuk SETIAP produk. Memajang "999
   * hari" berarti layar berbunyi "aman untuk 2,7 tahun" pada produk berstok NOL.
   */
  it("rata-rata 0 → 'belum ada penjualan', angka 999 tidak pernah muncul", () => {
    const [row] = toRows([
      forecast({
        productName: "Keripik Talas 200g",
        movingAverage30: 0,
        currentStock: 0,
        estimatedDaysCover: 999,
        reorderSuggestion: { qty: 30, urgency: "HIGH" },
      }),
    ]);

    expect(row.measurable).toBe(false);
    expect(row.coverLabel).toBe("belum ada penjualan");
    expect(row.coverLabel).not.toContain("999");
  });

  it("cover 0 pada produk yang bergerak → 'habis hari ini', bukan '0 hari'", () => {
    const [row] = toRows([
      forecast({ productName: "Karak Kaliang 200g", movingAverage30: 30, estimatedDaysCover: 0 }),
    ]);
    expect(row.coverLabel).toBe("habis hari ini");
  });

  it("cover terukur ditampilkan sebagai jumlah hari", () => {
    const [row] = toRows([
      forecast({ productName: "Sanjai", movingAverage30: 5, estimatedDaysCover: 47 }),
    ]);
    expect(row.measurable).toBe(true);
    expect(row.coverLabel).toBe("47 hari");
  });

  /** `reorderSuggestion` boleh null (`.nullish()` di kontrak) — barisnya tetap ada. */
  it("baris tanpa saran tetap dihasilkan, tidak disaring diam-diam", () => {
    const rows = toRows([
      forecast({ productName: "A", reorderSuggestion: null }),
      forecast({ productName: "B", reorderSuggestion: { qty: 100, urgency: "LOW" } }),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0].suggestion).toBeNull();
  });
});

describe("sortRows — paling mendesak di atas", () => {
  const rows = toRows([
    forecast({ productName: "Aman", estimatedDaysCover: 2, reorderSuggestion: { qty: 1, urgency: "LOW" } }),
    forecast({ productName: "Tanpa saran", estimatedDaysCover: 1, reorderSuggestion: null }),
    forecast({ productName: "Mendesak", estimatedDaysCover: 9, reorderSuggestion: { qty: 1, urgency: "HIGH" } }),
    forecast({ productName: "Segera", estimatedDaysCover: 5, reorderSuggestion: { qty: 1, urgency: "MEDIUM" } }),
  ]);

  it("urutan urgency mengalahkan urutan hari-cukup", () => {
    expect(sortRows(rows).map((r) => r.productName)).toEqual([
      "Mendesak",
      "Segera",
      "Aman",
      "Tanpa saran",
    ]);
  });

  it("di dalam urgency yang sama, cover paling pendek di atas", () => {
    const same = toRows([
      forecast({ productName: "B", estimatedDaysCover: 8, reorderSuggestion: { qty: 1, urgency: "HIGH" } }),
      forecast({ productName: "A", estimatedDaysCover: 3, reorderSuggestion: { qty: 1, urgency: "HIGH" } }),
    ]);
    expect(sortRows(same).map((r) => r.productName)).toEqual(["A", "B"]);
  });

  /**
   * Di instalasi baru SELURUH baris bernilai 999 + HIGH, sehingga tanpa pemutus terakhir
   * susunannya berubah-ubah antar muat dan daftar terlihat "berkedip" tanpa sebab.
   */
  it("saat urgency & cover identik, urutan stabil menurut nama", () => {
    const tie = toRows(
      ["Zebra", "Alpha", "Mangga"].map((productName) =>
        forecast({
          productName,
          movingAverage30: 0,
          currentStock: 0,
          estimatedDaysCover: 999,
          reorderSuggestion: { qty: 30, urgency: "HIGH" },
        }),
      ),
    );
    expect(sortRows(tie).map((r) => r.productName)).toEqual(["Alpha", "Mangga", "Zebra"]);
  });

  it("tidak mengubah array masukan", () => {
    const before = rows.map((r) => r.productName);
    sortRows(rows);
    expect(rows.map((r) => r.productName)).toEqual(before);
  });
});

describe("filterRows", () => {
  const rows = toRows([
    forecast({ productName: "H", reorderSuggestion: { qty: 1, urgency: "HIGH" } }),
    forecast({ productName: "M", reorderSuggestion: { qty: 1, urgency: "MEDIUM" } }),
    forecast({ productName: "N", reorderSuggestion: null }),
  ]);

  it("'all' mengembalikan semuanya", () => {
    expect(filterRows(rows, "all")).toHaveLength(3);
  });

  it("menyaring per tingkat urgency", () => {
    expect(filterRows(rows, "HIGH").map((r) => r.productName)).toEqual(["H"]);
    expect(filterRows(rows, "LOW")).toHaveLength(0);
  });

  it("'none' menemukan baris yang TANPA saran", () => {
    expect(filterRows(rows, "none").map((r) => r.productName)).toEqual(["N"]);
  });
});

describe("summarize", () => {
  it("menghitung yang perlu diproduksi dan yang belum bisa dihitung", () => {
    const rows = toRows([
      forecast({ productName: "A", movingAverage30: 0, estimatedDaysCover: 999, reorderSuggestion: { qty: 30, urgency: "HIGH" } }),
      forecast({ productName: "B", movingAverage30: 0, estimatedDaysCover: 999, reorderSuggestion: null }),
      forecast({ productName: "C", movingAverage30: 4, estimatedDaysCover: 3, reorderSuggestion: { qty: 90, urgency: "MEDIUM" } }),
      forecast({ productName: "D", movingAverage30: 4, estimatedDaysCover: 40, reorderSuggestion: null }),
    ]);

    expect(summarize(rows)).toEqual({ total: 4, needProduction: 2, unmeasurable: 2 });
  });

  it("daftar kosong tidak memaksa pemanggil menjaga null", () => {
    expect(summarize([])).toEqual({ total: 0, needProduction: 0, unmeasurable: 0 });
  });
});
