import type { ProductForecast } from "@anekasnack/types";

/**
 * Alias TAMPILAN milik layar Forecast. Entity-nya tetap `ProductForecast`
 * (@anekasnack/types) — di sini hanya turunan yang dibutuhkan tabel.
 */

/** Saran produksi, sudah dipastikan ada (baris tanpa saran bernilai `null`). */
export type ReorderSuggestion = NonNullable<ProductForecast["reorderSuggestion"]>;

export type Urgency = ReorderSuggestion["urgency"];

export interface ForecastRowView {
  productId: string;
  productName: string;
  movingAverage: number;
  currentStock: number;
  /**
   * Apakah angka di baris ini punya arti. `false` saat rata-rata jualnya nol — dan saat
   * itu `estimatedDaysCover` berisi SENTINEL 999, bukan hari.
   */
  measurable: boolean;
  /** Sudah diterjemahkan: "belum ada penjualan" / "habis hari ini" / "N hari". */
  coverLabel: string;
  /** Angka mentah dari BE — dipakai MENGURUTKAN saja, tidak pernah dicetak. */
  estimatedDaysCover: number;
  suggestion: ReorderSuggestion | null;
}

export interface ForecastSummary {
  total: number;
  /** Punya `reorderSuggestion` — inilah yang menjawab "apa yang harus saya produksi". */
  needProduction: number;
  /** Rata-rata jual nol: belum ada penjualan tercatat, jadi belum bisa diramalkan. */
  unmeasurable: number;
}
