import { Directory, File, Paths } from "expo-file-system";

/**
 * Titik isolasi berkas lokal (§17, D10). SATU-SATUNYA tempat yang mengimpor
 * `expo-file-system` — pola yang sama dengan `services/camera` untuk kamera dan
 * `db/client` untuk SQLite, supaya penggantian implementasinya kelak tidak menyebar.
 *
 * <b>Kenapa foto disalin, bukan dipakai dari tempat kamera menaruhnya.</b> Hasil
 * `capturePhoto` mendarat di direktori CACHE, yang boleh dibuang sistem operasi kapan saja
 * saat penyimpanan menipis. Itu persis keadaan yang dihadapi foto lapangan: ia menunggu
 * berjam-jam sampai ada sinyal, dan yang hilang bukan sekadar berkas melainkan BUKTI yang
 * sudah dijanjikan dokumennya.
 */

const PHOTOS_DIR = "photos";
/** Salinan foto yang sudah punya URL di server — lihat blok "Cache foto" di bawah. */
const CACHE_DIR = "photos/cache";

function photosDirectory(): Directory {
  const dir = new Directory(Paths.document, PHOTOS_DIR);
  // `idempotent` supaya pemanggilan kedua tidak melempar — fungsi ini dipanggil setiap
  // kali sales memotret, bukan sekali saat aplikasi mulai.
  dir.create({ idempotent: true, intermediates: true });
  return dir;
}

function cacheDirectory(): Directory {
  const dir = new Directory(Paths.document, CACHE_DIR);
  dir.create({ idempotent: true, intermediates: true });
  return dir;
}

/**
 * Salin foto ke penyimpanan yang aman dari pembersihan sistem; kembalikan URI barunya.
 *
 * Nama berkasnya diganti id: nama dari kamera bisa bertabrakan antar-sesi, dan berkas yang
 * saling menimpa berarti dua dokumen menunjuk gambar yang sama.
 */
export function savePhotoLocally(sourceUri: string, id: string): string {
  const source = new File(sourceUri);
  const target = new File(photosDirectory(), `${id}.jpg`);
  source.copy(target);
  return target.uri;
}

/** Isi berkas untuk diunggah. */
export async function readFileBytes(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}

/** Ukuran berkas dalam byte; `0` bila berkasnya sudah tidak ada atau tak terbaca. */
export function fileSize(uri: string): number {
  return new File(uri).size;
}

/**
 * Buang berkas yang tidak dibutuhkan lagi — dokumennya sudah terkirim, atau entrinya
 * dibatalkan sales.
 *
 * <b>Tidak pernah melempar.</b> Berkas yang sudah hilang (dibersihkan sistem, dihapus
 * pengguna) adalah keadaan yang lumrah, dan kegagalan menghapusnya tidak boleh menjatuhkan
 * pengurasan antrean yang justru baru saja berhasil.
 */
export function deleteLocalPhotos(uris: readonly string[]): void {
  for (const uri of uris) {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      /* diabaikan dengan sengaja — lihat catatan di atas */
    }
  }
}

/* ─────────────────────────────────────────────────────── Cache foto (K15) ── */

/**
 * <b>Kenapa cache ini ada.</b> Bukti lapangan tersimpan di server sebagai URL, dan tanpa
 * jaringan `<Image>` yang menunjuk URL itu gagal DIAM-DIAM — kotak kosong tanpa satu pun
 * keterangan. Justru sales yang sedang offline-lah yang paling sering membukanya: menjawab
 * sanggahan pemilik toko atas barang yang dititipkan minggu lalu.
 *
 * <b>Nama berkasnya DITURUNKAN dari URL, bukan disimpan di tabel.</b> Key objek berbentuk
 * {@code {jenis}/{tripId}/{tanggal}/{uuid}.{ext}} (§17.2, ditegakkan server), jadi nama
 * berkasnya sendiri sudah unik se-sistem. Peta URL→berkas di database akan menjadi sumber
 * kebenaran KEDUA yang bisa menyimpang dari isi direktori — dan yang menyimpang diam-diam
 * adalah keberadaan bukti.
 *
 * <b>Setiap fungsi di bawah menelan kegagalannya.</b> Cache adalah kenyamanan: yang gagal
 * disalin, diunduh, atau disapu cukup membuat layar jatuh kembali ke URL jarak-jauh —
 * perilaku yang sudah berlaku sebelum cache ini ada. Menjatuhkan sinkron atau render demi
 * kenyamanan adalah pertukaran yang salah.
 */

