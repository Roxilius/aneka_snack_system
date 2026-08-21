import type { StockBalance, StockCondition, StockLocationType } from "@anekasnack/types";
import type { StockBalanceInsert, StockBalanceRow } from "../schema/stock-balances";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk saldo stok (§5.3). SATU-SATUNYA titik mapping
 * untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File MURNI (hanya impor tipe), jadi bisa diuji di Node bersama `src/core/**`.
 *
 * Tanpa parameter `synced` seperti mapper dokumen lapangan: tabelnya memang tak punya
 * kolom itu — saldo berubah sebagai akibat dokumen, tak pernah ditulis dari perangkat.
 */
export function stockBalanceToDomain(row: StockBalanceRow): StockBalance {
  return {
    productId: row.productId,
    // Kolom nullable → field opsional. `null` bukan bagian kontrak domain.
    productName: row.productName ?? undefined,
    locationId: row.locationId,
    locationName: row.locationName ?? undefined,
    locationType: (row.locationType as StockLocationType | null) ?? undefined,
    // Kolom `text` polos di SQLite; vocabulary-nya dijaga backend + skema contracts.
    condition: row.condition as StockCondition,
    qty: row.qty,
    lastMovementAt: row.lastMovementAt ?? undefined,
  };
}

export function stockBalancesToDomain(rows: StockBalanceRow[]): StockBalance[] {
  return rows.map(stockBalanceToDomain);
}

export function stockBalanceToRow(balance: StockBalance): StockBalanceInsert {
  return {
    productId: balance.productId,
    locationId: balance.locationId,
    condition: balance.condition,
    productName: balance.productName ?? null,
    locationName: balance.locationName ?? null,
    locationType: balance.locationType ?? null,
    qty: balance.qty,
    lastMovementAt: balance.lastMovementAt ?? null,
  };
}

/**
 * Produk yang saldo `GOOD`-nya sudah di bawah ambang batasnya — hitungan KLIEN, dan
 * satu-satunya di layar Beranda yang memang begitu.
 *
 * Alasannya bukan kelalaian terhadap "angka agregat selalu dari backend": kedua bahannya
 * SUDAH ada di perangkat (saldo van dari `/stock/balances`, `lowStockThreshold` dari
 * katalog), sedangkan `GET /stock/balances/low-stock` menjawab pertanyaan yang berbeda —
 * ia mengukur stok GUDANG untuk keperluan produksi, bukan isi van seorang sales. Meminta
 * backend menghitungnya berarti satu endpoint baru untuk data yang sudah ada di tangan,
 * dan sales offline tidak akan mendapatkannya sama sekali.
 *
 * **`OBBF` dan `SPOILED` sengaja TIDAK ikut dijumlahkan.** Van yang berisi 40 pcs rusak
 * dan 2 pcs bagus bukan van yang stoknya aman; yang bisa ditawarkan ke outlet hanya yang
 * `GOOD`, dan ambang batas itu ada untuk memberi tahu kapan harus mengajukan top-up.
 *
 * Ambang `0` berarti produk memang tidak diawasi — bukan "selalu menipis". Baris ber-qty
 * 0 tetap dilaporkan bila ambangnya > 0: produk yang HABIS adalah kasus paling perlu
 * diketahui, dan membuangnya karena "tidak ada barisnya" adalah cara termudah kehilangan
 * satu-satunya peringatan yang berguna.
 */
export function saldoHampirHabis(
  balances: StockBalance[],
  ambangPerProduk: Map<string, number>,
): { productId: string; productName: string; qty: number; threshold: number }[] {
  const qtyGood = new Map<string, { qty: number; name: string }>();
  for (const b of balances) {
    if (b.condition !== "GOOD") continue;
    const lama = qtyGood.get(b.productId);
    qtyGood.set(b.productId, {
      qty: (lama?.qty ?? 0) + b.qty,
      name: lama?.name ?? b.productName ?? "",
    });
  }

  const hasil: { productId: string; productName: string; qty: number; threshold: number }[] = [];
  for (const [productId, { qty, name }] of qtyGood) {
    const threshold = ambangPerProduk.get(productId) ?? 0;
    if (threshold > 0 && qty < threshold) {
      hasil.push({ productId, productName: name, qty, threshold });
    }
  }
  // Yang paling jauh di bawah ambangnya lebih dulu — itu urutan mengajukan top-up.
  return hasil.sort((a, b) => a.qty - a.threshold - (b.qty - b.threshold));
}

/**
 * Ringkasan muatan van untuk kartu Beranda.
 *
 * `skuGood` mencacah PRODUK yang masih punya sisa layak jual, bukan banyaknya baris:
 * satu produk yang hadir dalam tiga kondisi tetap satu SKU di van, dan mencacah barisnya
 * akan melaporkan van berisi tiga jenis barang padahal isinya satu.
 *
 * Produk ber-qty nol TIDAK dicacah — barisnya memang masih ada di server (saldo nol tetap
 * sebuah baris), tetapi barang yang tidak ada bukan isi van.
 *
 * **`skuLayakJual` mencacah produk ber-`GOOD` ATAU ber-`OBBF`.** Keduanya boleh dijual
 * (PRD §206: OBBF lewat best-before, belum kedaluwarsa); hanya `SPOILED` yang tidak. Sempat
 * hanya `GOOD` yang dihitung, dan akibatnya van berisi 40 pcs OBBF dilaporkan kosong.
 */
export function ringkasMuatanVan(balances: StockBalance[]): {
  skuLayakJual: number;
  pcsLayakJual: number;
  pcsGood: number;
  pcsObbf: number;
  pcsSpoiled: number;
} {
  const produkLayakJual = new Set<string>();
  let pcsGood = 0;
  let pcsObbf = 0;
  let pcsSpoiled = 0;

  for (const b of balances) {
    if (b.condition === "SPOILED") {
      pcsSpoiled += b.qty;
      continue;
    }
    if (b.condition === "GOOD") pcsGood += b.qty;
    else pcsObbf += b.qty;
    if (b.qty > 0) produkLayakJual.add(b.productId);
  }

  return {
    skuLayakJual: produkLayakJual.size,
    pcsLayakJual: pcsGood + pcsObbf,
    pcsGood,
    pcsObbf,
    pcsSpoiled,
  };
}
