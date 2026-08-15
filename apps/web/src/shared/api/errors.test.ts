import { describe, expect, it } from "vitest";
import type { ApiResponse } from "@anekasnack/types";
import {
  LOCAL_ERROR_CODES,
  codeFromStatus,
  errorCodeOf,
  fieldErrorsOf,
  messageFor,
  messageForCode,
} from "./errors";

function res(over: Partial<ApiResponse<unknown>> = {}): ApiResponse<unknown> {
  return {
    success: false,
    message: "Permintaan gagal",
    data: null,
    errors: null,
    timestamp: "2026-07-30T00:00:00",
    path: "/api/auth/login",
    status: 400,
    ...over,
  } as ApiResponse<unknown>;
}

describe("errorCodeOf", () => {
  it("mengambil `code` dari envelope", () => {
    expect(errorCodeOf(res({ errors: { code: "AUTH_INVALID_CREDENTIALS" } }))).toBe(
      "AUTH_INVALID_CREDENTIALS",
    );
  });

  it("undefined bila errors null atau bukan objek", () => {
    expect(errorCodeOf(res({ errors: null }))).toBeUndefined();
    // Cast disengaja: tipe melarangnya, tapi `errors` datang dari JSON di kawat —
    // guard `typeof !== "object"` ada justru untuk backend yang mengirim bentuk lain.
    expect(errorCodeOf(res({ errors: "boom" as unknown as ApiResponse<unknown>["errors"] }))).toBeUndefined();
  });
});

describe("messageFor", () => {
  it("memakai pesan Indonesia dari katalog bila code dikenal", () => {
    expect(messageFor(res({ errors: { code: "AUTH_INVALID_CREDENTIALS" } }))).toBe(
      "Email atau password salah",
    );
  });

  it("jatuh ke message server bila code tidak dikenal", () => {
    expect(messageFor(res({ errors: { code: "KODE_BARU" }, message: "Pesan dari server" }))).toBe(
      "Pesan dari server",
    );
  });

  it("jatuh ke pesan generik bila server tidak mengirim message", () => {
    // Envelope tanpa message tidak boleh membuat UI menampilkan string kosong.
    expect(messageFor(res({ errors: null, message: "" }))).toBe("Terjadi kesalahan, coba lagi.");
  });

  /**
   * `VALIDATION_FAILED` dipakai backend untuk DUA hal berbeda, dan hanya yang ber-`fields`
   * benar-benar soal isian. Penolakan bisnis di bawah ini datang dari
   * `POST /trips/{id}/close` — dialog yang seluruh isiannya sudah benar dulu menampilkan
   * "Ada isian yang belum benar", sehingga satu-satunya keterangan yang bisa menolong
   * owner (berapa pcs yang masih di van) tak pernah sampai.
   */
  it("VALIDATION_FAILED tanpa peta field → pakai pesan server", () => {
    expect(
      messageFor(
        res({
          errors: { code: "VALIDATION_FAILED" },
          message: "Van masih berisi 4 pcs; kosongkan lewat opname sebelum trip ditutup.",
          status: 422,
        }),
      ),
    ).toBe("Van masih berisi 4 pcs; kosongkan lewat opname sebelum trip ditutup.");
  });

  it("VALIDATION_FAILED BER-peta field → tetap pesan katalog", () => {
    // Di sini sorotan per-field yang menerangkan, jadi kalimat ringkas justru lebih baik
    // daripada "Periksa kembali setoran" yang mengulang apa yang sudah terlihat.
    expect(
      messageFor(
        res({
          errors: { code: "VALIDATION_FAILED", fields: { cashDeposited: "Wajib diisi." } },
          message: "Periksa kembali setoran",
        }),
      ),
    ).toBe("Ada isian yang belum benar");
  });

  it("VALIDATION_FAILED tanpa field DAN tanpa pesan server → pesan katalog", () => {
    expect(messageFor(res({ errors: { code: "VALIDATION_FAILED" }, message: "  " }))).toBe(
      "Ada isian yang belum benar",
    );
  });
});

describe("messageForCode — jalur BACA (serverApiGet)", () => {
  it("memetakan code katalog §16.2", () => {
    expect(messageForCode("PERMISSION_DENIED")).toBe("Anda tidak punya akses ke fitur ini");
  });

  it("memetakan kegagalan yang lahir di FE (tanpa code dari server)", () => {
    expect(messageForCode(LOCAL_ERROR_CODES.NETWORK_UNAVAILABLE)).toContain("Periksa koneksi");
    expect(messageForCode(LOCAL_ERROR_CODES.CONTRACT_MISMATCH)).toContain("tidak sesuai kontrak");
  });

  it("code tak dikenal → pakai pesan server bila ada", () => {
    expect(messageForCode("KODE_BARU", "Pesan dari server")).toBe("Pesan dari server");
  });

  it("tanpa code & tanpa pesan server → pesan generik (bukan string kosong)", () => {
    expect(messageForCode(undefined)).toBe("Terjadi kesalahan, coba lagi.");
    expect(messageForCode("", "   ")).toBe("Terjadi kesalahan, coba lagi.");
  });
});

describe("codeFromStatus — backend error tanpa errors.code", () => {
  it("memetakan status auth/izin/not-found ke code katalog", () => {
    expect(codeFromStatus(401)).toBe("AUTH_TOKEN_INVALID");
    expect(codeFromStatus(403)).toBe("PERMISSION_DENIED");
    expect(codeFromStatus(404)).toBe("RESOURCE_NOT_FOUND");
  });

  it("status lain tidak dipaksakan punya code", () => {
    // 500/502 tak punya arti domain — memaksakan code justru menyesatkan.
    expect(codeFromStatus(500)).toBeUndefined();
    expect(codeFromStatus(200)).toBeUndefined();
  });
});

describe("fieldErrorsOf", () => {
  it("memetakan validasi 400 jadi field→message", () => {
    const fields = { email: "Email format tidak valid", password: "Minimal 6 karakter" };
    expect(fieldErrorsOf(res({ errors: { code: "VALIDATION_FAILED", fields } }))).toEqual(fields);
  });

  /**
   * Peta field hidup di `errors.fields`, terpisah dari `errors.code`. Versi lama
   * menaruh keduanya berdampingan lalu menyaring `k !== "code"` — dan outlet punya
   * field yang namanya PERSIS `code`, sehingga pesan validasinya ikut terbuang dan
   * isian Kode tak pernah tersorot meski server menolaknya.
   */
  it("field bernama `code` ikut terbaca, tidak tertukar dengan kode error", () => {
    expect(
      fieldErrorsOf(
        res({
          errors: {
            code: "VALIDATION_FAILED",
            fields: { code: "Maksimal 20 karakter.", name: "wajib diisi" },
          },
        }),
      ),
    ).toEqual({ code: "Maksimal 20 karakter.", name: "wajib diisi" });
  });

  it("mengabaikan nilai non-string", () => {
    expect(
      fieldErrorsOf(res({ errors: { code: "VALIDATION_FAILED", fields: { email: "wajib", limit: 5 } } })),
    ).toEqual({ email: "wajib" });
  });

  it("undefined bila tidak ada error field sama sekali", () => {
    expect(fieldErrorsOf(res({ errors: { code: "PERMISSION_DENIED" } }))).toBeUndefined();
    expect(fieldErrorsOf(res({ errors: { code: "VALIDATION_FAILED", fields: {} } }))).toBeUndefined();
    expect(fieldErrorsOf(res({ errors: null }))).toBeUndefined();
  });
});
