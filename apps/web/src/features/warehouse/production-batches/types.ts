/** HANYA view/form types — entity `ProductionBatch` tetap di `@anekasnack/types`. */

export interface BatchFormValues {
  productId: string;
  /** Ikut disimpan supaya combobox menampilkan pilihan tanpa memuat ulang daftar. */
  productName: string;
  qty: string;
  batchCode: string;
  productionDate: string;
  /** Kosong = produk tanpa batas kedaluwarsa (sah; §5.1 `expiryDate` nullable). */
  expiryDate: string;
  warehouseLocationId: string;
  notes: string;
}
