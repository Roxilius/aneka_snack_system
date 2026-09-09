/**
 * Skema boundary penyimpanan berkas (API_CONTRACT §17) — melunasi TECH_DEBT T-13/T-17.
 *
 * Backend TIDAK pernah menerima berkas. Klien meminta izin unggah berumur pendek, meng-PUT
 * isinya langsung ke penyimpanan, lalu mengirim URL hasilnya di body dokumen — dan server
 * menolak URL yang bukan terbitannya sendiri (`FILE_URL_INVALID`). Karena itu tidak ada
 * satu pun jalur multipart di seluruh sistem, termasuk yang sempat direncanakan §7.2,
 * §10.A.1, §11.5, dan §12.1.
 */
import { z } from "zod";
import { uuidSchema } from "./common";

/**
 * Jenis berkas — menentukan awalan key objek, dan karenanya bagian dari KONTRAK: server
 * menolak URL yang key-nya tidak berawalan salah satu nilai ini, jadi menambah jenis baru
 * mengubah apa yang diterima endpoint dokumen.
 */
export const fileKindSchema = z.enum([
  "ACTIVITY",
  "FOC",
  "RECEIPT",
  "SWAP",
  "EXPENSE",
  /*
   * Slip & balance berdiri sebagai jenis SENDIRI (24 Agu 2026), tidak menumpang `ACTIVITY`
   * walau ketiganya lahir di kunjungan yang sama.
   *
   * Sebabnya ada di cara server menolak bukti asing: yang diperiksa adalah kecocokan AWALAN
   * key, jadi jenis yang dipakai bersama membuat satu URL foto sah untuk check-in, slip,
   * maupun balance sekaligus — dan pagar yang tersisa cuma `tripId`, yang sama untuk seluruh
   * kunjungan hari itu.
   */
  "QUOTATION",
  "BALANCE",
  /*
   * Logo UMKM (§18, UC-O-25, 3 Sep 2026) — satu-satunya jenis yang BUKAN bukti lapangan,
   * dan satu-satunya yang key-nya tanpa segmen trip.
   *
   * Ia lahir karena tanpanya `umkm_logo_url` tak punya sumber sama sekali: seluruh jalur
   * unggah berlingkup trip, sehingga owner hanya bisa menempelkan alamat dari server di
   * luar sistem — yang isinya bisa berubah kapan saja, tersimpan permanen, dan TERCETAK di
   * kepala struk.
   */
  "BRANDING",
]);
export type FileKind = z.infer<typeof fileKindSchema>;

export const filePresignRequestSchema = z.object({
  kind: fileKindSchema,
  /**
   * Ikut ke dalam key DAN dicocokkan server saat URL-nya dikirim balik bersama dokumen —
   * itulah yang membuat bukti milik trip lain tidak bisa ditempelkan ke dokumen ini.
   *
   * **Wajib KOSONG untuk `BRANDING`**, dan wajib ADA untuk yang lain. Server menolak
   * keduanya bila terbalik: satu jenis dengan dua bentuk key akan menerbitkan berkas yang
   * kemudian ditolak validasinya sendiri.
   */
  tripId: uuidSchema.optional(),
  /**
   * Satu entri per berkas; jumlahnya menentukan berapa izin yang terbit. Batas 10 adalah
   * pagar kewajaran, bukan batas teknis: satu dokumen bukti lapangan tak pernah membawa
   * foto sebanyak itu, dan tanpa batas satu permintaan bisa menerbitkan ribuan izin.
   */
  contentTypes: z.array(z.string().min(1)).min(1).max(10),
});
export type FilePresignRequest = z.infer<typeof filePresignRequestSchema>;

export const presignedUploadSchema = z.object({
  /** Untuk `PUT` isinya. Berumur menit — jangan pernah disimpan. */
  uploadUrl: z.string().min(1),
  /**
   * Yang MASUK ke kolom bukti dan dikirim balik di body dokumen. Permanen dengan sengaja:
   * URL yang kedaluwarsa akan mati di dalam cache SQLite perangkat, tepat pada keadaan
   * yang paling membutuhkannya.
   */
  publicUrl: z.string().min(1),
  key: z.string().min(1),
  expiresAt: z.string().min(1),
});

export const filePresignResponseSchema = z.object({
  uploads: z.array(presignedUploadSchema),
  /**
   * Batas ukuran per berkas, diumumkan server walau yang menegakkannya klien: batas yang
   * ditulis ulang di layar akan menyimpang dari batas server suatu hari, dan yang
   * menanggungnya adalah sales yang fotonya ditolak setelah unggahan panjang di sinyal
   * lapangan.
   */
  maxSizeBytes: z.number().int().positive(),
});
export type FilePresignResponse = z.infer<typeof filePresignResponseSchema>;
