/**
 * Turunan tampilan halaman detail price code. MURNI — tanpa I/O, tanpa React — supaya
 * keputusannya bisa diuji, bukan diyakini lewat mata di browser.
 *
 * Yang paling perlu dikunci di sini: isian KOSONG berarti "pakai harga dasar" dan
 * itemnya benar-benar DIHAPUS saat simpan. Kalau aturan itu pernah bergeser menjadi
 * "simpan 0", produk yang harga khususnya dibatalkan akan dijual seharga nol rupiah.
 */
import { deltaRp } from "@anekasnack/calc";
import { groupDigits, parseCurrency } from "@anekasnack/format";
import type { PriceCodeItem, Product } from "@anekasnack/types";
import type { PriceDraft, PriceRowView } from "./types";

/** Isian awal: produk yang punya harga khusus terisi, sisanya kosong (= harga dasar). */
export function initialDraft(
  products: readonly Product[],
  items: readonly PriceCodeItem[],
): PriceDraft {
  const byProduct = new Map(items.map((item) => [item.productId, item.price]));
  const draft: PriceDraft = {};
  for (const product of products) {
    const price = byProduct.get(product.id);
    draft[product.id] = price === undefined ? "" : groupDigits(price);
  }
  return draft;
}

/**
 * Baris tabel harga: SELURUH produk, bukan hanya yang berharga khusus. Menyembunyikan
 * sisanya membuat owner mengira produk itu tidak terjual di outlet tersebut, padahal
 * ia terjual di harga dasar.
 */
export function toPriceRows(
  products: readonly Product[],
  draft: PriceDraft,
): PriceRowView[] {
  return products.map((product) => {
    const raw = (draft[product.id] ?? "").trim();
    const codePrice = raw === "" ? null : parseCurrency(raw);
    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      basePrice: product.basePrice,
      codePrice,
      delta: codePrice === null ? null : deltaRp(codePrice, product.basePrice),
    };
  });
}

/**
 * Payload `PUT /items` — hanya produk yang isiannya TERISI.
 *
 * Isian kosong sengaja tidak ikut: endpoint mengganti seluruh isi, jadi produk yang
 * absen otomatis kehilangan harga khususnya dan kembali ke harga dasar. Itulah
 * satu-satunya cara membatalkan harga khusus, dan layar menyebutkannya sebagai
 * petunjuk — bukan membiarkannya ditebak.
 */
export function toItemsPayload(draft: PriceDraft): { productId: string; price: number }[] {
  return Object.entries(draft)
    .filter(([, raw]) => raw.trim() !== "")
    .map(([productId, raw]) => ({ productId, price: parseCurrency(raw) }));
}

/**
 * Berapa isian yang berbeda dari keadaan tersimpan. Bar aksi menyebut ANGKA ini —
 * "ada perubahan" saja tidak memberi tahu owner apakah ia menyunting satu baris atau
 * tak sengaja menghapus sepuluh.
 *
 * Dibandingkan sebagai ANGKA, bukan string: "12.000" dan "12000" adalah harga yang
 * sama, dan menghitungnya sebagai perubahan akan membuat tombol Simpan menyala setiap
 * kali topeng ribuan menulis ulang isian.
 */
export function countChanges(draft: PriceDraft, original: PriceDraft): number {
  const keys = new Set([...Object.keys(draft), ...Object.keys(original)]);
  let changed = 0;
  for (const key of keys) {
    if (!sameValue(draft[key], original[key])) changed++;
  }
  return changed;
}

function sameValue(a: string | undefined, b: string | undefined): boolean {
  const left = (a ?? "").trim();
  const right = (b ?? "").trim();
  // Kosong vs terisi selalu berbeda — itu justru perubahan yang paling berarti
  // (harga khusus dibatalkan / diberikan).
  if (left === "" || right === "") return left === right;
  return parseCurrency(left) === parseCurrency(right);
}
