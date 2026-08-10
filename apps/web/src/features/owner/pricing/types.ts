/**
 * HANYA view/form types — entity `PriceCode`/`PriceCodeItem` tetap di
 * `@anekasnack/types` (conventions.md §4.3).
 */
import type { Rupiah, UUID } from "@anekasnack/types";

/**
 * Nilai form panel Tambah/Ubah price code.
 *
 * `isActive` sengaja TIDAK ada: isi price code diubah di halaman detail, dan
 * menonaktifkan sebuah daftar harga tanpa memindahkan outletnya hanya menghasilkan
 * pertanyaan "outlet ini sekarang pakai harga apa?" — yang jawabannya harus jelas,
 * bukan tergantung satu sakelar.
 */
export interface PriceCodeFormValues {
  code: string;
  name: string;
  description: string;
}

/** Payload yang benar-benar dikirim ke `/price-codes` (`PriceCodeRequest` backend). */
export interface PriceCodeSubmitValues {
  code: string;
  name: string;
  description?: string;
}

/**
 * Satu baris tabel harga di halaman detail: SELURUH produk aktif, bukan hanya yang
 * berharga khusus.
 *
 * Menyembunyikan sisanya membuat owner mengira produk itu tidak terjual di outlet
 * tersebut, padahal ia terjual di harga dasar.
 */
export interface PriceRowView {
  productId: UUID;
  sku: string;
  name: string;
  basePrice: Rupiah;
  /** `null` = tidak punya harga khusus → produk ini memakai harga dasar. */
  codePrice: Rupiah | null;
  /**
   * Selisih terhadap harga dasar; `null` bila memakai harga dasar. Dihitung `deltaRp`
   * (@anekasnack/calc) — conventions.md §1 melarang aritmetika uang ad-hoc di komponen.
   */
  delta: number | null;
}

/** Isian harga per produk saat menyunting. String, karena itulah yang diberikan DOM. */
export type PriceDraft = Record<string, string>;
