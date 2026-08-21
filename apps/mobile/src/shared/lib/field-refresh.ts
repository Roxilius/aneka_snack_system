/**
 * Bentuk keadaan tarik-untuk-segarkan data lapangan.
 *
 * Ada di `shared/lib`, bukan di `src/sync` bersama hook yang menghasilkannya, dan itu
 * disengaja. Yang MENGHASILKAN keadaan ini adalah `src/sync/hooks.ts` (ia memanggil
 * orkestrator lintas-fitur di `src/sync/field.ts`), sedangkan yang MENERIMANYA adalah tiga
 * layar di `features/*`. Bila tipenya ikut tinggal di `src/sync`, layar-layar itu harus
 * mengimpor `src/sync` — dan lewat jalan itu `features/*` kembali menunjuk ke modul yang
 * menunjuk balik ke `features/*`, yaitu siklus yang justru dihindari dengan menaikkan
 * orkestrasinya ke sana.
 *
 * `shared/` adalah lapisan TERBAWAH: kedua sisi boleh mengimpornya, dan ia tak mengimpor
 * satu pun dari keduanya.
 */
export interface PenyegaranLapangan {
  refreshing: boolean;
  /** `null` = penyegaran terakhir berhasil. Bukan galat fatal — layar tetap memajang cache. */
  error: string | null;
  refresh: () => Promise<void>;
}
