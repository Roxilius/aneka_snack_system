/**
 * HANYA view/form types — entity `Outlet` tetap di `@anekasnack/types`
 * (conventions.md §4.3).
 */

/**
 * Nilai form panel Tambah/Ubah outlet. Semua string: itulah yang dikembalikan DOM,
 * termasuk koordinat — `<input type="number">` pun memberi `""` saat dikosongkan, dan
 * memaksanya jadi `number` di sini akan mengubah "belum diisi" menjadi `0`.
 *
 * `status` sengaja TIDAK ada. Backend yang menentukannya saat outlet dibuat (owner →
 * ACTIVE, selain itu → PENDING_APPROVAL) dan ia hanya berubah lewat aksi Setujui;
 * menampilkannya sebagai isian akan menjanjikan kendali yang tidak ada.
 */
export interface OutletFormValues {
  /** Kosong = belum punya kode. Outlet buatan sales memang begitu. */
  code: string;
  name: string;
  address: string;
  city: string;
  provinceId: string;
  /** Kosong = outlet memakai harga dasar untuk seluruh produk (§4.6). */
  priceCodeId: string;
  contactPerson: string;
  contactPhone: string;
  /** Angka dalam bentuk teks — kosong berarti PAKAI YANG SUDAH ADA, bukan nol. */
  paymentTermDays: string;
  latitude: string;
  longitude: string;
}

/** Payload yang benar-benar dikirim ke `/outlets` (`OutletRequest` backend). */
export interface OutletSubmitValues {
  code?: string;
  name: string;
  address: string;
  city: string;
  provinceId: string;
  priceCodeId?: string;
  contactPerson?: string;
  contactPhone?: string;
  paymentTermDays?: number;
  latitude?: number;
  longitude?: number;
}
