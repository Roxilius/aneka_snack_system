import { MapPin, Route, ShoppingBag, Truck } from "lucide-react";
import type { TripMonitorSummary } from "@anekasnack/types";
import { formatNumber } from "@anekasnack/format";

/**
 * Kemajuan rute trip berjalan.
 *
 * **Hanya ada SATU pecahan di layar ini**, dan ia ada di sini:
 * `outletsVisited / routeOutletCount`. Kedua sisinya berlingkup sama — pembilang se-trip,
 * penyebut se-rute, keduanya tanpa jendela harian. Pecahan yang sisi-sisinya berbeda
 * lingkup tidak bisa diselamatkan oleh label; aturan itu sudah dibayar mahal di dashboard
 * sales (§14.3), dan mengulanginya di sini akan menyesatkan orang yang mengambil
 * keputusan atas trip yang sedang berjalan.
 *
 * **`offRouteVisits` ditulis POLOS, tanpa penyebut.** Kunjungan di luar rute tak punya
 * himpunan rencana untuk dibandingkan: memakai `routeOutletCount` sebagai penyebutnya
 * melahirkan "4 dari 30" yang tak pernah dihitung siapa pun — dan pada trip yang banyak
 * menyimpang, pecahannya bahkan bisa melebihi satu.
 *
 * Seluruh angkanya datang dari `summary` backend. Layar ini tidak menjumlahkan
 * `outlets`/`activities` sendiri: yang dilihat layar hanyalah potongan yang dikirim,
 * dan totalnya akan diam-diam berhenti benar begitu muatannya dipotong.
 */
export function MonitorProgressCard({ summary }: { summary: TripMonitorSummary }) {
  const { outletsVisited, routeOutletCount } = summary;
  const percentage =
    routeOutletCount > 0 ? Math.min(100, Math.round((outletsVisited / routeOutletCount) * 100)) : 0;

  return (
    <section
      aria-label="Kemajuan rute"
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Route aria-hidden className="size-3.5" />
            Outlet rute yang sudah dikunjungi
          </p>
          <p className="tabular mt-1 text-2xl font-semibold leading-none">
            {formatNumber(outletsVisited)}
            <span className="text-base font-normal text-muted-foreground">
              {" "}
              dari {formatNumber(routeOutletCount)}
            </span>
          </p>
        </div>
        <p className="tabular text-sm text-muted-foreground">{percentage}%</p>
      </div>

      {/* Bar kemajuan: warna token, tanpa satu pun hex. `routeOutletCount` nol
          menghasilkan bar kosong — bukan NaN — dan rute tanpa outlet memang tak punya
          kemajuan untuk digambar. */}
      <div
        role="presentation"
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percentage}%` }} />
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat
          icon={MapPin}
          label="Kunjungan di luar rute"
          value={summary.offRouteVisits}
          unit="kunjungan"
          // Keterangannya menyebut sebab angkanya tak berpenyebut — tanpa itu pembaca
          // akan mencari "dari sekian" yang memang tak ada.
          note="Outlet yang didatangi tapi tidak ada di rute trip ini. Tidak punya angka rencana untuk dibandingkan."
        />
        <Stat
          icon={ShoppingBag}
          label="Total kunjungan tercatat"
          value={summary.activityCount}
          unit="kunjungan"
          note="Termasuk outlet tutup, penjualan walk-in, dan outlet yang dikunjungi lebih dari sekali."
        />
        <Stat
          icon={Truck}
          label="Sisa muatan van"
          value={summary.vanRemainingQty}
          unit="pcs"
          note="Saldo stok di van saat potret ini diambil. Van harus kosong sebelum trip bisa ditutup."
        />
      </dl>
    </section>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  unit,
  note,
}: {
  icon: typeof MapPin;
  label: string;
  value: number;
  unit: string;
  note: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="flex items-center gap-1 text-[0.7rem] text-hint">
        <Icon aria-hidden className="size-3 shrink-0" />
        {label}
      </dt>
      <dd className="tabular text-lg font-medium leading-tight">
        {formatNumber(value)}{" "}
        <span className="text-xs font-normal text-muted-foreground">{unit}</span>
      </dd>
      <p className="text-[0.7rem] leading-snug text-hint">{note}</p>
    </div>
  );
}
