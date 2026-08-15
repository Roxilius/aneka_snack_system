/**
 * HANYA view/form types — entity `VanLoading` dkk tetap di `@anekasnack/types`
 * (conventions.md §4.3).
 */
import type { PackageType } from "@anekasnack/types";

/**
 * Satu baris DRAF packing list — satu kemasan, bukan satu baris ledger stok.
 *
 * `qty` dan `weightKg` string karena itulah yang dikembalikan DOM: `<input
 * type="number">` pun memberi `""` saat dikosongkan, dan memaksanya jadi `number` di
 * sini mengubah "belum diisi" menjadi 0 — yaitu baris yang lolos validasi tapi tidak
 * memindahkan apa pun.
 *
 * `rowId` LOKAL, bukan id server: baris draf belum pernah ada di backend, dan React
 * butuh kunci yang stabil selama pengguna menambah/menghapus baris. Produk yang sama
 * boleh muncul di beberapa baris (dua kardus sanjai), jadi `productId` tidak bisa
 * dipakai sebagai kunci.
 */
export interface PackingDraftRow {
  rowId: string;
  packageLabel: string;
  packageType: PackageType;
  productId: string;
  /** Disimpan agar baris tetap bisa dilabeli tanpa memanggil ulang daftar produk. */
  productName: string;
  qty: string;
  weightKg: string;
}

/** Payload satu baris `items[]` pada `POST /trips/{id}/van-loadings`. */
export interface PackingSubmitItem {
  packageLabel?: string;
  packageType: PackageType;
  productId: string;
  qty: number;
  /** Muat van hanya menerima `GOOD` — barang rusak tidak dijual keliling. */
  condition: "GOOD";
  weightKg?: number;
}
