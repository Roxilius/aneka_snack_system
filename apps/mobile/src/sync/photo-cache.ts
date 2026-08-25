import {
  activitiesDao,
  focDao,
  quotationsDao,
  receiptsDao,
  visitBalancesDao,
} from "@/src/db/dao";
import {
  cachedPhotoUri,
  downloadPhotoToCache,
  sweepPhotoCache,
} from "@/src/services/files";

/**
 * Salinan lokal foto bukti — pengunduh latar & penyapunya (K15/K16, 24 Agu 2026).
 *
 * <b>Kenapa ia di `src/sync/`, bukan di `core/` maupun di salah satu fitur.</b> Ia merangkai
 * LIMA cache dokumen sekaligus (kunjungan, slip, balance, kuitansi, barang gratis) — dan
 * `features/*` dilarang saling impor, sementara `core/` dilarang mengenal DAO. Lapisan sync
 * memang tempat perakitan lintas-domain, persis seperti `engine.ts` yang sudah menyapu draf
 * lama dari sini.
 *
 * <b>Ia berjalan di LATAR, sesudah pull selesai</b> (keputusan pemilik proyek). Sinkron
 * dinyatakan selesai begitu DATANYA masuk; foto menyusul di belakang. Dibalik urutannya,
 * satu unduhan yang gagal di sinyal lapangan akan menjatuhkan sinkron yang datanya sudah
 * benar — dan sales menunggu tombol berhenti berputar demi gambar yang belum tentu dibukanya
 * hari itu.
 *
 * <b>Tidak pernah melempar.</b> Cache adalah kenyamanan: yang gagal cukup membuat layar
 * jatuh kembali ke URL jarak-jauh, perilaku yang sudah berlaku sebelum cache ini ada.
 */

/** Unduhan berurutan, bukan serentak — alasannya sama dengan unggahan di `adapters/files.ts`. */
async function downloadSequentially(urls: string[]): Promise<number> {
  let succeeded = 0;
  for (const url of urls) {
    if (await downloadPhotoToCache(url)) succeeded += 1;
  }
  return succeeded;
}

/**
 * SELURUH URL foto yang masih disebut cache dokumen.
 *
 * Ia sekaligus dua jawaban: daftar yang harus DIUNDUH (yang belum tersalin) dan daftar yang
 * harus DIPERTAHANKAN saat menyapu. Dihitung sekali, dipakai dua kali — dua penelusuran
 * terpisah bisa berselisih bila dokumen berubah di antaranya, dan yang menyimpang di sana
 * adalah bukti yang tersapu padahal masih ditunjuk.
 *
 * <b>URI lokal disaring keluar.</b> Foto draf & antrean berawalan `file://`, tinggal di
 * direktori yang BERBEDA dari cache, dan tak pernah punya alamat server untuk diunduh.
 */
function referencedPhotoUrls(): string[] {
  const urls = new Set<string>();
  const collect = (uri: string | null | undefined) => {
    if (uri && !uri.startsWith("file://")) urls.add(uri);
  };

  try {
    for (const activity of activitiesDao.toDomain(activitiesDao.activitiesQuery().all())) {
      for (const photo of activity.photos ?? []) collect(photo.photoUrl);
    }
    for (const quotation of quotationsDao.toDomain(quotationsDao.allQuery().all())) {
      for (const url of quotation.photoUrls ?? []) collect(url);
    }
    for (const balance of visitBalancesDao.toDomain(visitBalancesDao.allQuery().all())) {
      for (const url of balance.photoUrls) collect(url);
    }
    for (const receipt of receiptsDao.toDomain(receiptsDao.allQuery().all())) {
      for (const url of receipt.evidenceUrls ?? []) collect(url);
    }
    for (const foc of focDao.toDomain(focDao.allQuery().all())) {
      for (const photo of foc.photos) collect(photo.photoUrl);
    }
  } catch (err) {
    /*
     * Penelusuran yang gagal di tengah menghasilkan daftar yang TIDAK LENGKAP, dan daftar
     * tak lengkap adalah bahan penyapuan yang berbahaya — ia akan membuang salinan yang
     * sebenarnya masih ditunjuk. Karena itu kegagalannya dilaporkan dengan larik KOSONG dan
     * pemanggil BERHENTI sama sekali, bukan menyapu dengan daftar seadanya.
     */
    console.warn("[sync] telusur foto gagal:", err);
    return [];
  }
  return [...urls];
}

/**
 * Unduh foto yang belum tersalin, lalu buang salinan yang tak lagi ditunjuk siapa pun.
 *
 * Urutannya disengaja: unduh DULU, sapu belakangan. Dibalik, foto yang baru saja diunduh
 * ikut tersapu bila daftar rujukannya sempat berubah di antara keduanya.
 */
export async function refreshPhotoCache(): Promise<void> {
  try {
    const referenced = referencedPhotoUrls();
    if (referenced.length === 0) {
      /*
       * Berhenti tanpa menyapu. Daftar kosong punya DUA arti — benar-benar tak ada dokumen
       * berfoto, atau penelusurannya barusan gagal — dan hanya yang pertama yang layak
       * mengosongkan cache. Menebak salah di sini berarti membuang bukti yang masih dipakai;
       * menunda penyapuan cuma berarti beberapa berkas bertahan satu siklus lebih lama.
       */
      return;
    }

    const missing = referenced.filter((url) => cachedPhotoUri(url) === null);
    if (missing.length > 0) {
      const downloaded = await downloadSequentially(missing);
      console.log("[sync] foto tersalin:", downloaded, "dari", missing.length);
    }

    const removed = sweepPhotoCache(referenced);
    if (removed > 0) console.log("[sync] salinan foto disapu:", removed);
  } catch (err) {
    console.warn("[sync] segarkan cache foto gagal:", err);
  }
}
