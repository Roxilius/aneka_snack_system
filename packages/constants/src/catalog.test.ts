import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, PERMISSIONS } from "./permissions";
import { ERROR_CODES, ERROR_MESSAGES } from "./error-codes";

/**
 * Dua katalog ini adalah MIRROR dari sisi server: `PERMISSIONS` mengikuti seed
 * `db-migration/V003__seed_initial_auth_data.sql`, `ERROR_CODES` mengikuti API_CONTRACT §16.2.
 * Keduanya panjang dan disunting dengan tangan — persis bentuk berkas yang mudah kena
 * salin-tempel: satu nilai kembar, atau satu code yang lupa diberi pesan.
 *
 * Kesalahan seperti itu tidak membuat apa pun gagal dikompilasi; gejalanya baru muncul
 * sebagai tombol yang tak pernah tampil, atau dialog error yang kosong.
 */

describe("PERMISSIONS", () => {
  it("tidak ada nilai kembar — dua kunci berbeda tak boleh menunjuk permission yang sama", () => {
    const values = Object.values(PERMISSIONS);
    expect(new Set(values).size).toBe(values.length);
  });

  it("semuanya berformat resource:action huruf kecil", () => {
    const menyimpang = Object.entries(PERMISSIONS).filter(
      ([, value]) => !/^[a-z][a-z_]*:[a-z][a-z_]*$/.test(value),
    );
    expect(menyimpang).toEqual([]);
  });

  it("ALL_PERMISSIONS memuat seluruh isi katalog", () => {
    expect([...ALL_PERMISSIONS].sort()).toEqual(Object.values(PERMISSIONS).sort());
  });
});

describe("ERROR_CODES", () => {
  it("kunci dan nilainya identik — mencegah salin-tempel yang menggeser satu baris", () => {
    for (const [key, value] of Object.entries(ERROR_CODES)) {
      expect(value).toBe(key);
    }
  });

  it("setiap code punya pesan Indonesia, tidak ada yang kosong", () => {
    const tanpaPesan = Object.values(ERROR_CODES).filter(
      (code) => !ERROR_MESSAGES[code] || ERROR_MESSAGES[code].trim() === "",
    );
    expect(tanpaPesan).toEqual([]);
  });

  it("tidak ada pesan untuk code yang sudah tidak ada di katalog", () => {
    const codes = new Set<string>(Object.values(ERROR_CODES));
    expect(Object.keys(ERROR_MESSAGES).filter((k) => !codes.has(k))).toEqual([]);
  });
});
