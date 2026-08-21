/**
 * Aturan DRAF packing list — MURNI, jadi bisa diuji tanpa merender apa pun.
 *
 * Inti yang dijaga di sini: baris `items[]` adalah satu KEMASAN, dan beberapa baris
 * boleh menyebut produk yang sama. Yang diagregasi per (produk, kondisi) adalah
 * MOVEMENT-nya di backend — bukan barisnya di layar. Menggabungkan baris di sini akan
 * menghapus label kardus yang justru jadi alasan packing list ada.
 */
import { parseCurrency, parseDecimal } from "@anekasnack/format";
import type { PackageType, StockBalance, StockCondition } from "@anekasnack/types";
import type { PackingDraftRow, PackingSubmitItem } from "./types";
import { labelProduk } from "@/shared/lib/product-label";

export interface PackingTotals {
  /** Berapa BARIS kemasan — angka yang disebut bar aksi lengket. */
  rowCount: number;
  /** Total pcs lintas seluruh baris. */
  totalQty: number;
  /** Total kilogram; `null` bila tak satu pun baris mengisinya. */
  totalWeightKg: number | null;
  /** Qty per produk — dasar peringatan "melebihi stok gudang". */
  qtyByProduct: Record<string, number>;
}

/**
 * Jumlah pcs dari isian BERTOPENG titik-ribuan.
 *
 * `parseCurrency`, bukan `Number.parseInt`: isiannya kini menampilkan "1.250", dan
 * `parseInt("1.250", 10)` menghasilkan **1** — 1.250 pcs terkirim sebagai 1 pcs tanpa
 * satu pun pesan kesalahan. Nama fungsinya menyebut currency karena di sanalah ia lahir;
 * yang dikerjakannya "buang non-digit lalu jadikan integer", dan itu persis yang
 * dibutuhkan jumlah pcs.
 */
