/**
 * HANYA view/form types — bukan re-deklarasi entity (entity di @anekasnack/types).
 * Batas isi file ini ditetapkan conventions.md §4.3: `*FormValues` / `*Stats` / `*View`.
 */
import type { Product, ProductionBatch, StockBalance, StockMovement } from "@anekasnack/types";

/**
 * Nilai form panel Tambah/Ubah.
 *
 * `basePrice` dan `lowStockThreshold` bertipe `string` DENGAN SENGAJA: keduanya diketik
 * lewat input bertopeng ("12.000"), dan `react-hook-form` mengembalikan string dari DOM
 * apa pun tipe yang dideklarasikan. Menuliskannya `number` di sini hanya membuat compiler
 * percaya pada sesuatu yang tidak benar — versi lama file ini melakukan itu, dan
 * `lowStockThreshold` terkirim ke backend sebagai string tanpa ada yang menyadarinya.
 * Konversi ke integer Rupiah terjadi satu kali, di `actions.ts`.
 */
export interface ProductFormValues {
  skuMode: "auto" | "manual";
  sku: string;
  name: string;
  categoryId: string;
  basePrice: string;
  unit: string;
  lowStockThreshold: string;
  description: string;
}

/** Payload yang benar-benar dikirim ke `/products` — sudah bertipe domain. */
export interface ProductSubmitValues {
  sku?: string;
  name: string;
  categoryId: string;
  basePrice: number;
  unit: string;
  lowStockThreshold: number;
  description?: string;
}

/** Proyeksi baris daftar — subset `Product` yang benar-benar dirender tabel. */
export type ProductRowView = Pick<
  Product,
  "id" | "sku" | "name" | "categoryId" | "categoryName" | "basePrice" | "unit" | "lowStockThreshold" | "isActive"
>;

/** Rakitan halaman detail; tiap bagian dimuat & gagal sendiri-sendiri. */
export interface ProductDetailView {
  product: Product;
  balances: StockBalance[];
  movements: StockMovement[];
  batches: ProductionBatch[];
}
