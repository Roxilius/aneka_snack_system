/**
 * Resolusi HARGA EFEKTIF outlet×produk (API_CONTRACT §4.6).
 *
 * Aturannya, berurutan:
 *   1. outlet punya price code DAN produknya terdaftar di code itu → harga price code;
 *   2. outlet punya price code tapi produknya TIDAK terdaftar → `product.basePrice`
 *      (isi price code memang boleh sebagian);
 *   3. outlet TANPA price code (`priceCodeId` null) → `basePrice` untuk seluruh produk.
 *
 * Aturan ini dulu dijalankan SERVER, yang meratakan harga per (outlet, produk) sebelum
 * mengirimnya ke mobile. Perataan itu dicabut karena ukurannya: bentuk rata berukuran
 * (jumlah outlet × jumlah produk) — ribuan baris tiap sinkron, di jaringan lapangan —
 * sedangkan daftar item price code puluhan.
 *
 * Yang membuat pemindahan itu aman BUKAN "aturannya sederhana", melainkan bahwa ia
 * mendarat DI SINI: satu fungsi ber-test yang dipakai bersama web dan mobile, bukan
 * disalin ke tiap layar yang butuh harga. Aturan uang yang disalin akan menyimpang
 * diam-diam, dan cabang yang paling mudah terlupa (aturan 2) adalah yang paling sering
 * terjadi di lapangan.
 */
import type { Rupiah, SyncPriceCodeItem, UUID } from "@anekasnack/types";
import { roundRp } from "./money";

/**
 * `priceCodeId` menerima `null` MAUPUN `undefined`: `Outlet.priceCodeId` opsional dan
 * nullable sekaligus (§4.5), dan keduanya berarti hal yang sama — outlet ini memakai
 * harga dasar.
 */
export type PriceResolver = (
  priceCodeId: UUID | null | undefined,
  productId: UUID,
  basePrice: Rupiah,
) => Rupiah;

/**
 * Bangun indeks (price code → produk → harga) SEKALI, lalu jawab per produk dalam O(1).
 *
 * Berbentuk pabrik, bukan `getEffectivePrice(items, ...)`, karena pemakainya memetakan
 * puluhan produk dalam satu render: pencarian linear per produk membuatnya
 * O(produk × item) pada data yang justru dipakai di perangkat paling lambat.
 *
 * Indeksnya bertingkat, bukan satu peta ber-kunci produk — peta satu tingkat membuat
 * harga sebuah price code menimpa price code lain untuk produk yang sama, dan gejalanya
 * hanyalah angka yang keliru tapi masuk akal.
 */
export function createPriceResolver(items: readonly SyncPriceCodeItem[]): PriceResolver {
  const byPriceCode = new Map<UUID, Map<UUID, Rupiah>>();

  for (const item of items) {
    let byProduct = byPriceCode.get(item.priceCodeId);
    if (!byProduct) {
      byProduct = new Map<UUID, Rupiah>();
      byPriceCode.set(item.priceCodeId, byProduct);
    }
    byProduct.set(item.productId, roundRp(item.price));
  }

  return (priceCodeId, productId, basePrice) => {
    if (priceCodeId == null) return roundRp(basePrice);

    const price = byPriceCode.get(priceCodeId)?.get(productId);
    // `undefined` = tidak terdaftar (aturan 2). SENGAJA bukan `price || basePrice`:
    // harga 0 sah (barang promo, §4.6) dan `||` akan menjualnya seharga penuh.
    return price === undefined ? roundRp(basePrice) : price;
  };
}
