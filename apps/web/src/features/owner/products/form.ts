/**
 * Terjemahan form → payload backend. MURNI (tanpa `server-only`, tanpa React) supaya
 * bisa diuji: inilah satu-satunya titik tempat string dari DOM menjadi angka, dan
 * kesalahannya senyap — harga yang salah baru terlihat setelah tercetak di invoice.
 */
import { groupDigits, parseCurrency } from "@anekasnack/format";
import type { Product } from "@anekasnack/types";
import type { ProductFormValues, ProductSubmitValues } from "./types";

export const DEFAULT_UNIT = "pcs";

/** Satuan yang dipakai Aneka. Backend menyimpannya sebagai VARCHAR bebas — tak ada master. */
export const UNIT_OPTIONS = ["pcs", "pak", "dus", "kg", "gram", "lusin"] as const;

/** Batas panjang kolom DDL `products` — ditegakkan di form agar tak berujung 500 di DB. */
export const FIELD_LIMITS = { sku: 50, name: 200, unit: 20 } as const;

export function emptyProductForm(): ProductFormValues {
  return {
    // Otomatis sebagai default: sebagian besar produk baru tidak butuh kode khusus, dan
    // SKU yang salah ketik tak bisa diperbaiki dengan menghapus produk (§4.4).
    skuMode: "auto",
    sku: "",
    name: "",
    categoryId: "",
    basePrice: "",
    unit: DEFAULT_UNIT,
    lowStockThreshold: "",
    description: "",
  };
}

/**
 * Isi form dari baris daftar yang SUDAH ada di memori — tanpa fetch, karena itulah yang
 * membuat panel bisa menutup tanpa daftar ter-reload (posisi gulir, pencarian, dan
 * filter bertahan). `description` sengaja kosong: `ProductResponse` backend tidak
 * mengirimnya sama sekali, jadi mengisinya berarti menebak.
 */
export function productToForm(product: Product): ProductFormValues {
  return {
    skuMode: "manual",
    sku: product.sku,
    name: product.name,
    categoryId: product.categoryId,
    // `groupDigits`, bukan `String`: isiannya bertopeng titik-ribuan saat DIKETIK, jadi
    // membukanya dengan "12000" polos membuat produk lama tampil berbeda dari produk
    // yang baru diketik — dan topengnya baru menyala setelah pengguna menyentuh isian.
    // `owner/pricing/selectors.ts` sudah benar sejak awal; berkas ini yang tertinggal.
    basePrice: groupDigits(product.basePrice),
    unit: product.unit,
    lowStockThreshold: groupDigits(product.lowStockThreshold),
    description: product.description ?? "",
  };
}

/**
 * `parseCurrency` dipakai untuk KEDUA angka karena keduanya diketik bertopeng
 * titik-ribuan: `Number("12.000")` menghasilkan 12, bukan 12000.
 */
export function toSubmitValues(values: ProductFormValues): ProductSubmitValues {
  const description = values.description.trim();
  const sku = values.sku.trim();
  return {
    // Mode otomatis: `sku` TIDAK dikirim agar backend yang membuatnya. Mengirim string
    // kosong akan ditolak `@NotBlank`, bukan diartikan "buatkan".
    ...(values.skuMode === "manual" && sku ? { sku } : {}),
    name: values.name.trim(),
    categoryId: values.categoryId,
    basePrice: parseCurrency(values.basePrice),
    unit: values.unit.trim() || DEFAULT_UNIT,
    lowStockThreshold: parseCurrency(values.lowStockThreshold),
    ...(description ? { description } : {}),
  };
}