const parseQty = (raw: string): number => {
  // Minus ditolak EKSPLISIT. `parseCurrency` membuang seluruh non-digit, jadi "-5" akan
  // terbaca 5 — nilai yang sah dengan tanda yang terbalik. Topeng isian memang tak
  // mengizinkan minus diketik, tapi modul ini murni dan tidak boleh menggantungkan
  // jaminannya pada komponen yang kebetulan dipakai hari ini.
  if (raw.includes("-")) return 0;
  const value = parseCurrency(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
};

/** Berat opsional; `null` berarti "tidak ditimbang", BUKAN 0 kg. */
const parseWeight = (raw: string): number | null => {
  const value = parseDecimal(raw);
  return value !== null && value >= 0 ? value : null;
};

export function packingTotals(rows: PackingDraftRow[]): PackingTotals {
  const qtyByProduct: Record<string, number> = {};
  let totalQty = 0;
  let totalWeight = 0;
  let adaBerat = false;

  for (const row of rows) {
    const qty = parseQty(row.qty);
    totalQty += qty;
    if (row.productId) {
      qtyByProduct[row.productId] = (qtyByProduct[row.productId] ?? 0) + qty;
    }
    const weight = parseWeight(row.weightKg);
    if (weight !== null) {
      totalWeight += weight;
      adaBerat = true;
    }
  }

  return {
    rowCount: rows.length,
    totalQty,
    totalWeightKg: adaBerat ? Math.round(totalWeight * 100) / 100 : null,
    qtyByProduct,
  };
}

/**
 * Validasi draf. Kuncinya `rowId`, bukan indeks: menghapus baris ketiga tidak boleh
 * memindahkan pesan kesalahannya ke baris keempat.
 */
export function validatePackingDraft(rows: PackingDraftRow[]): Record<string, string> {
  const errors: Record<string, string> = {};
  if (rows.length === 0) {
    errors.form = "Tambahkan minimal satu baris kemasan sebelum menyimpan.";
    return errors;
  }
  for (const row of rows) {
    if (!row.productId) {
      errors[row.rowId] = "Produk wajib dipilih.";
      continue;
    }
    if (parseQty(row.qty) === 0) {
      errors[row.rowId] = "Jumlah wajib berupa bilangan bulat lebih dari nol.";
      continue;
    }
    if (row.weightKg.trim() && parseWeight(row.weightKg) === null) {
      errors[row.rowId] = "Berat harus berupa angka, mis. 12.5.";
    }
  }
  return errors;
}

/**
 * Produk yang jumlah TOTALNYA melebihi stok gudang.
 *
 * Dijumlahkan lintas baris lebih dulu — dua kardus @100 pcs untuk produk yang stoknya
 * 150 masing-masing terlihat aman, padahal totalnya tidak. Ini persis kasus yang
 * ditolak backend dan yang paling mudah luput diperiksa mata.
 *
 * Ini PERINGATAN, bukan penghalang: stok bisa berubah antara layar dimuat dan Simpan
 * ditekan, dan keputusan akhirnya tetap milik backend (422 `STOCK_INSUFFICIENT`).
 */
export function exceedingProducts(
  totals: PackingTotals,
  availableByProduct: Record<string, number>,
): { productId: string; requested: number; available: number }[] {
  return Object.entries(totals.qtyByProduct)
    .map(([productId, requested]) => ({
      productId,
      requested,
      available: availableByProduct[productId] ?? 0,
    }))
    .filter((row) => row.requested > row.available);
}

/** Draf → payload `items[]`. Baris kosong opsional dikirim sebagai field yang HILANG. */
export function toSubmitItems(rows: PackingDraftRow[]): PackingSubmitItem[] {
  return rows.map((row) => {
    const weight = parseWeight(row.weightKg);
    return {
      ...(row.packageLabel.trim() ? { packageLabel: row.packageLabel.trim() } : {}),
      packageType: row.packageType,
      productId: row.productId,
      qty: parseQty(row.qty),
      condition: "GOOD" as const,
      ...(weight !== null ? { weightKg: weight } : {}),
    };
  });
}

/**
 * Label kemasan otomatis: `K-01`, `K-02`, … mengikuti jenis kemasan barisnya.
 *
 * Diisikan saat baris DITAMBAH dan tetap bisa disunting. Gudang menomori kardusnya
 * secara fisik, dan mengetik ulang urutan yang sudah jelas hanya memperlambat —
 * tapi memaksakan pola ini akan bertabrakan dengan penomoran yang sudah dipakai
 * ekspedisi tertentu.
 */
export function nextPackageLabel(rows: PackingDraftRow[], prefix: string): string {
  const dipakai = rows
    .map((row) => row.packageLabel.trim().toUpperCase())
    .filter((label) => label.startsWith(`${prefix}-`))
    .map((label) => Number.parseInt(label.slice(prefix.length + 1), 10))
    .filter((n) => Number.isFinite(n));
  const berikutnya = (dipakai.length > 0 ? Math.max(...dipakai) : 0) + 1;
  return `${prefix}-${String(berikutnya).padStart(2, "0")}`;
}

/** Awalan label menurut jenis kemasan — K(ardus), P(lastik), L(oose). */
export const labelPrefixFor = (packageType: PackingDraftRow["packageType"]): string =>
  packageType === "KARDUS" ? "K" : packageType === "PLASTIK" ? "P" : "L";

/** Label Indonesia jenis kemasan — dipakai saat baris tak diberi label sendiri. */
export const PACKAGE_TYPE_LABEL: Record<PackageType, string> = {
  KARDUS: "Kardus",
  PLASTIK: "Plastik",
  LOOSE: "Satuan",
};

/** Satu baris tampilan isi van: saldo satu produk pada satu kondisi. */
export interface VanStockRow {
  productId: string;
  productName: string;
  condition: StockCondition;
  qty: number;
}

/**
 * Saldo van → baris siap render, TERURUT: kondisi bermasalah lebih dulu, lalu nama.
 *
 * Kondisi TIDAK digabung menjadi satu angka per produk. Ini disengaja: 10 pcs `GOOD` dan
 * 10 pcs `SPOILED` menuntut tindakan yang sama sekali berbeda (yang satu dikembalikan ke
 * gudang, yang lain di-write-off), dan "20 pcs" menyembunyikan bahwa separuhnya rusak.
 *
 * Saldo NOL dibuang: `stock_balances` menyimpan baris yang qty-nya sudah habis, dan
 * daftar isi van yang penuh baris "0 pcs" membuat yang benar-benar ada sulit ditemukan.
 * Saldo MINUS tetap ditampilkan — ia hasil opname yang menemukan selisih kurang, dan
 * justru baris itulah yang harus dilihat orang.
 */
export function vanStockRows(balances: StockBalance[]): VanStockRow[] {
  return balances
    .filter((balance) => balance.qty !== 0)
    .map((balance) => ({
      productId: balance.productId,
      productName: labelProduk(balance.productName),
      condition: balance.condition,
      qty: balance.qty,
    }))
    .sort(
      (a, b) =>
        Number(a.condition === "GOOD") - Number(b.condition === "GOOD") ||
        a.productName.localeCompare(b.productName),
    );
}
