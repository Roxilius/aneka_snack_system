/**
 * Turunan tampilan kiriman cargo. MURNI — tanpa I/O, tanpa React.
 *
 * Satu hal yang TIDAK dilakukan di sini: menghitung selisih. `variance` adalah kolom
 * GENERATED di database (`qty - shipped_qty`) dan ikut di respons; menghitungnya ulang
 * dari `items` surat jalan melahirkan sumber kedua untuk satu angka, dan yang menyimpang
 * diam-diam suatu hari justru angka selisih. Yang dikerjakan modul ini hanya MERINGKAS
 * angka yang sudah datang dari backend.
 */
import type { CargoReceivedItem, CargoShipment, CargoStatus } from "@anekasnack/types";

/**
 * Hanya DUA status yang mungkin bergerak: `IN_TRANSIT` → `PICKED_UP`. **Tidak ada
 * `ARRIVED`** (dibuang 19 Jul 2026) — gudang tak punya cara mengetahui kapan barang tiba
 * di loket, jadi status itu akan selalu diisi tebakan.
 */
export const STATUS_LABEL: Record<CargoStatus, string> = {
  IN_TRANSIT: "Dalam perjalanan",
  PICKED_UP: "Sudah diambil",
  CANCELED: "Dibatalkan",
};

/**
 * Keadaan penerimaan sebuah kiriman — EMPAT keadaan, dan tiga di antaranya mudah
 * tertukar bila digabung:
 *
 * - `not-picked`  — belum diambil (atau dibatalkan). Tidak ada yang bisa dikatakan soal selisih.
 * - `unrecorded`  — sudah diambil, tetapi jumlah terimanya TIDAK tercatat. Kiriman yang
 *   diambil sebelum `trip.cargo_pickup_items` ada masuk ke sini, dan kartunya wajib
 *   MENGAKU tidak tahu. Menyamakannya dengan `matched` berarti melaporkan "terima sesuai
 *   surat jalan" pada kiriman yang tak pernah dihitung siapa pun.
 * - `matched`     — sudah diambil, seluruh baris `variance = 0`.
 * - `varied`      — sudah diambil, ada baris `variance != 0`. Inilah yang diberi penanda.
 */
export type CargoReceiptState = "not-picked" | "unrecorded" | "matched" | "varied";

export interface CargoReceiptSummary {
  state: CargoReceiptState;
  /** Jumlah baris (produk × kondisi) yang tercatat pada pengambilan. */
  totalRows: number;
  /** Baris yang `variance != 0`. */
  variedRows: number;
  /**
   * Pcs LEBIH dan pcs KURANG, sengaja DIPISAH dan tidak pernah dijumlahkan jadi satu
   * angka bersih: +10 pada satu produk dan −10 pada produk lain akan menjadi 0, dan
   * kartu yang berbunyi "0" pada kiriman yang punya DUA kesalahan hitung adalah kartu
   * yang menyembunyikan persis apa yang dicari gudang. Pola yang sama sudah dipakai
   * kartu opname.
   */
  surplus: number;
  shortage: number;
}

const isPicked = (shipment: CargoShipment): boolean => shipment.status === "PICKED_UP";

/**
 * Ringkasan penerimaan satu kiriman.
 *
 * `variance` bertipe opsional di `@anekasnack/types` karena baris yang lahir OFFLINE di
 * perangkat sales belum punya lawannya. Di web hal itu tak pernah terjadi — skema zod
 * boundary mensyaratkannya — tetapi baris tanpa `variance` tetap TIDAK dianggap nol:
 * menganggapnya nol berarti melaporkan "cocok" untuk baris yang tidak diketahui.
 */
export function summarizeReceipt(shipment: CargoShipment): CargoReceiptSummary {
  const items = shipment.receivedItems ?? [];
  if (!isPicked(shipment) || items.length === 0) {
    return {
      state: isPicked(shipment) ? "unrecorded" : "not-picked",
      totalRows: items.length,
      variedRows: 0,
      surplus: 0,
      shortage: 0,
    };
  }

  const known = items.filter((item): item is CargoReceivedItem & { variance: number } =>
    typeof item.variance === "number",
  );
  const varied = known.filter((item) => item.variance !== 0);

  const surplus = varied.reduce((sum, item) => sum + Math.max(0, item.variance), 0);
  const shortage = varied.reduce((sum, item) => sum + Math.max(0, -item.variance), 0);

  const state: CargoReceiptState =
    varied.length > 0 ? "varied" : known.length === items.length ? "matched" : "unrecorded";

  return { state, totalRows: items.length, variedRows: varied.length, surplus, shortage };
}

/**
 * Seluruh `productId` yang muncul di sebuah kiriman — surat jalan MAUPUN jumlah terima.
 *
 * Keduanya wajib ikut: `receivedItems` bisa memuat produk yang tak pernah dikirim
 * (`shippedQty = 0`), dan mengambil id dari `items` saja membuat baris justru paling
 * mencurigakan itu tampil tanpa nama.
 */
export function productIdsOf(shipment: CargoShipment): string[] {
  return [
    ...new Set([
      ...shipment.items.map((item) => item.productId),
      ...(shipment.receivedItems ?? []).map((item) => item.productId),
    ]),
  ];
}

/**
 * Urutan baris jumlah terima: yang BERSELISIH lebih dulu, lalu per kondisi.
 *
 * Baris yang cocok tetap ditampilkan — gudang perlu melihat bahwa sisanya memang dihitung,
 * bukan menebak apakah baris yang hilang berarti cocok atau berarti tak diperiksa.
 */
export function sortReceivedForDisplay(items: readonly CargoReceivedItem[]): CargoReceivedItem[] {
  return [...items].sort((a, b) => {
    const variedDiff =
      Number((b.variance ?? 0) !== 0) - Number((a.variance ?? 0) !== 0);
    if (variedDiff !== 0) return variedDiff;
    return a.condition.localeCompare(b.condition);
  });
}
