/**
 * Turunan tampilan laporan FOC. MURNI — tanpa I/O, tanpa React.
 *
 * Tidak ada penjumlahan uang di sini, dan itu disengaja: `totalValue` dan
 * `totalTransactions` datang dari `summary` backend yang dihitung DI DATABASE atas
 * seluruh hasil filter (conventions.md §1). Menjumlahkan `content` berarti periode
 * dengan 300 pemberian melaporkan angka 20 baris pertama — dan tak ada yang terlihat
 * salah.
 */
import type { FocListSummary } from "@anekasnack/types";
import { FOC_REASONS } from "@anekasnack/constants";
import { FOC_REASON_LABEL } from "@/shared/lib/foc-labels";
import type { FocReasonView } from "./types";

/**
 * Rincian per alasan, HANYA yang benar-benar terpakai.
 *
 * `byReason` parsial dengan sengaja (backend hanya menyertakan alasan yang punya
 * transaksi), dan kekosongannya TIDAK diisi nol: baris "Kompensasi keluhan · Rp 0"
 * memberi kesan pernah ada keluhan yang dikompensasi pada periode itu, padahal tidak ada
 * satu pun. Alasan yang absen memang tidak layak menempati baris.
 *
 * **Nilainya RUPIAH, bukan cacah transaksi** (API_CONTRACT §10.A.2). Keduanya bilangan
 * bulat, jadi tertukarnya tidak pernah gagal typecheck maupun validasi kontrak — yang
 * terjadi hanya "12" terpajang di tempat yang seharusnya berbunyi "Rp 200.000". Cacahnya
 * ada di `summary.totalTransactions`, dan itu total, bukan per alasan.
 *
 * Diurut nilai menurun, lalu urutan katalog sebagai pemecah seri — supaya dua periode
 * dengan nilai sama tidak menampilkan urutan yang berbeda-beda setiap kali dimuat.
 */
export function reasonBreakdown(summary: FocListSummary): FocReasonView[] {
  return FOC_REASONS.filter((reason) => {
    const value = summary.byReason[reason];
    return value !== undefined && value > 0;
  })
    .map((reason) => ({
      reason,
      label: FOC_REASON_LABEL[reason],
      value: summary.byReason[reason] ?? 0,
    }))
    .sort((a, b) => b.value - a.value || FOC_REASONS.indexOf(a.reason) - FOC_REASONS.indexOf(b.reason));
}
