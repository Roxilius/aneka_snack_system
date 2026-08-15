/**
 * Label Indonesia untuk enum pergerakan stok — MURNI, tanpa `"use client"` maupun
 * `server-only`.
 *
 * Ditaruh di `shared/` karena DUA fitur memakainya: `owner/products` (riwayat mutasi di
 * halaman detail produk) dan `warehouse/dashboard` (kartu Mutasi Terakhir §14.2). Alasan
 * yang sama sudah menaruh `trip-params` di sini, dan `features/*` memang dilarang saling
 * impor — jadi `shared/` adalah satu-satunya jalan yang tidak menduplikasi daftarnya.
 *
 * Kalau disalin, dua layar akan menyebut dokumen yang sama dengan nama berbeda begitu
 * salah satu salinan diperbarui sendirian.
 */
import type { MovementRefType, MovementType } from "@anekasnack/types";

/** Dokumen PENYEBAB sebuah mutasi. Dipakai saat `docNo` tidak ada (mutasi manual). */
export const REF_TYPE_LABEL: Record<MovementRefType, string> = {
  PRODUCTION: "Batch produksi",
  VAN_LOADING: "Muat van",
  CARGO_SHIPMENT: "Kiriman cargo",
  CARGO_PICKUP: "Ambil cargo",
  CARGO_TITIP: "Titip barang",
  QUOTATION: "Penjualan",
  RETURN: "Retur outlet",
  OPNAME_ADJUSTMENT: "Opname",
  FOC: "Barang gratis (FOC)",
  SWAP: "Tukar barang",
  MANUAL: "Penyesuaian manual",
};

/** Jenis mutasi itu sendiri. */
export const MOVEMENT_TYPE_LABEL: Record<MovementType, string> = {
  IN: "Masuk",
  OUT: "Keluar",
  ADJUSTMENT: "Penyesuaian",
  TRANSFER: "Pindah lokasi",
};

/** Arah tampilan: tanda + / − pada qty, atau tanpa tanda sama sekali. */
export type MovementDirection = "in" | "out" | "move" | "unknown";

/**
 * Arah mutasi dari `movementType` SAJA.
 *
 * Dipakai oleh pembaca yang tidak punya pasangan lokasi — `GET /dashboard/warehouse`
 * (§14.2) mengirim bentuk ramping tanpa `fromLocationId`/`toLocationId`. Yang punya
 * kedua lokasi itu (mis. `GET /stock/movements`) sebaiknya membacanya dari sana:
 * lebih tepat, dan `ADJUSTMENT` jadi bisa dibedakan.
 *
 * **`ADJUSTMENT` sengaja `"unknown"`, bukan ditebak.** Backend menyimpan qty selalu
 * POSITIF, jadi tanpa lokasi tidak ada satu pun keterangan yang membedakan opname
 * selisih-lebih dari selisih-kurang. Memasang "+" di situ berarti melaporkan barang
 * bertambah pada baris yang justru mencatat barang hilang — dan angka yang salah tanda
 * lebih buruk daripada angka tanpa tanda.
 */
export function movementDirection(type: MovementType): MovementDirection {
  if (type === "IN") return "in";
  if (type === "OUT") return "out";
  if (type === "TRANSFER") return "move";
  return "unknown";
}
