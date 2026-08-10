import type { Outlet } from "@anekasnack/types";
import { findPriceCode, findProvince } from "@/server/mock-store";

/**
 * KLASTER MOCK. Validasi body `OutletRequest` — dipakai POST dan PUT, karena backend
 * memakai record yang sama untuk keduanya (`@Valid OutletRequest`).
 *
 * Berkas `_`-prefix: bukan route, hanya penolong sesegmen.
 */

/** Batas panjang kolom DDL `outlets` (V001), sama dengan @Size di OutletRequest. */
export const MAX = {
  code: 20,
  name: 200,
  city: 100,
  contactPerson: 100,
  contactPhone: 20,
} as const;

export interface OutletBody {
  code?: string;
  name: string;
  address: string;
  city: string;
  provinceId: string;
  /** §4.6 — kosong berarti seluruh produk memakai harga dasar. */
  priceCodeId?: string;
  contactPerson?: string;
  contactPhone?: string;
  latitude?: number;
  longitude?: number;
}

type RawBody = Partial<Record<keyof OutletBody, unknown>>;

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * Koordinat: hanya angka yang diterima. String kosong / `null` berarti "tidak diisi",
 * BUKAN nol — outlet di 0°,0° adalah titik di Samudra Atlantik, bukan data yang hilang.
 */
function coordinate(
  value: unknown,
  limit: number,
  field: string,
  errors: Record<string, string>,
): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) {
    errors[field] = "Harus berupa angka.";
    return undefined;
  }
  if (n < -limit || n > limit) {
    errors[field] = `Harus antara -${limit} dan ${limit}.`;
    return undefined;
  }
  return n;
}

export type ValidationOutcome =
  | { ok: true; body: OutletBody }
  | { ok: false; errors: Record<string, string> };

export function validateOutletBody(raw: RawBody): ValidationOutcome {
  const errors: Record<string, string> = {};

  const code = str(raw.code);
  if (code.length > MAX.code) errors.code = `Maksimal ${MAX.code} karakter.`;

  const name = str(raw.name);
  if (!name) errors.name = "Nama outlet wajib diisi.";
  else if (name.length > MAX.name) errors.name = `Maksimal ${MAX.name} karakter.`;

  const address = str(raw.address);
  if (!address) errors.address = "Alamat wajib diisi.";

  const city = str(raw.city);
  if (!city) errors.city = "Kota wajib diisi.";
  else if (city.length > MAX.city) errors.city = `Maksimal ${MAX.city} karakter.`;

  const provinceId = str(raw.provinceId);
  if (!provinceId) errors.provinceId = "Provinsi wajib dipilih.";
  // FK NOT NULL di DDL — id ngawur harus jadi 400 yang menunjuk isiannya, bukan 500.
  else if (!findProvince(provinceId)) errors.provinceId = "Provinsi tidak dikenal.";

  /**
   * Price code OPSIONAL: kosong = pakai harga dasar. Id yang TIDAK dikenal tetap
   * ditolak, tidak diam-diam dikosongkan — mengosongkannya berarti seluruh produk di
   * outlet itu turun ke harga dasar tanpa siapa pun tahu (sama seperti `findPriceCode`
   * di `OutletServiceImpl`).
   */
  const priceCodeId = str(raw.priceCodeId);
  if (priceCodeId && !findPriceCode(priceCodeId)) {
    errors.priceCodeId = "Price code tidak dikenal.";
  }

  const contactPerson = str(raw.contactPerson);
  if (contactPerson.length > MAX.contactPerson) {
    errors.contactPerson = `Maksimal ${MAX.contactPerson} karakter.`;
  }

  const contactPhone = str(raw.contactPhone);
  if (contactPhone.length > MAX.contactPhone) {
    errors.contactPhone = `Maksimal ${MAX.contactPhone} karakter.`;
  }

  const latitude = coordinate(raw.latitude, 90, "latitude", errors);
  const longitude = coordinate(raw.longitude, 180, "longitude", errors);

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    body: {
      ...(code ? { code } : {}),
      name,
      address,
      city,
      provinceId,
      ...(priceCodeId ? { priceCodeId } : {}),
      ...(contactPerson ? { contactPerson } : {}),
      ...(contactPhone ? { contactPhone } : {}),
      ...(latitude !== undefined ? { latitude } : {}),
      ...(longitude !== undefined ? { longitude } : {}),
    },
  };
}

/**
 * Body tervalidasi → bentuk baris outlet. PUT adalah REPLACE penuh (backend `apply()`
 * menyetel kesembilan field), jadi field opsional yang tidak dikirim memang menjadi
 * `null` — bukan dipertahankan diam-diam dari nilai lama.
 */
export function outletFieldsOf(body: OutletBody): Omit<Outlet, "id" | "status"> {
  return {
    code: body.code ?? null,
    name: body.name,
    address: body.address,
    city: body.city,
    provinceId: body.provinceId,
    provinceName: findProvince(body.provinceId)?.name,
    priceCodeId: body.priceCodeId ?? null,
    priceCodeName: body.priceCodeId ? (findPriceCode(body.priceCodeId)?.name ?? null) : null,
    contactPerson: body.contactPerson ?? null,
    contactPhone: body.contactPhone ?? null,
    latitude: body.latitude ?? null,
    longitude: body.longitude ?? null,
  };
}
