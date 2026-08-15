"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Plus } from "lucide-react";
import type { PageMetadata, StockLocation, StockMovement } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";
import { MOVEMENT_TYPE_LABEL, REF_TYPE_LABEL, movementDirection } from "@/shared/lib/stock-labels";
import { buildMovementsHref, type MovementQuery } from "../params";
import { MovementFilters } from "./movement-filters";
import { MovementPanel } from "./movement-panel";

/**
 * Daftar pergerakan stok (§5.2).
 *
 * Berbeda dari kartu "Mutasi Terakhir" di dashboard, di sini arah dibaca dari PASANGAN
 * LOKASI, bukan dari `movementType`: response penuh membawa `fromLocationId`/
 * `toLocationId`, sehingga `ADJUSTMENT` bisa dibedakan menambah atau mengurangi —
 * hal yang tak mungkin dilakukan bentuk ramping §14.2. `movementDirection` di
 * `shared/lib` sengaja hanya dipakai sebagai cadangan bila keduanya null.
 */
export function MovementsView({
  movements,
  metadata,
  query,
  locations,
  panelOpen,
  canCreate,
}: {
  movements: StockMovement[];
  metadata: PageMetadata;
  query: MovementQuery;
  locations: StockLocation[];
  panelOpen: boolean;
  canCreate: boolean;
}) {
  const router = useRouter();
  const closePanel = () => router.push(buildMovementsHref(query, { page: query.page }), {
    scroll: false,
  });

  const nameOf = (id?: string | null) =>
    id ? (locations.find((l) => l.id === id)?.name ?? "Lokasi lain") : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">
            {formatNumber(metadata.totalElements)}
          </span>{" "}
          pergerakan
        </p>
        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={`${buildMovementsHref(query, { page: query.page })}${
              buildMovementsHref(query, { page: query.page }).includes("?") ? "&" : "?"
            }new=1`} scroll={false}>
              <Plus className="size-4" />
              Catat<span className="hidden sm:inline"> mutasi</span>
            </Link>
          </Button>
        ) : null}
      </div>

      <MovementFilters query={query} locations={locations} />

      {movements.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <ArrowLeftRight aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Tidak ada pergerakan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Setiap perubahan saldo stok tercatat di sini — dari batch produksi, muat van,
              cargo, opname, sampai penyesuaian manual.
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
          {movements.map((movement) => (
            <MovementRow
              key={movement.id}
              movement={movement}
              from={nameOf(movement.fromLocationId)}
              to={nameOf(movement.toLocationId)}
            />
          ))}
        </ul>
      )}

      <Pagination query={query} metadata={metadata} />

      <MovementPanel
        open={panelOpen}
        locations={locations}
        onClose={closePanel}
        onSaved={closePanel}
      />
    </div>
  );
}

function MovementRow({
  movement,
  from,
  to,
}: {
  movement: StockMovement;
  from: string | null;
  to: string | null;
}) {
  /**
   * Arah dari pasangan lokasi — backend menyimpan `qty` selalu POSITIF, jadi hanya
   * ada/tidaknya asal & tujuan yang membedakan penyesuaian menambah dari mengurangi.
   */
  const direction =
    from && to ? "move" : to ? "in" : from ? "out" : movementDirection(movement.movementType);
  const place = from && to ? `${from} → ${to}` : (to ?? from ?? "—");

  return (
    <li className="flex items-start gap-3 border-b border-muted px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[0.85rem] font-medium">
          {movement.notes?.trim() || REF_TYPE_LABEL[movement.refType]}
          <Badge variant="outline" className="shrink-0 text-[0.65rem] font-normal">
            {MOVEMENT_TYPE_LABEL[movement.movementType]}
          </Badge>
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{place}</p>
        <p className="tabular mt-0.5 truncate text-[0.7rem] text-hint">
          {/* `docNo` ada untuk mutasi ber-dokumen; mutasi manual memang null, dan
              label jenisnya sudah dipakai sebagai judul di atas. */}
          {movement.docNo ? `${movement.docNo} · ` : ""}
          {formatDateTime(movement.createdAt, movement.createdTz)}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <span
          className={cn(
            "tabular text-[0.85rem] font-medium",
            direction === "in" && "text-success-strong",
            direction === "out" && "text-danger-strong",
          )}
        >
          {direction === "in" ? "+" : direction === "out" ? "−" : ""}
          {formatNumber(movement.qty)}
        </span>
        <span className="text-[0.65rem] text-hint">{movement.condition}</span>
      </div>
    </li>
  );
}

/**
 * Paginasi. `metadata.totalPages` dari backend — bukan dihitung dari panjang `content`,
 * yang hanya tahu satu halaman.
 */
function Pagination({ query, metadata }: { query: MovementQuery; metadata: PageMetadata }) {
  if (metadata.totalPages <= 1) return null;
  const current = query.page;

  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="outline" size="sm" asChild={current > 0} disabled={current === 0}>
        {current > 0 ? (
          <Link href={buildMovementsHref(query, { page: current - 1 })} scroll={false}>
            Sebelumnya
          </Link>
        ) : (
          <span>Sebelumnya</span>
        )}
      </Button>
      <span className="tabular text-xs text-muted-foreground">
        Halaman {current + 1} dari {metadata.totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        asChild={current + 1 < metadata.totalPages}
        disabled={current + 1 >= metadata.totalPages}
      >
        {current + 1 < metadata.totalPages ? (
          <Link href={buildMovementsHref(query, { page: current + 1 })} scroll={false}>
            Berikutnya
          </Link>
        ) : (
          <span>Berikutnya</span>
        )}
      </Button>
    </div>
  );
}
