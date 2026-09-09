import { env } from "@/src/config/env";
import { pushOutboxDeps } from "@/src/core/container";
import { pushOutbox as pushOutboxUseCase } from "@/src/core/usecases/push-outbox";
import type { PushOutboxResult } from "@/src/core/types";
import { documentIdOf } from "@anekasnack/contracts";
import { outboxDao, outletsDao, visitDraftsDao } from "@/src/db/dao";
import { refreshPhotoCache } from "./photo-cache";
import { pullFromServer } from "./pull";

/**
 * Mesin sync (orkestrasi lintas-domain) — di lapisan app `src/sync/`, bukan di feature
 * (hindari import feature→feature). Aneka: PULL agregat (§15.1), PUSH per-endpoint +
 * X-Idempotency-Key dalam urutan dependency (§15.3).
 *
 * Logic push-nya sendiri ada di `core/usecases/push-outbox.ts` supaya bisa diuji tanpa
 * SQLite/HTTP; file ini tinggal menyediakan yang memang milik runtime: guard re-entrancy
 * dan perakitan dependency lewat `core/container.ts`.
 */

let pushing = false;
let pulling = false;

/**
 * Apakah satu siklus push sedang berjalan.
 *
 * Flag-nya sudah ada sejak awal sebagai guard re-entrancy; yang baru hanyalah membuatnya
 * TERLIHAT dari luar. Tab Sinkron membutuhkannya untuk mematikan tombol Batalkan & Coba
 * lagi selama pengiriman: menghapus entri di detik ia sedang dikirim membuang catatan yang
 * mungkin sudah diterima server, dan perangkat tidak akan pernah tahu yang mana.
 *
 * Sengaja sebuah FUNGSI, bukan store yang dilanggan: ia guard runtime milik mesin sync,
 * bukan state UI, dan menaikkannya jadi store berarti setiap pemicu sync (netinfo, tombol,
 * bootstrap) ikut memikul tanggung jawab memeliharanya. Yang membutuhkannya cuma satu
 * layar, dan layar itu yang menjajakinya.
 */
export function isPushing(): boolean {
  return pushing;
}

/**
 * Guard re-entrancy: netinfo dan tombol manual bisa memicu sync bersamaan.
 * Mengembalikan null bila siklus lain sedang berjalan.
 */
export async function pushOutbox(): Promise<PushOutboxResult | null> {
  if (pushing) return null;
  pushing = true;
  try {
    return await pushOutboxUseCase(pushOutboxDeps);
  } finally {
    pushing = false;
  }
}

/**
 * Guard yang sama berlaku untuk pull: dua siklus paralel membaca `since` yang sama lalu
 * menulis cache yang sama dua kali — pemborosan kuota di jaringan lapangan, dan urutan
 * penulisan `syncedAt` jadi tak tentu (invarian di `core/usecases/pull-delta.ts`).
 */
export async function pullDelta(): Promise<void> {
  // MOCK-ONLY: cache di-seed bootstrap, jadi pull inert. Hapus baris ini saat BE rilis.
  if (env.useMock) return;
  if (pulling) return;
  pulling = true;
  try {
    await pullFromServer();
  } finally {
    pulling = false;
  }
}

/** Umur maksimal draf isian sebelum disapu. Lihat `sapuDrafLama`. */
const UMUR_DRAF_HARI = 7;

/**
 * Buang draf isian yang sudah tak mungkin dilanjutkan siapa pun.
 *
 * Draf adalah ketikan yang BELUM jadi dokumen — ia tak pernah lewat outbox, jadi tak ada
 * satu pun jalur yang menjemputnya bila kunjungannya berakhir di luar perangkat ini
 * (dibatalkan dari kantor lewat §7.4). Tanpa penyapu, ia menetap selamanya.
 *
 * Tujuh hari sengaja LONGGAR: draf hanya bernilai selama kunjungannya masih dikerjakan, dan
 * ambang yang ketat akan membuang hitungan rak milik trip panjang yang belum sempat
 * dikirim — ketikan yang tak bisa dipulihkan dari mana pun. Yang berumur seminggu sudah
 * pasti bukan pekerjaan hari ini.
 *
 * <b>Kegagalannya ditelan.</b> Ia pembersihan, bukan pekerjaan yang diminta pengguna;
 * menjatuhkan seluruh siklus sinkron gara-gara sapu-sapu adalah pertukaran yang salah.
 */
