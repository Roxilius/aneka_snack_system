import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatCurrencyDelta,
  formatDate,
  formatDateFull,
  formatPercent,
  parseCurrency,
} from "./index";

/**
 * Intl.NumberFormat("id-ID") menyisipkan NBSP (U+00A0) setelah "Rp", bukan spasi biasa.
 * Ditulis sebagai escape agar terbaca; sebelumnya karakter itu diketik langsung
 * sehingga tak terlihat di source dan regex-nya mustahil dibaca.
 */
const NBSP = /\u00a0/g;

describe("formatCurrency", () => {
  it("integer Rupiah tanpa desimal", () => {
    expect(formatCurrency(15000).replace(NBSP, " ")).toBe("Rp 15.000");
  });
  it("null → Rp 0", () => {
    expect(formatCurrency(null).replace(NBSP, " ")).toBe("Rp 0");
  });
});

describe("formatCurrencyCompact", () => {
  it("juta", () => expect(formatCurrencyCompact(18_400_000)).toBe("Rp 18,4 jt"));
  it("miliar", () => expect(formatCurrencyCompact(1_200_000_000)).toBe("Rp 1,2 m"));
});

describe("formatCurrencyDelta — selisih bertanda (§14.1 salesComparison)", () => {
  it("positif memakai bentuk ringkas, bukan angka penuh", () => {
    expect(formatCurrencyDelta(2_200_000)).toBe("+Rp 2,2 jt");
  });
  it("negatif tetap ringkas — inilah yang tidak bisa dilakukan formatCurrencyCompact sendiri", () => {
    expect(formatCurrencyDelta(-2_200_000)).toBe("-Rp 2,2 jt");
  });
  it("di bawah 1 juta jatuh ke format penuh", () => {
    expect(formatCurrencyDelta(-350_000).replace(NBSP, " ")).toBe("-Rp 350.000");
  });
  it("nol tidak bertanda", () => {
    expect(formatCurrencyDelta(0).replace(NBSP, " ")).toBe("Rp 0");
  });
});

describe("formatPercent", () => {
  it("bulat tanpa desimal", () => expect(formatPercent(8)).toBe("8%"));
  it("desimal memakai koma id-ID, maksimum 1 angka", () => {
    expect(formatPercent(8.42)).toBe("8,4%");
  });
  it("signed menambahkan + hanya untuk positif", () => {
    expect(formatPercent(8, { signed: true })).toBe("+8%");
    expect(formatPercent(0, { signed: true })).toBe("0%");
  });
  it("negatif tetap bertanda minus walau tanpa opsi signed", () => {
    expect(formatPercent(-3)).toBe("-3%");
    expect(formatPercent(-3, { signed: true })).toBe("-3%");
  });
});

describe("parseCurrency", () => {
  it("teks ber-grup → integer", () => expect(parseCurrency("1.000.000")).toBe(1000000));
});

describe("formatDate — WIB (UTC→Asia/Jakarta)", () => {
  it("naif UTC ditafsir UTC lalu ditampilkan WIB", () => {
    // 2026-05-27T23:30:00Z → 28 Mei di WIB (UTC+7).
    expect(formatDate("2026-05-27T23:30:00")).toContain("28");
  });

  it("formatDateFull menyertakan nama hari dan bulan panjang", () => {
    // 2026-07-25T07:32:00Z = Sabtu 25 Juli 2026, 14:32 WIB.
    expect(formatDateFull("2026-07-25T07:32:00")).toBe("Sabtu, 25 Juli 2026");
  });
});
