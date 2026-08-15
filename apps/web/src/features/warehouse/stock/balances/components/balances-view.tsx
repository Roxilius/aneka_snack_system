"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Boxes, X } from "lucide-react";
import type { PageMetadata, StockBalance, StockCondition, StockLocation } from "@anekasnack/types";
import { STOCK_CONDITIONS } from "@anekasnack/constants";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/shared/lib/cn";
import {
  EMPTY_BALANCE_QUERY,
  buildBalancesHref,
  hasActiveFilter,
  type BalanceQuery,
} from "../params";
import type { LowStockItem } from "../api/views";

/** Nilai sentinel: Select shadcn tidak menerima `value=""` untuk item. */
const ALL = "__all__";

const CONDITION_LABEL: Record<StockCondition, string> = {
  GOOD: "Baik",
  OBBF: "OBBF",
  SPOILED: "Rusak",
};

const CONDITION_TONE: Record<StockCondition, string> = {
  GOOD: "border-success-strong/20 bg-success-soft text-success-strong",
  OBBF: "border-warning-strong/20 bg-warning-soft text-warning-strong",
  SPOILED: "border-danger/30 bg-danger-soft text-danger-strong",
};

/**
 * Saldo stok per (produk, lokasi, kondisi) — §5.3.
 *
 * BACA-SAJA, dan itu disengaja: saldo tidak pernah diubah langsung, ia AKIBAT dari batch
 * produksi, muat van, penjualan, opname, dan mutasi manual. Tombol "ubah saldo" di sini
 * akan menjadi jalur mutasi kedua yang melewati `StockMovementService`.
 *
 * Banner stok menipis didatangkan ke ATAS daftar (pola `/owner/outlets` dan dashboard
 * gudang): daftar saldo diurut backend, bukan menurut kegentingan, sehingga produk yang
 * hampir habis bisa terkubur di halaman ketiga justru saat ia paling perlu dilihat.
 */
export function BalancesView({
  balances,
  metadata,
  query,
  locations,
  lowStock,
}: {
  balances: StockBalance[];
  metadata: PageMetadata;
  query: BalanceQuery;
  locations: StockLocation[];
  /** `null` = gagal dimuat; array kosong = semua di atas ambang. */
  lowStock: LowStockItem[] | null;
}) {
  const router = useRouter();
  const go = (patch: Partial<BalanceQuery>) =>
    router.push(buildBalancesHref(query, patch), { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <LowStockBanner items={lowStock} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">
            {formatNumber(metadata.totalElements)}
          </span>{" "}
          baris saldo
        </p>
        <p className="text-xs text-hint">
          Saldo berubah lewat batch, mutasi, dan opname — bukan diubah di sini.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-location" className="text-xs">
              Lokasi
            </Label>
            <Select
              value={query.locationId || ALL}
              onValueChange={(next) => go({ locationId: next === ALL ? "" : next })}
            >
              <SelectTrigger id="f-location" size="sm" className="w-full">
                <SelectValue placeholder="Semua lokasi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua lokasi</SelectItem>
                {locations.map((location) => (
                  <SelectItem key={location.id} value={location.id}>
                    {location.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-condition" className="text-xs">
              Kondisi
            </Label>
            <Select
              value={query.condition || ALL}
              onValueChange={(next) =>
                go({ condition: next === ALL ? "" : (next as StockCondition) })
              }
            >
              <SelectTrigger id="f-condition" size="sm" className="w-full">
                <SelectValue placeholder="Semua kondisi" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua kondisi</SelectItem>
                {STOCK_CONDITIONS.map((condition) => (
                  <SelectItem key={condition} value={condition}>
                    {CONDITION_LABEL[condition]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasActiveFilter(query) ? (
          <Link
            href={buildBalancesHref(EMPTY_BALANCE_QUERY)}
            scroll={false}
            className="flex w-fit items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
          >
            <X className="size-3.5" />
            Hapus filter
          </Link>
        ) : null}
      </div>

      {balances.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Boxes aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Tidak ada saldo</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Stok muncul di sini setelah batch produksi dicatat atau barang dipindahkan
              ke lokasi ini.
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
          {balances.map((balance) => (
            <li
              key={`${balance.productId}:${balance.locationId}:${balance.condition}`}
              className="flex items-start gap-3 border-b border-muted px-4 py-3 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.85rem] font-medium">
                  {balance.productName ?? "Produk tidak dikenal"}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {balance.locationName ?? "Lokasi tidak dikenal"}
                </p>
                {balance.lastMovementAt ? (
                  <p className="tabular mt-0.5 text-[0.7rem] text-hint">
                    Terakhir bergerak {formatDateTime(balance.lastMovementAt)}
                  </p>
                ) : null}
              </div>

              <Badge
                variant="outline"
                className={cn("shrink-0 text-[0.65rem] font-normal", CONDITION_TONE[balance.condition])}
              >
                {CONDITION_LABEL[balance.condition]}
              </Badge>

              {/* Saldo MINUS mungkin terjadi sebelum opname mengoreksinya — ditandai,
                  bukan disembunyikan: itu justru baris yang paling perlu ditindak. */}
              <span
                className={cn(
                  "tabular w-16 shrink-0 text-right text-[0.85rem] font-medium",
                  balance.qty < 0 && "text-danger-strong",
                )}
              >
                {formatNumber(balance.qty)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Pagination query={query} metadata={metadata} />
    </div>
  );
}

/**
 * Stok menipis — qty `GOOD` di lokasi WAREHOUSE di bawah ambang (§5.3).
 *
 * Tiga keadaan dibedakan: gagal dimuat (`null`) tetap MENGAKU tidak tahu alih-alih diam,
 * kosong berarti semua di atas ambang, dan berisi menampilkan barisnya. Banner yang diam
 * saat gagal berbunyi persis seperti banner yang diam karena tidak ada masalah.
 */
function LowStockBanner({ items }: { items: LowStockItem[] | null }) {
  if (items === null) {
    return (
      <p
        role="alert"
        className="rounded-lg border border-border bg-card px-3 py-2.5 text-xs text-muted-foreground"
      >
        Daftar stok menipis tidak bisa dimuat.
      </p>
    );
  }
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-warning-soft bg-warning-soft/40 p-3 sm:p-4">
      <h2 className="flex items-center gap-2 text-[0.8rem] font-semibold text-warning-strong">
        <AlertTriangle className="size-4 shrink-0" />
        {formatNumber(items.length)} produk di bawah ambang
      </h2>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.productId} className="flex items-center justify-between gap-3 text-[0.8rem]">
            <span className="truncate">{item.name}</span>
            <span
              className={cn(
                "tabular shrink-0 font-medium",
                item.qty * 2 <= item.threshold ? "text-danger" : "text-warning-strong",
              )}
            >
              {formatNumber(item.qty)} / {formatNumber(item.threshold)}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-[0.7rem] text-muted-foreground">
        Dihitung dari stok baik di gudang saja — barang yang sudah di van tidak menutupi
        gudang yang kosong.
      </p>
    </section>
  );
}

function Pagination({ query, metadata }: { query: BalanceQuery; metadata: PageMetadata }) {
  if (metadata.totalPages <= 1) return null;
  const current = query.page;

  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="outline" size="sm" asChild={current > 0} disabled={current === 0}>
        {current > 0 ? (
          <Link href={buildBalancesHref(query, { page: current - 1 })} scroll={false}>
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
          <Link href={buildBalancesHref(query, { page: current + 1 })} scroll={false}>
            Berikutnya
          </Link>
        ) : (
          <span>Berikutnya</span>
        )}
      </Button>
    </div>
  );
}
