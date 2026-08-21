import { db } from "../client";
import { activities } from "../schema/activities";
import { products } from "../schema/catalog";
import { dashboardCache } from "../schema/dashboard";
import { cargoShipments, stockTitips, topupRequests, tripExpenses } from "../schema/field-docs";
import { invoices } from "../schema/invoices";
import { outlets } from "../schema/outlets";
import { priceCodeItems } from "../schema/price-codes";
import { receivables } from "../schema/receivables";
import { stockBalances } from "../schema/stock-balances";
import { syncMeta } from "../schema/sync-meta";
import { trips } from "../schema/trips";

/**
 * Pembersih cache lokal — jalur "Hapus data lokal & tarik ulang" (Profil → Setelan).
 *
 * **`outbox` sengaja TIDAK ikut dikosongkan.** Ia bukan salinan data server melainkan
 * satu-satunya tempat mutasi yang dicatat sales di lapangan berada sebelum terkirim;
 * menghapusnya berarti membuang transaksi yang tidak bisa dipulihkan dari mana pun.
 * Pemanggilnya WAJIB menolak lebih dulu selama `outboxDao.countPending() > 0` — pagar di
 * sini adalah lapis kedua, bukan satu-satunya.
 *
 * `sync_meta` IKUT dihapus, dan itu bukan kelalaian: di sanalah `syncedAt` disimpan, dan
 * tanpa mengosongkannya tarikan berikutnya hanya meminta perubahan SEJAK penanda lama —
 * cache akan tetap kosong dan layar tampak rusak. Menghapusnya membuat tarikan berikutnya
 * mengambil semuanya dari nol, yang memang itulah yang diminta pengguna.
 *
 * Tabel didaftar SATU PER SATU alih-alih menyapu `sqlite_master`: penyapuan otomatis akan
 * ikut menghapus `outbox` dan tabel bantu drizzle diam-diam begitu ada tabel baru, dan
 * kesalahan seperti itu tidak terlihat sampai ada yang kehilangan datanya.
 */
const TABEL_CACHE = [
  products,
  priceCodeItems,
  outlets,
  trips,
  activities,
  tripExpenses,
  topupRequests,
  cargoShipments,
  stockTitips,
  invoices,
  receivables,
  stockBalances,
  dashboardCache,
  syncMeta,
] as const;

export const cacheDao = {
  clearAll(): void {
    for (const tabel of TABEL_CACHE) db.delete(tabel).run();
  },
};
