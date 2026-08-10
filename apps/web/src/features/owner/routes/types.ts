/**
 * HANYA view/form types — entity `Route`/`RouteOutlet` tetap di `@anekasnack/types`
 * (conventions.md §4.3).
 */
import type { UUID } from "@anekasnack/types";

/**
 * Nilai form panel Tambah/Ubah rute.
 *
 * Susunan outlet sengaja TIDAK ada di sini: ia disunting di halaman detail sebagai satu
 * draf yang bisa dinaik-turunkan, dan memasukkannya ke panel selebar 440px berarti
 * menyusun rute belasan outlet lewat lubang. Panel ini hanya identitas rutenya.
 */
export interface RouteFormValues {
  name: string;
  description: string;
}

/** Payload yang benar-benar dikirim ke `/routes` (`RouteRequest` backend). */
export interface RouteSubmitValues {
  name: string;
  description?: string;
}

/**
 * Satu baris draf susunan kunjungan.
 *
 * Sengaja TANPA `sequenceOrder`: urutan tampilan ADALAH urutannya, dan angka
 * kunjungannya dihitung ulang 1..n saat simpan (`toOutletsPayload`). Menyimpan angka
 * di tiap baris berarti dua sumber kebenaran — posisi array dan angkanya — yang pasti
 * menyimpang begitu satu baris dihapus di tengah.
 */
export interface RouteDraftItem {
  outletId: UUID;
  /** `null` bila outletnya sudah dihapus — barisnya tetap ada, seperti di backend. */
  outletName: string | null;
}
