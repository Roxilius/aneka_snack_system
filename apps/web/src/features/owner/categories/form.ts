/**
 * Terjemahan form kategori → payload backend. MURNI, jadi bisa diuji.
 *
 * Bagian yang paling perlu dijaga: `skuPrefix`. Ia menentukan pola kode SKU otomatis
 * setiap produk di kategori itu (`KRP-0019`), dan mengubahnya setelah ada produk berarti
 * kategori yang sama punya dua pola kode. Karena itu form memperlakukannya sebagai
 * keputusan sekali-tetapkan, bukan isian biasa.
 */
import type { Category } from "@anekasnack/types";
import type { CategoryFormValues, CategorySubmitValues } from "./types";

/** Batas panjang kolom DDL `categories` (V001). */
export const FIELD_LIMITS = { name: 100, skuPrefix: 5 } as const;

export function emptyCategoryForm(): CategoryFormValues {
  return { name: "", skuPrefix: "", description: "" };
}

export function categoryToForm(category: Category): CategoryFormValues {
  return {
    name: category.name,
    skuPrefix: category.skuPrefix,
    description: category.description ?? "",
  };
}

/**
 * Usulan awalan dari nama kategori — MENIRU aturan backend
 * (`CategoryServiceImpl.resolveSkuPrefix`): tiga karakter alfanumerik pertama, huruf besar.
 *
 * Ditiru di sini HANYA untuk mengisi pratinjau saat pengguna mengetik nama, supaya ia
 * tahu kode apa yang akan lahir sebelum menyimpan. Yang menetapkan tetap backend; bila
 * usulan ini bentrok dengan kategori lain, server yang menolak dengan 409 dan pesannya
 * ditempelkan ke field.
 */
export function suggestSkuPrefix(name: string): string {
  const base = name.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return base.slice(0, 3);
}

export function toSubmitValues(values: CategoryFormValues): CategorySubmitValues {
  const skuPrefix = values.skuPrefix.trim().toUpperCase();
  const description = values.description.trim();
  return {
    name: values.name.trim(),
    // Kosong berarti "turunkan dari nama" — dikirim sebagai field yang HILANG, bukan
    // string kosong, karena backend membedakan keduanya.
    ...(skuPrefix ? { skuPrefix } : {}),
    ...(description ? { description } : {}),
  };
}
