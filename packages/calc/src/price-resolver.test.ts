import { describe, expect, it } from "vitest";
import type { SyncPriceCodeItem } from "@anekasnack/types";
import { createPriceResolver } from "./price-resolver";

const CODE_A = "550e8400-e29b-41d4-a716-446655440000";
const CODE_B = "550e8400-e29b-41d4-a716-446655440001";
const PROD_SANJAI = "550e8400-e29b-41d4-a716-446655440010";
const PROD_KARAK = "550e8400-e29b-41d4-a716-446655440011";
const PROD_RENDANG = "550e8400-e29b-41d4-a716-446655440012";

/** Isi price code memang SEBAGIAN: `PROD_RENDANG` sengaja tak terdaftar di mana pun. */
const items: SyncPriceCodeItem[] = [
  { priceCodeId: CODE_A, productId: PROD_SANJAI, price: 10000 },
  { priceCodeId: CODE_A, productId: PROD_KARAK, price: 8000 },
  { priceCodeId: CODE_B, productId: PROD_SANJAI, price: 11500 },
];

describe("createPriceResolver — tiga aturan §4.6", () => {
  const resolve = createPriceResolver(items);

  it("(1) outlet punya price code DAN produknya terdaftar → harga price code", () => {
    expect(resolve(CODE_A, PROD_SANJAI, 11000)).toBe(10000);
    expect(resolve(CODE_A, PROD_KARAK, 9000)).toBe(8000);
  });

  /**
   * Tanpa aturan ini setiap produk baru menciptakan pekerjaan di SEMUA price code
   * sekaligus — dan sampai pekerjaan itu selesai, produknya tak punya harga sama sekali.
   */
  it("(2) outlet punya price code tapi produknya TIDAK terdaftar → basePrice", () => {
    expect(resolve(CODE_A, PROD_RENDANG, 25000)).toBe(25000);
  });

  it("(3) outlet TANPA price code → basePrice untuk seluruh produk", () => {
    expect(resolve(null, PROD_SANJAI, 11000)).toBe(11000);
    expect(resolve(null, PROD_RENDANG, 25000)).toBe(25000);
  });

  /**
   * `Outlet.priceCodeId` opsional DAN nullable (`uuidSchema.nullish()`): backend
   * mengirim `null`, tapi outlet yang dirakit di klien bisa saja belum punya fieldnya
   * sama sekali. Keduanya berarti hal yang PERSIS sama — "tak ada price code" — dan
   * membedakannya di sini akan membuat satu dari dua jalur diam-diam kehilangan harga.
   */
  it("priceCodeId undefined diperlakukan sama dengan null", () => {
    expect(resolve(undefined, PROD_SANJAI, 11000)).toBe(11000);
    expect(resolve(undefined, PROD_SANJAI, 11000)).toBe(resolve(null, PROD_SANJAI, 11000));
  });

  /**
   * Indeksnya BERTINGKAT (price code → produk), bukan satu peta ber-kunci produk.
   * Peta satu tingkat akan membuat harga code B menimpa code A untuk produk yang sama,
   * dan gejalanya adalah outlet grosir menjual di harga eceran — angka yang masuk akal
   * di layar, jadi tak ada yang melihatnya sebagai kerusakan.
   */
  it("produk yang terdaftar di price code LAIN tidak bocor ke code ini", () => {
    expect(resolve(CODE_B, PROD_SANJAI, 11000)).toBe(11500);
    // PROD_KARAK hanya ada di CODE_A → dari CODE_B ia harus jatuh ke basePrice.
    expect(resolve(CODE_B, PROD_KARAK, 9000)).toBe(9000);
  });

  /** Price code yang tak dikenal (dihapus, atau cache tertinggal) = tanpa price code. */
  it("priceCodeId yang tak ada di daftar item jatuh ke basePrice", () => {
    expect(resolve("550e8400-e29b-41d4-a716-4466554400ff", PROD_SANJAI, 11000)).toBe(11000);
  });
});

