/**
 * Turunan tampilan layar Forecast. MURNI — tanpa I/O, tanpa React — supaya keputusannya
 * bisa diuji, bukan diyakini lewat mata di browser.
 *
 * Yang paling perlu dikunci di sini: **`estimatedDaysCover: 999` adalah SENTINEL, bukan
 * angka hari.** Backend memakainya (`DAYS_COVER_CAP`) saat rata-rata jual sebuah produk
 * nol, dan dengan seed apa adanya SELURUH produk berada di keadaan itu. Memajangnya apa
 * adanya membuat layar berbunyi "stok aman untuk 2,7 tahun" pada produk yang stoknya
 * justru NOL — persis kebalikan dari yang harus dilakukan owner.
 */
import { formatNumber } from "@anekasnack/format";
import type { ProductForecast } from "@anekasnack/types";
import type { ForecastRowView, ForecastSummary, Urgency } from "./types";
import type { UrgencyFilter } from "./params";

/**
 * Terjemahkan satu baris respons jadi baris tampilan.
 *
 * TIDAK menghitung ulang `estimatedDaysCover` maupun menurunkan `urgency` sendiri
 * (conventions.md §1 — angka agregat SELALU dari BE). Rumusnya memang kelihatan sepele,
 * tapi begitu backend mengubahnya, layar yang menghitung sendiri akan menyimpang
 * diam-diam — dan tidak ada yang memberi tahu.
 */
export function toRows(forecasts: readonly ProductForecast[]): ForecastRowView[] {
  return forecasts.map((f) => {
    const measurable = f.movingAverage30 > 0;
    return {
      productId: f.productId,
      productName: f.productName,
      movingAverage: f.movingAverage30,
      currentStock: f.currentStock,
      measurable,
      coverLabel: coverLabel(measurable, f.estimatedDaysCover),
      estimatedDaysCover: f.estimatedDaysCover,
      suggestion: f.reorderSuggestion ?? null,
    };
  });
}

/**
 * Kolom "Cukup untuk". Angka 999 tidak pernah sampai ke layar.
 *
 * "habis hari ini" untuk 0 memakai bahasa yang sama dengan banner di halaman detail
 * produk (`forecast-banner.tsx`) — satu gejala tidak boleh punya dua sebutan.
 */
function coverLabel(measurable: boolean, days: number): string {
  if (!measurable) return "belum ada penjualan";
  if (days <= 0) return "habis hari ini";
  return `${formatNumber(days)} hari`;
}

/**
 * Paling mendesak di atas: HIGH → MEDIUM → LOW → tanpa saran, lalu cover menaik.
 *
 * Backend sudah mengurutkan `estimatedDaysCover` menaik, dan itu urutan yang salah untuk
 * layar ini: dengan sentinel 999, justru produk yang PALING perlu diproduksi (stok nol,
 * belum ada riwayat jual) terlempar ke dasar daftar. Owner membuka layar ini untuk tahu
 * apa yang harus diproduksi duluan — urutan yang menuntutnya memindai sendiri membuat
 * layar ini setara ekspor mentah.
 *
 * Baris "belum ada penjualan" SENGAJA tidak didorong ke bawah: `urgency` dari BE sudah
 * membandingkan stok terhadap ambang, dan produk berstok nol memang perlu diproduksi
 * terlepas ada riwayat penjualannya atau tidak.
 *
 * Nama jadi pemutus terakhir supaya urutannya STABIL — di instalasi baru seluruh baris
 * bernilai 999 dan tanpa ini susunannya berubah-ubah antar muat.
 */
const URGENCY_RANK: Record<Urgency, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const NO_SUGGESTION_RANK = 3;

export function sortRows(rows: readonly ForecastRowView[]): ForecastRowView[] {
  return [...rows].sort((a, b) => {
    const rankDiff = rankOf(a) - rankOf(b);
    if (rankDiff !== 0) return rankDiff;
    const coverDiff = a.estimatedDaysCover - b.estimatedDaysCover;
    if (coverDiff !== 0) return coverDiff;
    return a.productName.localeCompare(b.productName);
  });
}

const rankOf = (row: ForecastRowView): number =>
  row.suggestion ? URGENCY_RANK[row.suggestion.urgency] : NO_SUGGESTION_RANK;

/**
 * Saring per urgency. `"none"` berarti baris TANPA saran — ia punya pilihannya sendiri
 * supaya bisa dicari, bukan sekadar tersisa saat filter lain aktif.
 */
export function filterRows(
  rows: readonly ForecastRowView[],
  urgency: UrgencyFilter,
): ForecastRowView[] {
  if (urgency === "all") return [...rows];
  if (urgency === "none") return rows.filter((row) => row.suggestion === null);
  return rows.filter((row) => row.suggestion?.urgency === urgency);
}

/**
 * Isi kartu ringkasan. Dihitung di sini, bukan di JSX — angka yang dirakit di tengah
 * markup tidak bisa diuji, dan inilah dua angka yang paling mungkin dibaca sekilas lalu
 * dipercaya.
 *
 * Dihitung dari daftar PENUH, bukan hasil filter: ringkasan yang ikut menyusut saat tab
 * diganti berhenti menjadi ringkasan.
 */
export function summarize(rows: readonly ForecastRowView[]): ForecastSummary {
  return {
    total: rows.length,
    needProduction: rows.filter((row) => row.suggestion !== null).length,
    unmeasurable: rows.filter((row) => !row.measurable).length,
  };
}
