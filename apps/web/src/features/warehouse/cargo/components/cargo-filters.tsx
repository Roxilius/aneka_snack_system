"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { CargoStatus } from "@anekasnack/types";
import { CARGO_STATUSES } from "@anekasnack/constants";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EMPTY_CARGO_QUERY, buildCargoHref, hasActiveFilter, type CargoQuery } from "../params";
import { STATUS_LABEL } from "../selectors";

/** Nilai sentinel: Select shadcn tidak menerima `value=""` untuk item. */
const ALL = "__all__";

/**
 * Penyaring daftar kiriman — satu-satunya yang dilayani `CargoController.list` selain
 * `tripId`.
 *
 * Yang paling dicari gudang di layar ini adalah kiriman `PICKED_UP` yang berselisih; itu
 * bukan filter tersendiri karena backend tak melayaninya (dan menyaringnya di klien hanya
 * akan menyaring SATU halaman). Yang bisa diperkecil di sisi server hanyalah statusnya,
 * dan penandanya menemukan sisanya tanpa membuka kiriman satu per satu.
 */
export function CargoFilters({ query }: { query: CargoQuery }) {
  const router = useRouter();

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3">
      <div className="flex min-w-[12rem] flex-col gap-1.5">
        <Label htmlFor="f-cargo-status" className="text-xs">
          Status
        </Label>
        <Select
          value={query.status || ALL}
          onValueChange={(next) =>
            router.push(
              buildCargoHref(query, { status: next === ALL ? "" : (next as CargoStatus) }),
              { scroll: false },
            )
          }
        >
          <SelectTrigger id="f-cargo-status" size="sm" className="w-full">
            <SelectValue placeholder="Semua status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Semua status</SelectItem>
            {CARGO_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {STATUS_LABEL[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {hasActiveFilter(query) ? (
        <Link
          href={buildCargoHref(EMPTY_CARGO_QUERY)}
          scroll={false}
          className="flex h-8 items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
        >
          <X className="size-3.5" />
          Hapus filter
        </Link>
      ) : null}
    </div>
  );
}