describe("createPriceResolver — batas", () => {
  it("daftar item kosong → seluruh produk memakai basePrice", () => {
    const resolve = createPriceResolver([]);
    expect(resolve(CODE_A, PROD_SANJAI, 11000)).toBe(11000);
    expect(resolve(null, PROD_SANJAI, 11000)).toBe(11000);
  });

  /**
   * JEBAKAN `||`. Harga 0 SAH di price code (barang promo, §4.6 — `price >= 0` di V001),
   * dan `price || basePrice` akan menjualnya seharga penuh. Kesalahan itu tidak
   * menimbulkan gejala apa pun di layar: angkanya wajar, nota tercetak normal, dan yang
   * dirugikan baru sadar setelah barang promo terlanjur dibayar penuh.
   */
  it("harga 0 yang SAH di price code TIDAK jatuh ke basePrice", () => {
    const resolve = createPriceResolver([
      { priceCodeId: CODE_A, productId: PROD_SANJAI, price: 0 },
    ]);
    expect(resolve(CODE_A, PROD_SANJAI, 11000)).toBe(0);
  });

  /** basePrice 0 lewat jalur fallback tidak boleh ikut "diperbaiki" jadi sesuatu. */
  it("basePrice 0 dikembalikan apa adanya", () => {
    const resolve = createPriceResolver(items);
    expect(resolve(CODE_A, PROD_RENDANG, 0)).toBe(0);
    expect(resolve(null, PROD_RENDANG, 0)).toBe(0);
  });

  /**
   * Uang = integer Rupiah (keputusan terkunci #8). Pecahan tak seharusnya sampai ke sini
   * — `rupiahSchema` menolaknya di boundary — tapi kalau lolos lewat jalur lain, hasilnya
   * dibulatkan HALF_UP seperti seluruh langkah uang lainnya, bukan diteruskan berdesimal
   * ke nota yang totalnya kemudian tak cocok dengan server.
   */
  it("hasilnya selalu integer Rupiah (HALF_UP)", () => {
    const resolve = createPriceResolver([
      { priceCodeId: CODE_A, productId: PROD_SANJAI, price: 10000.5 },
    ]);
    expect(resolve(CODE_A, PROD_SANJAI, 11000)).toBe(10001);
    expect(resolve(CODE_A, PROD_KARAK, 8999.5)).toBe(9000);
  });

  /**
   * Alasan API-nya berbentuk PABRIK, bukan `getEffectivePrice(items, ...)`: indeksnya
   * dibangun SEKALI lalu dipakai puluhan kali. Layar katalog memetakan seluruh produk
   * dalam satu render, dan pencarian linear per produk membuatnya O(produk × item).
   */
  it("satu resolver melayani banyak produk sekaligus", () => {
    const resolve = createPriceResolver(items);
    const katalog = [
      { productId: PROD_SANJAI, basePrice: 11000 },
      { productId: PROD_KARAK, basePrice: 9000 },
      { productId: PROD_RENDANG, basePrice: 25000 },
    ];
    expect(katalog.map((p) => resolve(CODE_A, p.productId, p.basePrice))).toEqual([
      10000, 8000, 25000,
    ]);
  });

  /**
   * Resolver tidak boleh ikut berubah saat daftar sumbernya disunting sesudahnya:
   * indeksnya SALINAN, bukan rujukan hidup ke array pemanggil.
   */
  it("indeks dibekukan saat dibuat — mutasi daftar sesudahnya tak berpengaruh", () => {
    const mutable: SyncPriceCodeItem[] = [
      { priceCodeId: CODE_A, productId: PROD_SANJAI, price: 10000 },
    ];
    const resolve = createPriceResolver(mutable);
    mutable.push({ priceCodeId: CODE_A, productId: PROD_KARAK, price: 1 });
    expect(resolve(CODE_A, PROD_KARAK, 9000)).toBe(9000);
  });
});
