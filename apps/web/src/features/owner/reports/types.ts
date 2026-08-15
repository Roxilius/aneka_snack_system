/** HANYA view types — entity `FocTransaction` & rekapnya tetap di `@anekasnack/types`. */
import type { FocReason, Rupiah } from "@anekasnack/types";

/** Satu baris rincian "per alasan" pada baris KPI laporan FOC. */
export interface FocReasonView {
  reason: FocReason;
  /** Label Indonesia, sudah diterjemahkan dari katalog `shared/lib/foc-labels`. */
  label: string;
  /**
   * **RUPIAH**, bukan cacah transaksi (API_CONTRACT §10.A.2) — nilai barang yang
   * diberikan dengan alasan itu.
   *
   * Dinamai `value`, bukan `count`, justru karena keduanya sama-sama bilangan bulat:
   * salah tafsir di sini tidak pernah gagal validasi maupun typecheck, ia cuma memajang
   * "12" di tempat yang seharusnya berbunyi "Rp 200.000". Nama yang tegas adalah
   * satu-satunya penjaga yang tersisa.
   */
  value: Rupiah;
}
