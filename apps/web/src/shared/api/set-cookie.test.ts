import { describe, expect, it } from "vitest";
import { findSetCookie } from "./set-cookie";

const NAME = "asnack_sid";

describe("findSetCookie", () => {
  it("mengambil value + maxAge dari cookie yang dicari", () => {
    expect(
      findSetCookie([`${NAME}=abc123; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`], NAME),
    ).toEqual({ value: "abc123", maxAge: 2592000 });
  });

  it("menerima varian berprefiks __Host- (cookie secure backend)", () => {
    expect(findSetCookie([`__Host-${NAME}=xyz; Path=/; Secure`], NAME)).toEqual({ value: "xyz" });
  });

  it("tanpa Max-Age → cookie sesi (maxAge absen, bukan 0)", () => {
    // 0 akan menyuruh browser MENGHAPUS cookie — beda arti dengan "umur browser".
    expect(findSetCookie([`${NAME}=abc; Path=/`], NAME)).toEqual({ value: "abc" });
  });

  it("value yang mengandung `=` tidak terpotong", () => {
    // Token opaque backend (mis. base64) lazim berakhiran `=`.
    expect(findSetCookie([`${NAME}=YWJjZA==; Path=/`], NAME)).toEqual({ value: "YWJjZA==" });
  });

  it("memilih cookie yang benar di antara beberapa Set-Cookie", () => {
    expect(
      findSetCookie(["other=1; Path=/", `${NAME}=target; Path=/; Max-Age=60`, "ga=2"], NAME),
    ).toEqual({ value: "target", maxAge: 60 });
  });

  it("Max-Age tak berupa angka diabaikan, cookie tetap dipakai", () => {
    // Sesi yang sah tidak boleh hangus hanya karena satu atribut cacat.
    expect(findSetCookie([`${NAME}=abc; Max-Age=abc`], NAME)).toEqual({ value: "abc" });
  });

  it("null bila cookie tidak ada, daftar kosong, atau bentuknya rusak", () => {
    expect(findSetCookie([`lain=1; Path=/`], NAME)).toBeNull();
    expect(findSetCookie([], NAME)).toBeNull();
    expect(findSetCookie([`${NAME}`], NAME)).toBeNull();
  });

  it("tidak tertukar dengan cookie yang namanya berawalan sama", () => {
    expect(findSetCookie([`${NAME}_backup=lain; Path=/`], NAME)).toBeNull();
  });
});
