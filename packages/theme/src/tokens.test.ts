import { describe, expect, it } from "vitest";
import { palette, semanticColors, type SemanticColorName } from "./tokens";

/**
 * `SemanticColorName` diturunkan dari `semanticColors.light` SAJA, sedangkan `dark` hanya
 * `as const`. Akibatnya token yang ada di mode terang tapi lupa ditambahkan di mode gelap
 * bukan error TypeScript — konsumen yang membaca `semanticColors[mode][name]` diam-diam
 * menerima `undefined`, dan gejalanya baru terlihat sebagai satu elemen tak berwarna di
 * mode gelap, yang mudah lolos dari mata saat review.
 *
 * Token juga di-mirror manual ke `apps/web/src/app/globals.css` dan
 * `apps/mobile/global.css`; makin longgar berkas ini, makin sunyi penyimpangannya.
 */

const HEX = /^#[0-9a-f]{3,8}$/i;

describe("semanticColors", () => {
  it("mode gelap punya token yang sama persis dengan mode terang", () => {
    const light = Object.keys(semanticColors.light).sort();
    const dark = Object.keys(semanticColors.dark).sort();
    expect(dark).toEqual(light);
  });

  it("tidak ada nilai kosong atau undefined di kedua mode", () => {
    for (const mode of ["light", "dark"] as const) {
      const kosong = Object.entries(semanticColors[mode]).filter(([, v]) => !v);
      expect(kosong).toEqual([]);
    }
  });

  it("semua nilai berupa hex — komponen tak boleh menerima nilai tak terduga", () => {
    for (const mode of ["light", "dark"] as const) {
      const bukanHex = Object.entries(semanticColors[mode]).filter(([, v]) => !HEX.test(v));
      expect(bukanHex).toEqual([]);
    }
  });

  it("latar dan teks utama berbeda di tiap mode — penjaga salin-tempel antar mode", () => {
    for (const mode of ["light", "dark"] as const) {
      expect(semanticColors[mode].background).not.toBe(semanticColors[mode].foreground);
    }
  });

  it("mode terang dan gelap tidak memakai latar yang sama", () => {
    expect(semanticColors.light.background).not.toBe(semanticColors.dark.background);
  });

  it("nama token bisa dipakai untuk kedua mode (kontrak SemanticColorName)", () => {
    const names = Object.keys(semanticColors.light) as SemanticColorName[];
    for (const name of names) {
      expect(typeof semanticColors.dark[name]).toBe("string");
    }
  });
});

describe("palette", () => {
  it("seluruh nilai warna berupa hex yang sah", () => {
    const bukanHex: string[] = [];
    const walk = (node: unknown, path: string) => {
      if (typeof node === "string") {
        if (!HEX.test(node)) bukanHex.push(`${path} = ${node}`);
        return;
      }
      if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
      }
    };
    walk(palette, "palette");
    expect(bukanHex).toEqual([]);
  });
});
