import { describe, expect, it } from "vitest";
import { parseJsonArray } from "./json";

/**
 * Satu-satunya jalur yang menentukan apakah SATU baris cache rusak memblokir seluruh
 * layar. Perilakunya sengaja memaafkan — dan justru karena itu perlu dikunci: bila suatu
 * saat seseorang "merapikannya" menjadi melempar, gejalanya baru muncul di tangan Sales,
 * offline, di lapangan, sebagai daftar yang tak mau terbuka sama sekali.
 */
describe("parseJsonArray", () => {
  it("membaca array JSON yang sah", () => {
    expect(parseJsonArray<string>('["a","b"]')).toEqual(["a", "b"]);
  });

  it("array kosong tetap array kosong", () => {
    expect(parseJsonArray("[]")).toEqual([]);
  });

  it("null / undefined / string kosong → array kosong, bukan lemparan", () => {
    expect(parseJsonArray(null)).toEqual([]);
    expect(parseJsonArray(undefined)).toEqual([]);
    expect(parseJsonArray("")).toEqual([]);
  });

  it("JSON rusak → array kosong (baris cacat tidak boleh mematikan layar)", () => {
    expect(parseJsonArray("{bukan json")).toEqual([]);
    expect(parseJsonArray("[1,2")).toEqual([]);
  });

  it("JSON sah tapi BUKAN array → array kosong", () => {
    // Kolom berubah bentuk karena migrasi lama; pemanggil tetap menerima sesuatu
    // yang bisa di-`map`, bukan objek yang meledak di baris berikutnya.
    expect(parseJsonArray('{"a":1}')).toEqual([]);
    expect(parseJsonArray('"teks"')).toEqual([]);
    expect(parseJsonArray("42")).toEqual([]);
    expect(parseJsonArray("null")).toEqual([]);
  });
});
