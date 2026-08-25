/**
 * Tipe yang dipakai BERSAMA oleh layar dan sheet penghitungnya.
 *
 * Dipisah dari layar sejak sheet berdiri sendiri (22 Agu 2026): mengimpornya dari berkas
 * layar memaksa komponen anak menarik seluruh isi layarnya, dan lingkaran impor yang
 * dihasilkannya baru terlihat saat ada yang menambah satu impor balik.
 */

/**
 * Isian tiga kondisi untuk satu produk, dalam bentuk STRING.
 *
 * String, bukan number, karena isian boleh kosong selagi diketik — `0` yang muncul sendiri
 * begitu isian dihapus mengubah angka yang sedang diketik ulang di tengah jalan, dan itulah
 * cara paling mudah mengirim jumlah yang salah.
 */
export interface RowValue {
  good: string;
  obbf: string;
  spoiled: string;
}

/**
 * Produk yang BELUM dihitung tidak punya entri sama sekali di peta nilai.
 *
 * Ketiadaan entri itulah tanda "belum dihitung" — bukan string kosong, bukan nol. Aturan ini
 * sempat dicabut menjadi baku `0` lalu DIKEMBALIKAN bersama rancangan sheet: yang tak
 * dihitung dianggap LAKU oleh server, jadi satu produk terlewat menagih outlet penuh untuk
 * barang yang masih di raknya. Dengan sheet, menegaskannya cuma dua ketukan — beban yang
 * dulu menjadi alasan pencabutan tidak lagi ada.
 */
export const NILAI_AWAL: RowValue = { good: "0", obbf: "0", spoiled: "0" };
