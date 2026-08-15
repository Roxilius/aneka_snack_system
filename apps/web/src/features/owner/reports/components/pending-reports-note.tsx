import { Hourglass } from "lucide-react";

/**
 * Laporan yang BELUM ada, disebut apa adanya di bawah laporan yang sudah ada.
 *
 * Keterangan ini sebelumnya dibawa `shared/ui/under-construction` ketika seluruh halaman
 * masih placeholder. Ia tidak dipakai lagi di sini karena kalimat bakunya ("tampilannya
 * belum dibuat") kini keliru: laporan FOC di atas sudah jadi, dan komponen itu akan
 * membuat pembacanya mengira yang di atas pun belum selesai.
 *
 * Yang TIDAK boleh dilakukan adalah menghapus keterangannya begitu saja. Halaman yang
 * diam-diam berhenti menyebut laporan penjualan & aging piutang membuat pembaca mengira
 * keduanya sudah dicoret dari rencana — padahal yang belum ada adalah modul reporting
 * backend-nya.
 */
export function PendingReportsNote() {
  return (
    <section className="rounded-lg border border-dashed border-border bg-card px-4 py-3.5">
      <h2 className="flex items-center gap-2 text-sm font-medium">
        <Hourglass aria-hidden className="size-4 text-muted-foreground" />
        Laporan lain belum tersedia
      </h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Laporan penjualan, aging piutang, dan penutupan trip beserta ekspor PDF/Excel
        menunggu modul reporting backend — sekarang baru sampai tahap entity.
      </p>
      <p className="mt-1 text-xs text-hint">
        Status modulnya di <code>docs/DEV_TASKS.md</code>.
      </p>
    </section>
  );
}
