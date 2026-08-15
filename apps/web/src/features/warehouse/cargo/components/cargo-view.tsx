"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Send } from "lucide-react";
import type { CargoShipment, PageMetadata, StockLocation, TopupRequest, Trip } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";
import { CargoPanel } from "./cargo-panel";

/**
 * Layar Cargo gudang (§6.2).
 *
 * Hanya DUA status yang mungkin: `IN_TRANSIT` → `PICKED_UP`. **Tidak ada `ARRIVED`**
 * (dibuang 19 Jul 2026) — gudang tak punya cara mengetahui kapan barang tiba di loket,
 * jadi status itu akan selalu diisi tebakan.
 *
 * Tidak ada aksi pengambilan di sini: `cargo:pickup` milik SALES, dan pengambilannya
 * terjadi di loket kota tujuan lewat aplikasi lapangan.
 */
const STATUS_LABEL: Record<CargoShipment["status"], string> = {
  IN_TRANSIT: "Dalam perjalanan",
  PICKED_UP: "Sudah diambil",
  CANCELED: "Dibatalkan",
};

const STATUS_TONE: Record<CargoShipment["status"], string> = {
  IN_TRANSIT: "border-warning-strong/20 bg-warning-soft text-warning-strong",
  PICKED_UP: "border-success-strong/20 bg-success-soft text-success-strong",
  CANCELED: "border-border bg-muted text-muted-foreground",
};

export function CargoView({
  shipments,
  metadata,
  panelOpen,
  trips,
  warehouses,
  topupRequest,
  canCreate,
}: {
  shipments: CargoShipment[];
  metadata: PageMetadata;
  panelOpen: boolean;
  trips: Trip[];
  warehouses: StockLocation[];
  /** Permintaan top-up yang sedang dipenuhi; `null` = kiriman tanpa diminta. */
  topupRequest: TopupRequest | null;
  canCreate: boolean;
}) {
  const router = useRouter();
  const closePanel = () => router.push("/warehouse/cargo", { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">
            {formatNumber(metadata.totalElements)}
          </span>{" "}
          kiriman
        </p>
        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href="/warehouse/cargo?new=1" scroll={false}>
              <Plus className="size-4" />
              Buat<span className="hidden sm:inline"> cargo</span>
            </Link>
          </Button>
        ) : null}
      </div>

      {shipments.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Send aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Belum ada kiriman cargo</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Cargo menyusulkan stok ke sales yang sedang di jalan, lewat ekspedisi.
            </p>
          </div>
        </div>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {shipments.map((cargo) => (
            <li key={cargo.id} className="rounded-lg border border-border bg-card p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {cargo.destinationCity ?? "Tujuan tidak dicatat"}
                  </p>
                  <p className="tabular mt-0.5 truncate text-xs text-muted-foreground">
                    {cargo.docNo}
                    {cargo.expedition ? ` · ${cargo.expedition}` : ""}
                    {cargo.trackingNo ? ` · ${cargo.trackingNo}` : ""}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={cn("shrink-0 font-medium", STATUS_TONE[cargo.status])}
                >
                  {STATUS_LABEL[cargo.status]}
                </Badge>
              </div>

              <p className="tabular mt-2 text-xs text-muted-foreground">
                {cargo.shippedAt ? formatDateTime(cargo.shippedAt, cargo.createdTz) : "—"}
                {" · "}
                {formatNumber(cargo.items.reduce((sum, i) => sum + i.qty, 0))} pcs
                {cargo.totalWeightKg ? ` · ${cargo.totalWeightKg} kg` : ""}
              </p>

              {cargo.topupRequestId ? (
                <p className="mt-2 rounded bg-muted px-2 py-1 text-xs text-muted-foreground">
                  Memenuhi permintaan top-up.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <CargoPanel
        open={panelOpen}
        trips={trips}
        warehouses={warehouses}
        topupRequest={topupRequest}
        onClose={closePanel}
        onSaved={closePanel}
      />
    </div>
  );
}
