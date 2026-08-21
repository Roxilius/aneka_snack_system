import type { ExpenseCategory } from "@anekasnack/types";

/**
 * Nama kategori biaya dalam bahasa Indonesia — satu sumber untuk seluruh aplikasi mobile.
 *
 * Turun ke `shared/lib` setelah terbukti dibutuhkan DUA fitur: layar Biaya memakainya untuk
 * pemilih kategori dan kartu riwayat, dan peringkas antrean di tab Sinkron memakainya untuk
 * menyebut entri yang akan hilang bila dibatalkan. `features/*` dilarang saling impor
 * (ditegakkan lint), jadi lapisan ini satu-satunya jalan yang tidak menyalin daftarnya.
 *
 * Yang TIDAK ikut turun: ikon per kategori. Ia hanya dipakai satu layar, dan konstanta yang
 * dipindahkan sebelum ada pemakai keduanya hanya memindahkan tempat membacanya.
 *
 * Kategorinya sendiri berasal dari `EXPENSE_CATEGORIES` di `@anekasnack/constants`. Peta ini
 * `Record` penuh, bukan `Partial`: menambah kategori di sana akan menggagalkan typecheck di
 * sini, dan itu memang yang diinginkan — kategori baru yang lupa dinamai akan muncul di layar
 * sebagai kode mentah berhuruf besar.
 */
export const LABEL_KATEGORI_BIAYA: Record<ExpenseCategory, string> = {
  FUEL: "Bensin",
  FOOD: "Makan",
  TOLL: "Tol",
  PARKING: "Parkir",
  LODGING: "Penginapan",
  CIGARETTE: "Rokok",
  OTHER: "Lainnya",
};

/**
 * Nama kategori untuk nilai yang belum tentu dikenali — mis. `category` yang dibaca dari
 * payload outbox, yang bentuknya JSON bebas dan bisa berasal dari versi aplikasi lain.
 *
 * Nilai tak dikenal dikembalikan APA ADANYA, bukan dijatuhkan ke "Lainnya": entri antrean
 * yang akan dibatalkan pengguna harus terbaca sebagai dirinya sendiri, dan menamainya
 * "Lainnya" menyembunyikan justru hal yang membuatnya perlu diperiksa.
 */
export function labelKategoriBiaya(kategori: string): string {
  return LABEL_KATEGORI_BIAYA[kategori as ExpenseCategory] ?? kategori;
}
