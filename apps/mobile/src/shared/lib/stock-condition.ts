import type { StockCondition } from "@anekasnack/types";

/**
 * Arti tiga kondisi stok, dan satu-satunya tempat aturan "layak jual" ditulis di aplikasi
 * mobile.
 *
 * **`OBBF` LAYAK JUAL.** Ia barang yang sudah lewat best-before tetapi BELUM kedaluwarsa —
 * layak konsumsi, hanya perlu diprioritaskan atau didiskon (PRD §206). Aturan yang sama
 * sudah ditegakkan di web lewat `isSellable`, dan alasannya ditulis di sana: memasukkan
 * `OBBF` ke barang rusak membuat owner memproduksi ulang barang yang sebenarnya masih ada.
 * Di aplikasi lapangan akibatnya lebih tajam lagi — sales membaca muatan vannya lebih
 * sedikit daripada isi sebenarnya, lalu menolak pesanan yang sebetulnya bisa ia layani.
 *
 * Yang TIDAK boleh dijual hanya `SPOILED`.
 */

export const LABEL_KONDISI: Record<StockCondition, string> = {
  GOOD: "Bagus",
  OBBF: "Lewat best-before",
  SPOILED: "Rusak",
};

/** Keterangan singkat untuk pemilih kondisi — menyebut AKIBATNYA, bukan mengulang namanya. */
export const KETERANGAN_KONDISI: Record<StockCondition, string> = {
  GOOD: "Layak jual",
  OBBF: "Masih layak jual, prioritaskan",
  SPOILED: "Tidak boleh dijual",
};

const LAYAK_JUAL: readonly StockCondition[] = ["GOOD", "OBBF"];

export function layakJual(kondisi: StockCondition): boolean {
  return LAYAK_JUAL.includes(kondisi);
}

/** Urutan tampil: yang layak jual dulu, rusak selalu di bawah. */
export const URUTAN_KONDISI: readonly StockCondition[] = ["GOOD", "OBBF", "SPOILED"];
