/**
 * HANYA view/form types — entity `Category` tetap di `@anekasnack/types`
 * (conventions.md §4.3).
 */

/** Nilai form panel Tambah/Ubah kategori. Semua string: itulah yang dikembalikan DOM. */
export interface CategoryFormValues {
  name: string;
  /** Kosong = biarkan backend menurunkannya dari nama. */
  skuPrefix: string;
  description: string;
}

/** Payload yang benar-benar dikirim ke `/categories`. */
export interface CategorySubmitValues {
  name: string;
  skuPrefix?: string;
  description?: string;
}