/** Nama berkas di dalam key objek, mis. {@code 9f1c….jpg}; `null` bila bentuknya tak dikenal. */
function cacheFileName(remoteUrl: string): string | null {
  const withoutQuery = remoteUrl.split("?")[0] ?? "";
  const name = withoutQuery.split("/").pop() ?? "";
  // Hanya menerima bentuk yang MEMANG diterbitkan server (§17.2). Nama sembarang dari URL
  // asing tidak boleh menentukan berkas mana yang ditulis di penyimpanan perangkat.
  return /^[0-9a-fA-F-]{36}\.(jpg|jpeg|png)$/.test(name) ? name : null;
}

/**
 * URI salinan lokal sebuah foto server; `null` bila belum pernah tersalin.
 *
 * Dipanggil saat RENDER, jadi ia sengaja sinkron dan murah: satu pemeriksaan keberadaan
 * berkas, tanpa query database.
 */
export function cachedPhotoUri(remoteUrl: string): string | null {
  const name = cacheFileName(remoteUrl);
  if (!name) return null;
  try {
    const file = new File(cacheDirectory(), name);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

/**
 * Pindahkan foto yang BARU SAJA terunggah menjadi salinan cache-nya.
 *
 * Menggantikan pembuangan berkas yang dulu terjadi di sini (K15): berkasnya sudah ada di
 * perangkat dan sudah dibayar kuotanya, jadi membuangnya lalu mengunduhnya kembali nanti
 * adalah dua perjalanan jaringan untuk gambar yang sama. Yang tak bisa disalin tetap
 * DIBUANG — cache yang gagal terisi tidak boleh menyisakan berkas yatim di `photos/`.
 */
export function retainAsCache(entries: readonly { localUri: string; remoteUrl: string }[]): void {
  for (const { localUri, remoteUrl } of entries) {
    const name = cacheFileName(remoteUrl);
    try {
      const source = new File(localUri);
      if (!name || !source.exists) {
        deleteLocalPhotos([localUri]);
        continue;
      }
      const target = new File(cacheDirectory(), name);
      if (target.exists) target.delete();
      source.move(target);
    } catch {
      deleteLocalPhotos([localUri]);
    }
  }
}

/**
 * Unduh satu foto server ke cache; `false` bila gagal atau bentuk URL-nya tak dikenal.
 *
 * Dipanggil di LATAR sesudah sinkron (K15) — sinkron tidak menunggunya, dan satu unduhan
 * yang gagal tidak menjatuhkan sinkron yang datanya sudah benar.
 */
export async function downloadPhotoToCache(remoteUrl: string): Promise<boolean> {
  const name = cacheFileName(remoteUrl);
  if (!name) return false;
  try {
    const target = new File(cacheDirectory(), name);
    if (target.exists) return true;
    await File.downloadFileAsync(remoteUrl, target);
    return true;
  } catch {
    return false;
  }
}

/**
 * Buang salinan yang tak lagi ditunjuk dokumen mana pun (K16).
 *
 * <b>Sapu berdasarkan KETERJANGKAUAN, bukan umur maupun ukuran.</b> Muatan `/sync/pull`
 * adalah potret PENUH dokumen trip berjalan, jadi foto trip yang sudah ditutup berhenti
 * disebut siapa pun dan hilang sendiri — aturan yang sama dengan kontrak `replace…` pada
 * cache dokumennya. Tak ada angka ambang yang harus ditentukan lalu dipertanyakan kelak.
 *
 * @param referenced URL yang MASIH disebut cache dokumen. Daftar kosong berarti benar-benar
 *                   tak ada dokumen berfoto — dan cache-nya memang layak dikosongkan.
 */
export function sweepPhotoCache(referenced: Iterable<string>): number {
  const keep = new Set<string>();
  for (const url of referenced) {
    const name = cacheFileName(url);
    if (name) keep.add(name);
  }
  try {
    let removed = 0;
    for (const entry of cacheDirectory().list()) {
      if (!(entry instanceof File)) continue;
      if (keep.has(entry.name)) continue;
      entry.delete();
      removed += 1;
    }
    return removed;
  } catch {
    return 0;
  }
}
