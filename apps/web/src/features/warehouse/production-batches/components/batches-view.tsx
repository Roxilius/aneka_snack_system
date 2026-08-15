"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Factory, Plus, X } from "lucide-react";
import type { PageMetadata, ProductionBatch, StockLocation } from "@anekasnack/types";
import { formatDate, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/shared/ui/date-picker";
import {
  EMPTY_BATCH_QUERY,
  buildBatchesHref,
  hasActiveFilter,
  type BatchQuery,
} from "../params";
import { BatchPanel } from "./batch-panel";

/**
 * Daftar batch produksi (§5.1).
 *
 * Nama produk TIDAK dikirim `ProductionBatchResponse` — hanya `productId`. Melengkapinya
 * menuntut satu permintaan lagi per halaman, dan yang dicari orang di layar ini adalah
 * kode batch beserta tanggalnya (itulah yang tertempel di fisik barang), bukan nama
 * produk yang sudah tersirat dari kode batchnya. Filter per produk tetap tersedia lewat
 * `/owner/products/[id]`, yang memang punya nama produknya.
 */
export function BatchesView({
  batches,
  metadata,
  query,
  warehouses,
  panelOpen,
  canCreate,
}: {
  batches: ProductionBatch[];
  metadata: PageMetadata;
  query: BatchQuery;
  warehouses: StockLocation[];
  panelOpen: boolean;
  canCreate: boolean;
}) {
  const router = useRouter();
  const baseHref = buildBatchesHref(query, { page: query.page });
  const closePanel = () => router.push(baseHref, { scroll: false });
  const go = (patch: Partial<BatchQuery>) =>
    router.push(buildBatchesHref(query, patch), { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">
            {formatNumber(metadata.totalElements)}
          </span>{" "}
          batch
        </p>
        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link
              href={`${baseHref}${baseHref.includes("?") ? "&" : "?"}new=1`}
              scroll={false}
            >
              <Plus className="size-4" />
              Catat<span className="hidden sm:inline"> batch</span>
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-from" className="text-xs">
              Diproduksi dari
            </Label>
            <DatePicker
              id="f-from"
              value={query.dateFrom}
              max={query.dateTo || undefined}
              onChange={(next) => go({ dateFrom: next })}
              placeholder="Semua tanggal"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-to" className="text-xs">
              Sampai
            </Label>
            <DatePicker
              id="f-to"
              value={query.dateTo}
              min={query.dateFrom || undefined}
              onChange={(next) => go({ dateTo: next })}
              placeholder="Semua tanggal"
            />
          </div>
        </div>
        {hasActiveFilter(query) ? (
          <Link
            href={buildBatchesHref(EMPTY_BATCH_QUERY)}
            scroll={false}
            className="flex w-fit items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
          >
            <X className="size-3.5" />
            Hapus filter
          </Link>
        ) : null}
      </div>

      {batches.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Factory aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Belum ada batch produksi</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Setiap batch menambah stok baik di gudang, dan kode batchnya yang dicocokkan
              ke fisik barang.
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
          {batches.map((batch) => (
            <BatchRow key={batch.id} batch={batch} />
          ))}
        </ul>
      )}

      <Pagination query={query} metadata={metadata} />

      <BatchPanel
        open={panelOpen}
        warehouses={warehouses}
        onClose={closePanel}
        onSaved={closePanel}
      />
    </div>
  );
}

function BatchRow({ batch }: { batch: ProductionBatch }) {
  /**
   * Kedaluwarsa yang sudah lewat ditandai. Dibandingkan sebagai STRING `YYYY-MM-DD`
   * terhadap tanggal hari ini di zona dokumennya — bukan lewat `new Date()`, yang pada
   * tanggal polos menggeser sehari di zona tertentu.
   */
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const expired = Boolean(batch.expiryDate && batch.expiryDate < todayIso);

  return (
    <li className="flex items-start gap-3 border-b border-muted px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[0.85rem] font-medium">
          {batch.batchCode ?? "Tanpa kode batch"}
          {expired ? (
            <Badge
              variant="outline"
              className="shrink-0 border-danger/30 bg-danger-soft text-[0.65rem] font-normal text-danger-strong"
            >
              Kedaluwarsa
            </Badge>
          ) : null}
        </p>
        <p className="tabular mt-0.5 truncate text-xs text-muted-foreground">
          {batch.docNo}
          {batch.productionDate ? ` · ${formatDate(batch.productionDate, batch.createdTz)}` : ""}
        </p>
        <p className="tabular mt-0.5 text-[0.7rem] text-hint">
          {batch.expiryDate
            ? `Kedaluwarsa ${formatDate(batch.expiryDate, batch.createdTz)}`
            : "Tanpa batas kedaluwarsa"}
        </p>
      </div>

      <span className="tabular shrink-0 text-[0.85rem] font-medium text-success-strong">
        +{formatNumber(batch.qty)}
      </span>
    </li>
  );
}

function Pagination({ query, metadata }: { query: BatchQuery; metadata: PageMetadata }) {
  if (metadata.totalPages <= 1) return null;
  const current = query.page;

  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="outline" size="sm" asChild={current > 0} disabled={current === 0}>
        {current > 0 ? (
          <Link href={buildBatchesHref(query, { page: current - 1 })} scroll={false}>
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
          <Link href={buildBatchesHref(query, { page: current + 1 })} scroll={false}>
            Berikutnya
          </Link>
        ) : (
          <span>Berikutnya</span>
        )}
      </Button>
    </div>
  );
}
