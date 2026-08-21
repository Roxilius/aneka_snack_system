/**
 * Label Indonesia untuk enum stok — MURNI, tanpa `"use client"` maupun `server-only`.
 *
 * Ditaruh di `shared/` karena banyak fitur memakainya: `owner/products` (riwayat mutasi &
 * sebaran stok di halaman detail produk), `warehouse/dashboard` (kartu Mutasi Terakhir
 * §14.2), `warehouse/cargo`, dan `warehouse/stock/*`. Alasan yang sama sudah menaruh
 * `trip-params` di sini, dan `features/*` memang dilarang saling impor — jadi `shared/`
 * adalah satu-satunya jalan yang tidak menduplikasi daftarnya.
 *
 * Peringatan ini bukan hipotetis: `CONDITION_LABEL` sempat disalin ke empat fitur dan
 * keempatnya menyimpang ("Baik" / "Bagus" / "OBBF" / "Lewat best before"), sampai satu
 * kondisi barang punya empat nama di satu aplikasi. Jangan menyalin daftarnya ke fitur,
 * dan jangan me-re-export-nya lewat barrel fitur — barrel yang meneruskan konstanta
 * shared adalah sumber kebenaran kedua yang menunggu dipisah.
 */
import type { MovementRefType, MovementType, StockCondition } from "@anekasnack/types";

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

/**
 * Kondisi barang — SATU wording untuk seluruh aplikasi, sama persis dengan aplikasi
 * mobile (`apps/mobile/src/shared/lib/stock-condition.ts`).
 *
 * Sales dan gudang membicarakan barang yang sama lewat telepon; dua nama untuk satu
 * kondisi adalah salah paham yang menunggu terjadi. `OBBF` sengaja TIDAK dipajang sebagai
 * singkatan telanjang — ia kode internal, bukan bahasa orang.
 *
 * Label ini pendek karena tempat tinggalnya kolom tabel dan badge. Yang perlu
 * MENJELASKAN akibatnya memakai `CONDITION_HINT`.
 */
export const CONDITION_LABEL: Record<StockCondition, string> = {
  GOOD: "Bagus",
  OBBF: "Lewat best-before",
  SPOILED: "Rusak",
};

/**
 * Keterangan singkat — menyebut AKIBAT kondisinya, bukan mengulang namanya.
 *
 * **`OBBF` LAYAK JUAL**: sudah lewat best-before tetapi BELUM kedaluwarsa (PRD §206).
 * Ia sering disalahpahami sebagai barang rusak, dan akibatnya owner memproduksi ulang
 * barang yang sebenarnya masih ada di gudang — jadi di tempat yang memang menjelaskan
 * (pemilih kondisi, kartu sebaran stok) keterangan ini ikut dipajang.
 *
 * Ini TEKS, bukan aturan: yang memutuskan sebuah kondisi layak jual tetap `isSellable`
 * (`features/owner/products/selectors.ts`) — jangan menyimpulkan layak-jual dari string
 * di sini.
 */
export const CONDITION_HINT: Record<StockCondition, string> = {
  GOOD: "Layak jual",
  OBBF: "Masih layak jual, prioritaskan",
  SPOILED: "Tidak boleh dijual",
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
