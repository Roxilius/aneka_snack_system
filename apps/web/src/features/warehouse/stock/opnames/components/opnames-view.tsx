"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Plus } from "lucide-react";
import type { PageMetadata, StockLocation, StockOpname, Trip } from "@anekasnack/types";
import { formatDate, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";
import { CONDITION_LABEL } from "@/shared/lib/stock-labels";
import { OpnamePanel } from "./opname-panel";

/**
 * Daftar stock opname (§5.4).
 *
 * Tanpa filter apa pun — `GET /stock/opnames` memang hanya menerima paging, dan filter
 * yang tidak dilayani backend akan diabaikan Spring **diam-diam** lalu menampilkan
 * seluruh data seolah tersaring.
 *
 * Tiap baris menyebut RINGKASAN SELISIHNYA, bukan sekadar tanggal: yang dicari orang saat
 * membuka riwayat opname adalah "opname mana yang menemukan sesuatu", dan daftar yang
 * hanya memajang nomor dokumen memaksa membuka satu per satu untuk mengetahuinya.
 */
export function OpnamesView({
  opnames,
  metadata,
  page,
  locations,
  runningTrips,
  panelOpen,
  canCreate,
}: {
  opnames: StockOpname[];
  metadata: PageMetadata;
  page: number;
  locations: StockLocation[];
  runningTrips: Trip[];
  panelOpen: boolean;
  canCreate: boolean;
}) {
  const router = useRouter();
  const hrefFor = (next: number) =>
    next > 0 ? `/warehouse/stock/opnames?page=${next}` : "/warehouse/stock/opnames";
  const closePanel = () => router.push(hrefFor(page), { scroll: false });

  const nameOf = (id: string) =>
    locations.find((l) => l.id === id)?.name ?? "Lokasi tidak dikenal";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">
            {formatNumber(metadata.totalElements)}
          </span>{" "}
          opname
        </p>
        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={`${hrefFor(page)}${hrefFor(page).includes("?") ? "&" : "?"}new=1`} scroll={false}>
              <Plus className="size-4" />
              Opname<span className="hidden sm:inline"> baru</span>
            </Link>
          </Button>
        ) : null}
      </div>

      {opnames.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <ClipboardCheck aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Belum ada opname</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Opname mencocokkan catatan sistem dengan barang yang benar-benar ada, lalu
              menerbitkan penyesuaian untuk setiap selisih.
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {opnames.map((opname) => (
            <OpnameCard key={opname.id} opname={opname} locationName={nameOf(opname.locationId)} />
          ))}
        </ul>
      )}

      {metadata.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" size="sm" asChild={page > 0} disabled={page === 0}>
            {page > 0 ? (
              <Link href={hrefFor(page - 1)} scroll={false}>
                Sebelumnya
              </Link>
            ) : (
              <span>Sebelumnya</span>
            )}
          </Button>
          <span className="tabular text-xs text-muted-foreground">
            Halaman {page + 1} dari {metadata.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            asChild={page + 1 < metadata.totalPages}
            disabled={page + 1 >= metadata.totalPages}
          >
            {page + 1 < metadata.totalPages ? (
              <Link href={hrefFor(page + 1)} scroll={false}>
                Berikutnya
              </Link>
            ) : (
              <span>Berikutnya</span>
            )}
          </Button>
        </div>
      ) : null}

      <OpnamePanel
        open={panelOpen}
        locations={locations}
        runningTrips={runningTrips}
        onClose={closePanel}
        onSaved={closePanel}
      />
    </div>
  );
}

function OpnameCard({ opname, locationName }: { opname: StockOpname; locationName: string }) {
  const adjustments = opname.items.filter((i) => i.discrepancy !== 0);
  const surplus = adjustments.reduce((s, i) => s + Math.max(0, i.discrepancy), 0);
  const shortage = adjustments.reduce((s, i) => s + Math.max(0, -i.discrepancy), 0);

  return (
    <li className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{locationName}</p>
          <p className="tabular mt-0.5 truncate text-xs text-muted-foreground">
            {opname.docNo} · {formatDate(opname.opnameDate, opname.createdTz)}
          </p>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "shrink-0 font-medium",
            adjustments.length === 0
              ? "border-success-strong/20 bg-success-soft text-success-strong"
              : "border-warning-strong/20 bg-warning-soft text-warning-strong",
          )}
        >
          {adjustments.length === 0 ? "Cocok" : `${adjustments.length} selisih`}
        </Badge>
      </div>

      <p className="tabular mt-2 text-xs text-muted-foreground">
        {formatNumber(opname.items.length)} baris dihitung
        {surplus > 0 ? ` · lebih ${formatNumber(surplus)}` : ""}
        {shortage > 0 ? ` · kurang ${formatNumber(shortage)}` : ""}
      </p>

      {adjustments.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1 border-t border-muted pt-2">
          {adjustments.slice(0, 4).map((item) => (
            <li
              key={`${item.productId}:${item.condition}`}
              className="flex items-center justify-between gap-3 text-xs"
            >
              {/* Nama produk tidak dikirim `StockOpnameResponse` — hanya `productId`.
                  Menebaknya dari daftar produk berarti satu permintaan lagi per kartu;
                  kondisinya yang ditampilkan, sebab itulah yang membedakan baris. */}
              <span className="truncate text-muted-foreground">
                {CONDITION_LABEL[item.condition]} · sistem {formatNumber(item.systemQty)} → fisik{" "}
                {formatNumber(item.actualQty)}
              </span>
              <span
                className={cn(
                  "tabular shrink-0 font-medium",
                  item.discrepancy > 0 ? "text-success-strong" : "text-danger-strong",
                )}
              >
                {item.discrepancy > 0 ? "+" : "−"}
                {formatNumber(Math.abs(item.discrepancy))}
              </span>
            </li>
          ))}
          {adjustments.length > 4 ? (
            <li className="text-xs text-hint">
              dan {formatNumber(adjustments.length - 4)} baris lagi
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}
