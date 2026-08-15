import { Send } from "lucide-react";
import type { CargoShipment, CargoStatus } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/shared/lib/cn";

/**
 * Kartu kiriman cargo pada sebuah trip (§6.2) — baca-saja.
 *
 * Hanya DUA status yang mungkin (plus pembatalan): `IN_TRANSIT` → `PICKED_UP`.
 * **Tidak ada `ARRIVED`** — gudang tak punya cara mengetahui kapan barang tiba di loket,
 * jadi status itu akan selalu diisi tebakan (dibuang 19 Jul 2026).
 *
 * Pengambilan dilakukan SALES di loket (`cargo:pickup`), jadi tak ada aksi di sini.
 */
const STATUS_LABEL: Record<CargoStatus, string> = {
  IN_TRANSIT: "Dalam perjalanan",
  PICKED_UP: "Sudah diambil",
  CANCELED: "Dibatalkan",
};

const STATUS_TONE: Record<CargoStatus, string> = {
  IN_TRANSIT: "border-warning-strong/20 bg-warning-soft text-warning-strong",
  PICKED_UP: "border-success-strong/20 bg-success-soft text-success-strong",
  CANCELED: "border-border bg-muted text-muted-foreground",
};

export function TripCargoCard({ shipments }: { shipments: CargoShipment[] | null }) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Send aria-hidden className="size-4 text-muted-foreground" />
          Kiriman cargo
        </h2>
        <span className="tabular text-sm text-muted-foreground">
          {shipments ? `${shipments.length} kiriman` : "—"}
        </span>
      </header>

      {!shipments ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Daftar kiriman gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : shipments.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Belum ada cargo yang dikirim untuk trip ini.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border p-4 pt-0">
          {shipments.map((cargo) => (
            <li key={cargo.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {cargo.destinationCity ?? "Tujuan tidak dicatat"}
                  {cargo.destinationLoket ? (
                    <span className="text-muted-foreground"> · {cargo.destinationLoket}</span>
                  ) : null}
                </p>
                <p className="tabular mt-0.5 text-xs text-muted-foreground">
                  {cargo.docNo}
                  {cargo.expedition ? ` · ${cargo.expedition}` : ""}
                  {cargo.trackingNo ? ` · ${cargo.trackingNo}` : ""}
                </p>
                <p className="tabular mt-0.5 text-xs text-muted-foreground">
                  {cargo.shippedAt ? formatDateTime(cargo.shippedAt, cargo.createdTz) : "—"}
                  {" · "}
                  {formatNumber(cargo.items.reduce((sum, i) => sum + i.qty, 0))} pcs
                </p>
              </div>
              <Badge
                variant="outline"
                className={cn("shrink-0 font-medium", STATUS_TONE[cargo.status])}
              >
                {STATUS_LABEL[cargo.status]}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
