import type { Outlet } from "@anekasnack/types";
import { navigasiKe, telepon } from "@/src/services/linking";

/**
 * Dua aksi yang bisa dilakukan pada sebuah outlet dari lapangan: MENELEPON dan MENAVIGASI,
 * beserta syarat datanya.
 *
 * Modul MURNI — tanpa komponen. Sebelumnya keduanya hidup di dalam `OutletActions.tsx`
 * bersama sebuah lembar (Modal) yang terbuka saat baris diketuk. Lembar itu DICABUT
 * 19 Agu 2026 atas keputusan owner: ia justru menutupi yang diminta — panel geser nyaris
 * tak pernah dicoba karena ketukan lebih dulu menjawab, sehingga aksi geser yang memang
 * diminta terasa "berubah jadi popup".
 *
 * **Aksi yang datanya tidak ada TIDAK DITAWARKAN**, aturan yang sama dengan pintu-pintu di
 * tab Trip: tombol yang pasti gagal membuat penggunanya mengira aplikasinya rusak. Karena
 * ketiadaan tombol itu sendiri membingungkan, barisnya MENYEBUT sebabnya ("nomor belum
 * diisi", "koordinat belum diisi") alih-alih diam.
 */

/**
 * Nomor dianggap ada hanya bila benar-benar berisi ANGKA.
 *
 * `""`, `" "`, dan `"-"` semuanya lolos pemeriksaan "tidak kosong" tetapi tak satu pun bisa
 * ditelepon — dan tombol telepon yang membuka pemanggil berisi tanda hubung adalah tombol
 * yang gagal di depan pelanggan, bukan di layar pengembang.
 */
export function punyaNomor(outlet: Outlet): boolean {
  return /\d/.test(outlet.contactPhone ?? "");
}

/**
 * Koordinat dianggap ada hanya bila KEDUANYA terisi.
 *
 * Satu sisi saja menghasilkan titik di garis khatulistiwa atau di meridian nol — peta yang
 * terbuka di tengah Samudra Atlantik, bukan peta yang gagal terbuka. Kegagalan yang terlihat
 * seperti keberhasilan adalah yang paling mahal di lapangan.
 */
export type OutletBerkoordinat = Outlet & { latitude: number; longitude: number };

/**
 * Sengaja TYPE PREDICATE, bukan `boolean`: pemanggilnya (hitung jarak, buka peta) butuh
 * kompilator TAHU kedua kolom itu ada sesudah pemeriksaan ini — kalau tidak, satu-satunya
 * jalan adalah `as number` di setiap tempat, dan cast semacam itu tetap lolos ketika kelak
 * kolomnya benar-benar null.
 */
export function punyaKoordinat(outlet: Outlet): outlet is OutletBerkoordinat {
  return typeof outlet.latitude === "number" && typeof outlet.longitude === "number";
}

export async function telponOutlet(outlet: Outlet): Promise<boolean> {
  return punyaNomor(outlet) ? telepon(outlet.contactPhone ?? "") : false;
}

export async function navigasiKeOutlet(outlet: Outlet): Promise<boolean> {
  if (!punyaKoordinat(outlet)) return false;
  return navigasiKe(outlet.latitude, outlet.longitude, outlet.name);
}
