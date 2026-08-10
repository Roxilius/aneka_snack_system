/**
 * Turunan tampilan dari data mentah lima sumber halaman detail. MURNI — tanpa I/O,
 * tanpa React — supaya keputusannya bisa diuji, bukan diyakini lewat mata di browser.
 */
import { deltaRp } from "@anekasnack/calc";
import type { PriceCodeItem, Rupiah, StockBalance, StockCondition } from "@anekasnack/types";

/**
 * Kondisi yang masih boleh dijual (PRD §206): `OBBF` sudah lewat best-before tetapi
 * BELUM kedaluwarsa — layak konsumsi, hanya perlu diprioritaskan atau didiskon. Hanya
 * `SPOILED` yang tidak dihitung. Memasukkan `OBBF` ke barang rusak akan membuat owner
 * memproduksi ulang barang yang sebenarnya masih ada di gudang.
 */
const SELLABLE: readonly StockCondition[] = ["GOOD", "OBBF"];

export const isSellable = (condition: StockCondition): boolean => SELLABLE.includes(condition);

/*
 * Tidak ada `summarizeStock` di sini, dan itu disengaja: total layak jual datang dari
 * `GET /stock/balances/summary` (conventions.md §1 — "angka agregat SELALU dari BE").
 * Versi frontend-nya pernah ada sebagai penambal saat endpoint itu belum dibuat; ia
 * dihapus, bukan disimpan sebagai cadangan yang bisa menyimpang diam-diam dari backend.
 */

/** Urutan tampil sebaran stok: layak jual dulu, rusak selalu di bawah. */
export function sortBalancesForDisplay(balances: readonly StockBalance[]): StockBalance[] {
  return [...balances].sort((a, b) => {
    const sellableDiff = Number(isSellable(b.condition)) - Number(isSellable(a.condition));
    if (sellableDiff !== 0) return sellableDiff;
    return (a.locationName ?? "").localeCompare(b.locationName ?? "");
  });
}

/** Satu baris kartu harga di detail produk: harga produk ini di sebuah price code. */
export interface ProductPriceCodeView {
  priceCodeId: string;
  code: string;
  name: string;
  price: Rupiah;
  /** Selisih terhadap harga dasar; boleh negatif (harga grosir memang di bawah dasar). */
  delta: number;
}

/**
 * Harga produk ini di setiap price code yang memuatnya, diurut berdasarkan KODE.
 *
 * Tidak ada lagi join nama outlet: sejak §4.6, harga tidak ditetapkan per toko
 * melainkan per golongan pelanggan, dan responsnya sudah membawa kode + nama price
 * code-nya sendiri. Yang tersisa untuk dikerjakan di sini hanyalah selisih terhadap
 * harga dasar — lewat `deltaRp` (@anekasnack/calc), karena conventions.md §1 melarang
 * aritmetika uang ad-hoc di komponen.
 *
 * Diurut kode, bukan harga: owner mencari "berapa harga di A", bukan "mana yang
 * termurah", dan urutan yang berubah setiap kali harga disunting sulit dibaca.
 */
export function toPriceCodeViews(
  items: readonly PriceCodeItem[],
  basePrice: Rupiah,
): ProductPriceCodeView[] {
  return items
    .map((item) => ({
      priceCodeId: item.priceCodeId,
      code: item.priceCodeCode,
      name: item.priceCodeName,
      price: item.price,
      delta: deltaRp(item.price, basePrice),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** Apakah stok layak jual sudah di bawah ambang produk — pemicu peringatan di dashboard. */
export const isBelowThreshold = (sellableQty: number, lowStockThreshold: number): boolean =>
  lowStockThreshold > 0 && sellableQty < lowStockThreshold;
