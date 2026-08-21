/**
 * Tipe TAMPILAN layar Performance. Entity-nya tetap `@anekasnack/types` — berkas ini
 * hanya menamai bentuk yang lahir di layar dan tidak pernah dikirim/diterima backend.
 */
import type { PerformanceSortKey } from "./params";

/** Satu kolom tabel peringkat: judul, cara membacanya, dan kunci urutnya. */
export interface PerformanceColumn {
  key: PerformanceSortKey;
  label: string;
  /**
   * Keterangan di bawah judul kolom. Ada karena dua kolom di sini mudah salah dibaca:
   * "Piutang" adalah SALDO (tidak mengikuti periode) dan "Outlet" mencacah outlet UNIK,
   * bukan kunjungan.
   */
  note?: string;
  /** Angka rata kanan, teks rata kiri — dipakai kepala kolom maupun selnya. */
  numeric: boolean;
}

/** Satu batang pada grafik lima teratas. */
export interface TopSalesBar {
  salesUserId: string;
  salesName: string;
  totalSales: number;
  /** Panjang batang relatif terhadap yang tertinggi, 0–100. */
  percentOfMax: number;
}