function sapuDrafLama(): void {
  try {
    const batas = new Date(Date.now() - UMUR_DRAF_HARI * 24 * 60 * 60 * 1000);
    visitDraftsDao.sweepOlderThan(batas.toISOString());
  } catch (err) {
    console.warn("[sync] sapu draf gagal:", err);
  }
  sapuOutletTerlantar();
}

/**
 * Buang baris outlet LOKAL yang tak lagi punya entri antrean maupun jawaban server.
 *
 * Outlet yang didaftarkan sales (UC-S-05) hidup sebagai baris `synced = false` sampai
 * `/sync/pull` mengembalikannya — dan itu terjadi karena server menyisipkannya ke rute trip
 * berjalan. Outlet yang didaftarkan DI LUAR trip tidak menempel rute mana pun, jadi ia tak
 * pernah kembali dari pull sementara pagar `synced = false` di `outletsDao.replaceAll`
 * membuatnya kebal sapuan potret. Tanpa penyapu ini ia menetap selamanya sebagai outlet
 * yang selalu bertanda "belum tersinkron" padahal kantor sudah lama mengenalnya.
 *
 * <b>Syaratnya DUA, dan keduanya wajib.</b> Entri antreannya sudah tidak ada — outlet yang
 * masih menunggu kirim jelas belum boleh dibuang — DAN barisnya sudah berumur, sebab entri
 * yang baru saja terkirim sukses juga tak punya entri lagi, dan menyapunya seketika berarti
 * membuang outlet tepat di antara pengiriman dan sinkron berikutnya.
 *
 * Ambangnya sama dengan draf: yang berumur seminggu sudah pasti bukan pekerjaan hari ini.
 */
function sapuOutletTerlantar(): void {
  try {
    const batas = new Date(Date.now() - UMUR_DRAF_HARI * 24 * 60 * 60 * 1000);
    const mengantre = new Set(
      outboxDao.listAll().flatMap((entry) => {
        if (entry.entity !== "OUTLET") return [];
        const id = documentIdOf(entry.payload);
        return id ? [id] : [];
      }),
    );
    outletsDao.sweepLocalOlderThan(batas.toISOString(), mengantre);
  } catch (err) {
    console.warn("[sync] sapu outlet lokal gagal:", err);
  }
}

export async function runSync(): Promise<void> {
  await pushOutbox();
  await pullDelta();
  /*
   * Disapu SESUDAH push, bukan sebelum: entri yang baru saja terkirim membuang drafnya
   * sendiri lewat `clearStep`, jadi menyapu lebih dulu hanya menambah pekerjaan atas baris
   * yang sebentar lagi hilang sendiri.
   */
  sapuDrafLama();
  /*
   * Salinan foto disegarkan di LATAR — `runSync` TIDAK menunggunya (K15, keputusan pemilik
   * proyek). Sinkron dinyatakan selesai begitu DATANYA masuk; gambar menyusul di belakang.
   *
   * Ditunggu, satu unduhan yang gagal di sinyal lapangan akan menahan tombol sinkron tetap
   * berputar demi gambar yang belum tentu dibuka sales hari itu — padahal datanya sendiri
   * sudah benar sejak beberapa detik sebelumnya. `refreshPhotoCache` memang tak pernah
   * melempar, jadi `void` di sini tidak menyembunyikan kegagalan yang perlu ditangani.
   */
  void refreshPhotoCache();
}
