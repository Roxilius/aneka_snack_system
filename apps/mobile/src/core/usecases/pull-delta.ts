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
 * keduanya — isi price code menunjuk produk, dan outlet menunjuk price code-nya; trip
 * aktif sebelum invoice/piutang yang menempel padanya.
 *
 * **Penghapusan IKUT dijaga (15 Agu 2026).** Seluruh koleksi ditulis dengan REPLACE:
 * baris server yang tidak lagi disebut potret dibuang. Itu sah justru karena potretnya
 * selalu PENUH (§15.1 — `since` diterima tapi tidak menyaring), dan itu perlu karena
 * payload hanya memuat yang masih berlaku: invoice yang lunas, outlet yang sudah
 * melunasi, dan harga yang dicabut owner MENGHILANG dari respons alih-alih dikirim
 * bernilai nol. Dengan upsert, ketiganya akan menetap di perangkat — sales menagih
 * tagihan yang sudah dibayar dan membacakan harga yang sudah tidak berlaku.
 *
 * **Bila `since` kelak benar-benar ditegakkan, method `replace*` WAJIB ditinjau ulang**:
 * pada delta, "tidak disebut" berarti "tidak berubah", bukan "dihapus", dan aturan yang
 * sama akan mengosongkan cache pada sinkron pertama sesudahnya.
 *
 * Baris `synced = false` — catatan yang lahir di perangkat dan belum terkirim — tidak
 * pernah ikut dibuang; server memang belum bisa menyebutnya.
 */
export async function pullDelta(deps: PullDeltaDeps): Promise<PullDeltaResult> {
  const { transport, cache } = deps;

  const since = cache.getSyncedAt();
  const data = await transport.fetchDelta(since);

  cache.replaceProducts(data.products);
  cache.replaceOutlets(data.outletsAssigned);
  cache.replacePriceCodeItems(data.priceCodeItems);
  /*
   * Penunjuknya ditulis SESUDAH isinya, bukan sebelum: yang menunjuk daftar harga yang belum
   * tersimpan akan meresolusi ke harga dasar selama satu jenak — dan jenak itu cukup bila
   * aplikasi mati di tengah sinkron.
   */
  cache.setWalkInPriceCodeId(data.walkInPriceCodeId);
  /*
   * Bahan pemilih form outlet baru (UC-S-05). Ditulis SEBELUM outlet-outlet di bawah tak
   * jadi soal — tak ada yang menunjuk keduanya — tapi ditulis di sini, bukan di ujung,
   * supaya sinkron yang mati di tengah tetap meninggalkan form yang bisa diisi.
   */
  cache.replaceProvinces(data.provinces);
  cache.replacePriceCodeOptions(data.priceCodeOptions);
  cache.setActiveTrip(data.activeTrip);
  cache.replaceInvoices(data.outstandingInvoices);
  cache.replaceReceivables(data.receivables);
  cache.replaceVisitDocuments(data.visitDocuments);

  // Terakhir — lihat invarian 1 di atas.
  cache.setSyncedAt(data.syncedAt);

  return {
    syncedAt: data.syncedAt,
    products: data.products.length,
    outlets: data.outletsAssigned.length,
    invoices: data.outstandingInvoices.length,
  };
}
