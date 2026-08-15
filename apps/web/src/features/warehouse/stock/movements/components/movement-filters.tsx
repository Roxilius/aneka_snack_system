"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { MovementRefType, StockLocation } from "@anekasnack/types";
import { MOVEMENT_REF_TYPES } from "@anekasnack/constants";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/shared/ui/date-picker";
import { REF_TYPE_LABEL } from "@/shared/lib/stock-labels";
import {
  EMPTY_MOVEMENT_QUERY,
  buildMovementsHref,
  hasActiveFilter,
  type MovementQuery,
} from "../params";

/** Nilai sentinel: Select shadcn tidak menerima `value=""` untuk item. */
const ALL = "__all__";

/**
 * Filter daftar mutasi — seluruhnya di URL.
 *
 * Empat filter, semuanya dilayani `StockMovementController.list`. Filter produk sengaja
 * TIDAK ada di sini meski endpoint mendukungnya: pintu masuk "riwayat satu produk" sudah
 * ada dan lebih tepat di `/owner/products/[id]`, dan menambahkan combobox produk kelima
 * di bar ini membuat filter yang paling sering dipakai (tanggal) terdorong ke bawah lipatan.
 */
export function MovementFilters({
  query,
  locations,
}: {
  query: MovementQuery;
  locations: StockLocation[];
}) {
  const router = useRouter();
  const go = (patch: Partial<MovementQuery>) =>
    router.push(buildMovementsHref(query, patch), { scroll: false });

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          <Label htmlFor="f-reftype" className="text-xs">
            Sebab
          </Label>
          <Select
            value={query.refType || ALL}
            onValueChange={(next) =>
              go({ refType: next === ALL ? "" : (next as MovementRefType) })
            }
          >
            <SelectTrigger id="f-reftype" size="sm" className="w-full">
              <SelectValue placeholder="Semua sebab" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua sebab</SelectItem>
              {MOVEMENT_REF_TYPES.map((refType) => (
                <SelectItem key={refType} value={refType}>
                  {REF_TYPE_LABEL[refType]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-from" className="text-xs">
            Dari tanggal
          </Label>
          {/* `max` menutup rentang terbalik di kalendernya; `parseMovementQuery` tetap
              menjaganya karena URL bisa diketik langsung. */}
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
            Sampai tanggal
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
          href={buildMovementsHref(EMPTY_MOVEMENT_QUERY)}
          scroll={false}
          className="flex w-fit items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
        >
          <X className="size-3.5" />
          Hapus filter
        </Link>
      ) : null}
    </div>
  );
}
