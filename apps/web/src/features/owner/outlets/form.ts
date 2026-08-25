/**
 * Terjemahan form outlet → payload backend. MURNI, jadi bisa diuji.
 *
 * Yang membedakannya dari form lain: outlet punya field OPSIONAL yang berarti berbeda
 * saat kosong. `code` kosong bukan "kode bernama kosong" melainkan "belum punya kode",
 * dan koordinat kosong bukan 0°,0° (titik di Samudra Atlantik) melainkan "tidak dicatat".
 */
import type { Outlet } from "@anekasnack/types";
import type { OutletFormValues, OutletSubmitValues } from "./types";

/** Batas panjang kolom DDL `outlets` (V001), sama dengan @Size di `OutletRequest`. */
export const FIELD_LIMITS = {
  code: 20,
  name: 200,
  city: 100,
  contactPerson: 100,
  contactPhone: 20,
} as const;

/** Rentang koordinat sah; `DECIMAL(10,7)` membatasi ketelitian ke 7 angka desimal. */
export const COORD_LIMITS = { latitude: 90, longitude: 180 } as const;

export function emptyOutletForm(): OutletFormValues {
  return {
    code: "",
    name: "",
    address: "",
    city: "",
    provinceId: "",
    priceCodeId: "",
    contactPerson: "",
    contactPhone: "",
    // Kosong, bukan "60": isian yang sudah terisi angka membuat owner mengira ia
    // sudah memilihnya sendiri, padahal itu baku server yang bisa berubah.
    paymentTermDays: "",
    latitude: "",
    longitude: "",
  };
}

export function outletToForm(outlet: Outlet): OutletFormValues {
  return {
    code: outlet.code ?? "",
    name: outlet.name,
    address: outlet.address,
    city: outlet.city,
    provinceId: outlet.provinceId,
    // `null` (tanpa price code) dan `undefined` sama-sama jadi "" — kosong di isian
    // memang berarti "pakai harga dasar", bukan data yang belum termuat.
    priceCodeId: outlet.priceCodeId ?? "",
    contactPerson: outlet.contactPerson ?? "",
    contactPhone: outlet.contactPhone ?? "",
    paymentTermDays:
      outlet.paymentTermDays == null ? "" : String(outlet.paymentTermDays),
    // `null` dan `undefined` sama-sama jadi "" — bukan string "null" di dalam isian.
    latitude: outlet.latitude == null ? "" : String(outlet.latitude),
    longitude: outlet.longitude == null ? "" : String(outlet.longitude),
  };
}

/**
 * String isian → koordinat. `undefined` berarti "tidak diisi" ATAU "tidak masuk akal";
 * keduanya dikirim sebagai field yang HILANG, bukan sebagai angka yang dikarang.
 *
 * Nilai di luar rentang ditolak di sini juga (bukan hanya oleh backend) supaya salah
 * tukar lintang–bujur — 100.35 sebagai latitude, kesalahan yang sangat mudah terjadi
 * di Indonesia — tidak diam-diam tersimpan sebagai koordinat yang salah benua.
 */
export function parseCoordinate(raw: string, limit: number): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return undefined;
  if (value < -limit || value > limit) return undefined;
  return value;
}

export function toSubmitValues(values: OutletFormValues): OutletSubmitValues {
  const code = values.code.trim().toUpperCase();
  const priceCodeId = values.priceCodeId.trim();
  const contactPerson = values.contactPerson.trim();
  const contactPhone = values.contactPhone.trim();
  const paymentTermDays = parseTermDays(values.paymentTermDays);
  const latitude = parseCoordinate(values.latitude, COORD_LIMITS.latitude);
  const longitude = parseCoordinate(values.longitude, COORD_LIMITS.longitude);

  return {
    // Field opsional yang kosong dikirim sebagai field yang HILANG, bukan string kosong:
    // `""` lolos `@Size` lalu tersimpan sebagai kode kosong yang bentrok dengan outlet
    // lain yang juga "kosong".
    ...(code ? { code } : {}),
    name: values.name.trim(),
    address: values.address.trim(),
    city: values.city.trim(),
    provinceId: values.provinceId,
    // Price code kosong dikirim sebagai field yang HILANG — backend menafsirkannya
    // sebagai "tanpa price code", yang memang maksudnya.
    ...(priceCodeId ? { priceCodeId } : {}),
    ...(contactPerson ? { contactPerson } : {}),
    ...(contactPhone ? { contactPhone } : {}),
    /*
     * Kosong dikirim sebagai field yang HILANG, dan artinya BIARKAN — berbeda dari
     * price code di atas yang hilangnya berarti melepas penetapan. Kolomnya NOT NULL di
     * server, jadi tidak ada nilai yang bisa mewakili "tanpa termin"; yang kosong di
     * layar berarti owner tidak sedang mengubahnya.
     */
    ...(paymentTermDays !== undefined ? { paymentTermDays } : {}),
    ...(latitude !== undefined ? { latitude } : {}),
    ...(longitude !== undefined ? { longitude } : {}),
  };
}

/**
 * Termin dalam hari: bilangan bulat 0–365, atau `undefined` bila isiannya kosong.
 *
 * Angka NEGATIF dan pecahan ditolak menjadi `undefined`, bukan dibulatkan: termin −7
 * hari akan menerbitkan invoice yang jatuh tempo sebelum terbit, dan pembulatan diam-diam
 * membuat owner mengira ia mengetik sesuatu yang lain.
 */
function parseTermDays(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 0 || value > 365) return undefined;
  return value;
}

/**
 * Tautan peta, hanya bila KEDUA koordinat ada — satu saja tidak menunjuk tempat mana pun.
 * Sengaja cuma tautan: layar ini tidak menambah pustaka peta demi satu titik.
 */
export function mapsHref(
  latitude?: number | null,
  longitude?: number | null,
): string | undefined {
  if (latitude == null || longitude == null) return undefined;
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}
