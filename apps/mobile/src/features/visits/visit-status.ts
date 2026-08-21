import type { Activity, UUID } from "@anekasnack/types";

/**
 * Penanda kunjungan per outlet pada SATU trip — aturannya, terpisah dari layar.
 *
 * **Aturannya menyalin cara backend menghitung `outletsVisited`** (§14.3: outlet BERBEDA
 * yang punya activity `NORMAL` + `COMPLETED`), dan itu bukan kebetulan yang boleh
 * bergeser: angka "outlet dikunjungi" di tab Beranda dan tanda di daftar ini menjawab
 * pertanyaan yang sama. Bila keduanya menghitung dengan cara berbeda, sales akan melihat
 * "3 outlet dikunjungi" di Beranda sementara di sini yang bertanda hanya dua — dan tidak
 * ada satu pun layar yang terlihat salah.
 *
 * Empat keadaan, dan `TUTUP` adalah yang paling mudah salah dirancang:
 *
 * - `DIKUNJUNGI` — `NORMAL` + `COMPLETED`. Persis yang dicacah backend.
 * - `BERLANGSUNG` — `NORMAL` + `STARTED`. Sales sedang berada di sana.
 * - `TUTUP` — `serviceType = CLOSED`. **Kunjungan yang SAH, bukan "belum dikunjungi".**
 *   Sales sudah pergi ke sana; yang tidak terjadi adalah pelayanannya. Menyamakannya
 *   dengan "belum" menghapus satu-satunya keterangan mengapa outlet itu terlewat, dan
 *   menyuruh sales kembali ke pintu yang baru saja ia dapati terkunci.
 * - `BELUM` — outlet itu tak punya satu pun activity di trip ini.
 */
export type VisitStatus = "DIKUNJUNGI" | "BERLANGSUNG" | "TUTUP" | "BELUM";

/**
 * Urutan "kemajuan". Satu outlet BOLEH punya beberapa activity dalam satu trip — tutup
 * saat pergi, buka saat pulang — dan yang ditampilkan adalah yang PALING MAJU, bukan yang
 * terakhir dan bukan jumlahnya. Menjumlahkan akan mencacah outlet yang sama dua kali;
 * mengambil yang terakhir membuat urutan kedatangan data menentukan isi layar.
 */
const KEMAJUAN: Record<VisitStatus, number> = {
  BELUM: 0,
  TUTUP: 1,
  BERLANGSUNG: 2,
  DIKUNJUNGI: 3,
};

/**
 * Satu activity → penanda yang diwakilinya, atau `null` bila ia tidak mengatakan apa pun
 * tentang penanda outlet.
 *
 * Yang menghasilkan `null`: kunjungan `WALK_IN` (tak punya outlet sama sekali) dan
 * kunjungan `NORMAL` yang DIBATALKAN. Yang kedua sengaja: pembatalan mencabut kunjungan
 * beserta dokumennya (§7.4), jadi outletnya kembali menjadi pekerjaan yang belum selesai
 * — dan `outletsVisited` di Beranda pun berhenti menghitungnya.
 */
function penandaDari(activity: Activity): VisitStatus | null {
  if (!activity.outletId) return null;
  /*
   * Pembatalan diperiksa LEBIH DULU, dan berlaku untuk `CLOSED` maupun `NORMAL`.
   *
   * `CANCELED` berarti "catatan ini keliru" (UC-S-08) — bukan "kunjungannya gagal".
   * Catatan yang keliru tidak boleh meninggalkan penanda apa pun, termasuk penanda
   * "Tutup": outlet yang toko-tutupnya ternyata salah catat justru harus kembali
   * terlihat sebagai pekerjaan yang belum selesai. Tanpa urutan ini, `CLOSED` yang
   * dibatalkan tetap tampil tutup dan sales melewatinya untuk alasan yang sudah dicabut.
   */
  if (activity.status === "CANCELED") return null;
  if (activity.serviceType === "CLOSED") return "TUTUP";
  if (activity.status === "COMPLETED") return "DIKUNJUNGI";
  if (activity.status === "STARTED") return "BERLANGSUNG";
  return null;
}

/**
 * Peta `outletId` → penanda, dihitung dari kunjungan SATU trip.
 *
 * `tripId` diminta eksplisit alih-alih mempercayai isi cache: cache boleh memuat trip
 * sebelumnya (potretnya per trip), dan menandai outlet memakai kunjungan trip lama
 * berarti mengaku sudah mendatangi tempat yang belum didatangi hari ini.
 *
 * Outlet yang tak muncul di peta berarti `BELUM` — itu keadaan bawaan, dan menuliskannya
 * satu per satu menuntut daftar outlet yang fungsi ini tidak perlu tahu.
 */
export function petaKunjungan(activities: Activity[], tripId: UUID): Map<UUID, VisitStatus> {
  const peta = new Map<UUID, VisitStatus>();
  for (const activity of activities) {
    if (activity.tripId !== tripId) continue;
    const penanda = penandaDari(activity);
    if (!penanda || !activity.outletId) continue;
    const sebelumnya = peta.get(activity.outletId) ?? "BELUM";
    if (KEMAJUAN[penanda] > KEMAJUAN[sebelumnya]) peta.set(activity.outletId, penanda);
  }
  return peta;
}

/**
 * Berapa outlet BERBEDA yang sudah dilayani — hitungan yang sama dengan `outletsVisited`
 * di Beranda: hanya `DIKUNJUNGI`. `TUTUP` tidak ikut, sebab pelayanannya memang tidak
 * terjadi; ia dihitung terpisah supaya layar bisa menyebut keduanya tanpa mencampurnya.
 */
export function cacahKunjungan(peta: Map<UUID, VisitStatus>): {
  dikunjungi: number;
  tutup: number;
  berlangsung: number;
} {
  let dikunjungi = 0;
  let tutup = 0;
  let berlangsung = 0;
  for (const penanda of peta.values()) {
    if (penanda === "DIKUNJUNGI") dikunjungi += 1;
    else if (penanda === "TUTUP") tutup += 1;
    else if (penanda === "BERLANGSUNG") berlangsung += 1;
  }
  return { dikunjungi, tutup, berlangsung };
}
