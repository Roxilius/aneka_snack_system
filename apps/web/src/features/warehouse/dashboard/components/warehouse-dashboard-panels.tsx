import Link from "next/link";
import { AlertTriangle, ChevronRight } from "lucide-react";
import type { WarehouseDashboard, WarehouseRecentMovement } from "@anekasnack/types";
import { formatNumber, formatTime } from "@anekasnack/format";
import { cn } from "@/shared/lib/cn";
import { MOVEMENT_TYPE_LABEL, REF_TYPE_LABEL, movementDirection } from "@/shared/lib/stock-labels";

type LowStockItem = WarehouseDashboard["lowStockItems"][number];

/**
 * Stok menipis. Isinya IDENTIK dengan `GET /stock/balances/low-stock` (§5.3) — backend
 * mendelegasikan ke jalur yang sama, jadi dua layar tidak akan pernah berbeda daftar.
 *
 * Dipotong 5 baris oleh backend. Berbeda dari §14.1, §14.2 **tidak mengirim
 * `lowStockCount`**, jadi layar ini tidak bisa menyebut "3 dari 11" — dan tidak boleh
 * mengarang totalnya dari panjang array yang sudah terpotong. Yang jujur: tautan ke
 * daftar penuh.
 */
export function LowStockCard({ items }: { items: LowStockItem[] }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3.5">
        <AlertTriangle className="size-4 shrink-0 text-warning" />
        <h2 className="font-display text-sm font-semibold">Stok Menipis</h2>
        <Link
          href="/warehouse/stock/balances"
          className="ml-auto flex shrink-0 items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
        >
          Saldo stok
          <ChevronRight className="size-3.5" />
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-hint">Semua stok di atas ambang</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((it) => (
            <li
              key={it.productId}
              className="flex items-center justify-between gap-3 border-b border-muted px-4 py-3 last:border-b-0"
            >
              <span className="truncate text-[0.8rem] font-medium">{it.name}</span>
              {/* Merah hanya untuk yang di bawah SETENGAH ambang — kalau semua baris
                  merah, tidak ada yang menonjol dan warnanya berhenti berarti. */}
              <span
                className={cn(
                  "tabular shrink-0 text-xs",
                  it.qty * 2 <= it.threshold ? "text-danger" : "text-warning-strong",
                )}
              >
                {formatNumber(it.qty)} / {formatNumber(it.threshold)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Sepuluh mutasi terakhir — "apa yang barusan terjadi di gudang".
 *
 * Bentuknya RAMPING (§14.2): tanpa lokasi asal/tujuan, tanpa kondisi, tanpa `docNo`.
 * Karena itu keterangannya jatuh ke label jenis dokumen dan arahnya dibaca dari
 * `movementType` saja — lihat `movementDirection`, termasuk kenapa `ADJUSTMENT` sengaja
 * tidak diberi tanda.
 *
 * Jamnya memakai `createdTz` masing-masing baris, bukan WIB seragam: stok berpindah di
 * mana saja, dan mutasi yang dicatat di Makassar harus terbaca "14.05 WITA".
 */
export function RecentMovementsCard({ movements }: { movements: WarehouseRecentMovement[] }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5">
        <h2 className="font-display text-sm font-semibold">Mutasi Terakhir</h2>
        <Link
          href="/warehouse/stock/movements"
          className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
        >
          Semua mutasi
          <ChevronRight className="size-3.5" />
        </Link>
      </div>
      {movements.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-hint">Belum ada pergerakan stok</p>
      ) : (
        <ul className="flex flex-col">
          {movements.map((m) => (
            <MovementRow key={m.id} movement={m} />
          ))}
        </ul>
      )}
    </section>
  );
}

function MovementRow({ movement }: { movement: WarehouseRecentMovement }) {
  const direction = movementDirection(movement.movementType);

  return (
    <li className="flex items-center gap-3 border-b border-muted px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.8rem] font-medium">{movement.productName}</p>
        <p className="mt-0.5 truncate text-[0.7rem] text-hint">
          {MOVEMENT_TYPE_LABEL[movement.movementType]} · {REF_TYPE_LABEL[movement.refType]}
        </p>
      </div>
      <span className="tabular shrink-0 text-[0.7rem] text-hint">
        {formatTime(movement.createdAt, movement.createdTz)}
      </span>
      <span
        className={cn(
          "tabular w-16 shrink-0 text-right text-[0.8rem] font-medium",
          direction === "in" && "text-success-strong",
          direction === "out" && "text-danger-strong",
        )}
      >
        {direction === "in" ? "+" : direction === "out" ? "−" : ""}
        {formatNumber(movement.qty)}
      </span>
    </li>
  );
}
