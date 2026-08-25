import { cachedPhotoUri } from "@/src/services/files";

/**
 * Alamat yang dipakai `<Image>` untuk sebuah foto bukti — SATU sumber untuk seluruh layar.
 *
 * <b>Kenapa ini ada.</b> Bukti lapangan tersimpan di server sebagai URL, dan tanpa jaringan
 * `<Image>` yang menunjuknya gagal DIAM-DIAM: kotak kosong tanpa satu pun keterangan. Justru
 * sales yang sedang offline-lah yang paling sering membukanya — menjawab sanggahan pemilik
 * toko atas barang yang dititipkan minggu lalu. Sejak 24 Agu 2026 (K15) setiap foto yang
 * pernah melewati perangkat ini punya salinan lokalnya, dan fungsi ini yang memilihnya.
 *
 * <b>Di `shared/lib`, bukan di salah satu fitur.</b> Yang menampilkan foto ada di empat
 * tempat — check-in, checkout, stock in slip, balance stock — dan `features/*` dilarang
 * saling impor. Aturan yang disalin ke empat tempat akan menyimpang persis ketika salah
 * satunya lupa memakainya, dan gejalanya hanya muncul saat offline.
 *
 * <b>Tiga keadaan, dan hanya yang ketiga yang gagal:</b>
 * <ol>
 *   <li>URI LOKAL (draf/antrean, berawalan {@code file://}) — dipakai apa adanya, tanpa
 *       menyentuh berkas cache sama sekali. Ia memang belum punya alamat server.</li>
 *   <li>URL server yang SUDAH tersalin — salinan lokalnya yang dipakai. Jalan offline.</li>
 *   <li>URL server yang BELUM tersalin — URL-nya sendiri yang dipakai: tampil saat online,
 *       gagal saat offline. Menyempit sendiri, sebab unduhan latar sesudah sinkron akan
 *       mengisinya untuk lain kali.</li>
 * </ol>
 */
export function photoSource(uri: string): string {
  if (uri.startsWith("file://")) return uri;
  return cachedPhotoUri(uri) ?? uri;
}

/**
 * Apakah foto ini PASTI bisa dibuka tanpa jaringan.
 *
 * Dipakai layar untuk mengatakan sebabnya saat gambar tak bisa tampil — kotak kosong yang
 * diam terbaca sebagai bukti yang HILANG, padahal ia cuma belum tersalin. Keduanya berbeda
 * jauh bagi sales yang sedang berdebat dengan pemilik toko.
 */
export function isPhotoOfflineReady(uri: string): boolean {
  return uri.startsWith("file://") || cachedPhotoUri(uri) !== null;
}
