import { Info, MapPinOff } from "lucide-react";
import { formatNumber } from "@anekasnack/format";

/**
 * Keadaan-keadaan "tidak ada yang bisa dipantau" pada layar live monitor.
 *
 * Ditulis sebagai komponen tersendiri karena keduanya BUKAN daftar kosong: keduanya
 * menjelaskan SEBAB layar diam. Peta kosong tanpa kalimat terbaca sebagai peta yang
 * gagal memuat, dan pengamat lalu menyegarkan halaman berkali-kali menunggu titik yang
 * memang belum ada.
 */

/**
 * Trip masih `PLANNED` (Exception E1 UC-O-18b).
 *
 * Bukan kegagalan: trip berpindah ke Berjalan sebagai AKIBAT muat van, jadi selama
 * vannya belum dimuat memang belum ada satu pun kejadian lapangan untuk dipantau.
 * Cacah outlet rutenya disebut supaya kalimatnya menjelaskan APA yang akan dipantau —
 * dan angkanya datang dari `summary` backend, bukan dari menghitung larik sendiri.
 */
export function MonitorNotStarted({ routeOutletCount }: { routeOutletCount: number }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <MapPinOff aria-hidden className="size-8 text-muted-foreground" />
      <div className="max-w-prose">
        <p className="font-medium">Trip belum dimulai</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Belum ada posisi maupun kunjungan untuk dipantau. Trip berpindah ke status
          Berjalan begitu vannya dimuat di gudang — sesudah itu halaman ini akan
          memperbarui dirinya sendiri.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Rute trip ini berisi{" "}
          <strong className="font-medium text-foreground">
            {formatNumber(routeOutletCount)} outlet
          </strong>{" "}
          yang direncanakan untuk dikunjungi.
        </p>
      </div>
    </div>
  );
}

/** Keterangan pendek berbingkai — dipakai saat data ADA tapi perlu disyarati. */
export function MonitorNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
