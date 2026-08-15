/** HANYA view/form types — entity `StockMovement` tetap di `@anekasnack/types`. */
import type { StockCondition } from "@anekasnack/types";

/**
 * MAKSUD pengguna, bukan `movementType` backend.
 *
 * Ada karena `movementType` sendirian tidak cukup menentukan bentuk form: `ADJUSTMENT`
 * dipakai untuk DUA hal yang berlawanan — menambah (barang ditemukan) dan mengurangi
 * (barang hilang/rusak) — dan yang membedakannya cuma lokasi mana yang diisi. Meminta
 * pengguna memilih "Penyesuaian" lalu menebak sendiri bahwa mengisi "lokasi asal"
 * berarti mengurangi adalah teka-teki, bukan form.
 *
 * Pemetaannya ke payload backend ada di `form.ts` (murni), dan backend menegakkan
 * kecocokan yang sama lewat `requireLocationsMatchType` — layar ini UX, bukan penjaga.
 */
export type MovementIntent = "IN" | "OUT" | "TRANSFER" | "ADJUST_ADD" | "ADJUST_SUB";

export interface MovementFormValues {
  intent: MovementIntent;
  productId: string;
  /** Ikut disimpan supaya combobox bisa menampilkan pilihan tanpa memuat ulang daftar. */
  productName: string;
  fromLocationId: string;
  toLocationId: string;
  qty: string;
  condition: StockCondition;
  notes: string;
}
