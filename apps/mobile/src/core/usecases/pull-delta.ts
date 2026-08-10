import type { SyncCachePort, SyncPullTransportPort } from "../ports";
import type { PullDeltaResult } from "../types";

export interface PullDeltaDeps {
  transport: SyncPullTransportPort;
  cache: SyncCachePort;
}

/**
 * PULL AGREGAT (API_CONTRACT §15.1) — satu round-trip untuk seluruh working-set trip,
 * bukan satu panggilan per resource. Keputusan terkunci: jaringan lapangan buruk, jadi
 * jumlah round-trip lebih mahal daripada ukuran payload.
 *
 * Dua invarian yang dijaga di sini:
 *
 * 1. **`syncedAt` ditulis PALING AKHIR.** Ia adalah penanda "semua sampai `syncedAt`
 *    sudah ada di lokal". Bila ditulis lebih dulu lalu upsert gagal di tengah, pull
 *    berikutnya akan meminta delta SETELAH titik itu — dan data yang gagal tersimpan
 *    hilang selamanya tanpa jejak.
 * 2. **Kegagalan apa pun membatalkan kemajuan.** Exception dibiarkan naik; pemanggil
 *    (`sync/engine`) mencoba lagi nanti dengan `since` yang sama.
 *
 * Urutan upsert mengikuti dependency: produk & outlet lebih dulu karena harga merujuk
 * keduanya; trip aktif sebelum invoice/piutang yang menempel padanya.
 */
export async function pullDelta(deps: PullDeltaDeps): Promise<PullDeltaResult> {
  const { transport, cache } = deps;

  const since = cache.getSyncedAt();
  const data = await transport.fetchDelta(since);

  cache.upsertProducts(data.products);
  cache.upsertOutlets(data.outletsAssigned);
  cache.upsertPrices(data.outletProductPrices);
  cache.setActiveTrip(data.activeTrip);
  cache.upsertInvoices(data.outstandingInvoices);
  cache.upsertReceivables(data.receivables);
  cache.upsertCreditBalances(data.customerCreditBalances);

  // Terakhir — lihat invarian 1 di atas.
  cache.setSyncedAt(data.syncedAt);

  return {
    syncedAt: data.syncedAt,
    products: data.products.length,
    outlets: data.outletsAssigned.length,
    invoices: data.outstandingInvoices.length,
  };
}
