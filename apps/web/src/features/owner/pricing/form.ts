/**
 * Terjemahan form price code → payload backend. MURNI, jadi bisa diuji.
 */
import type { PriceCode } from "@anekasnack/types";
import type { PriceCodeFormValues, PriceCodeSubmitValues } from "./types";

/** Batas panjang kolom DDL `price_codes` (V001), sama dengan @Size di `PriceCodeRequest`. */
export const FIELD_LIMITS = { code: 10, name: 100 } as const;

/**
 * Kode hanya huruf/angka/tanda hubung — cerminan @Pattern di backend.
 *
 * Dibatasi di sini juga, bukan hanya di server: kode dipakai sebagai label pendek di
 * daftar outlet dan di kartu harga, dan spasi atau tanda baca membuatnya tak terbaca
 * sebagai kode sama sekali.
 */
export const CODE_PATTERN = /^[A-Z0-9-]+$/;

export function emptyPriceCodeForm(): PriceCodeFormValues {
  return { code: "", name: "", description: "" };
}

export function priceCodeToForm(priceCode: PriceCode): PriceCodeFormValues {
  return {
    code: priceCode.code,
    name: priceCode.name,
    description: priceCode.description ?? "",
  };
}

export function toSubmitValues(values: PriceCodeFormValues): PriceCodeSubmitValues {
  const description = values.description.trim();
  return {
    // Huruf BESAR: partial unique index V001 memakai `lower(code)`, jadi "a" dan "A"
    // adalah kode yang sama — menyimpannya apa adanya hanya membuat daftar tampak
    // punya dua entri berbeda yang sebenarnya bentrok.
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    // Kosong dikirim sebagai field yang HILANG, bukan string kosong.
    ...(description ? { description } : {}),
  };
}
