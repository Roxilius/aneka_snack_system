"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { FocReason } from "@anekasnack/types";
import { FOC_REASONS } from "@anekasnack/constants";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/shared/ui/date-picker";
import { FOC_REASON_LABEL } from "@/shared/lib/foc-labels";
import { buildReportsHref, hasNonDefaultFocFilter, type FocQuery } from "../params";

/** Nilai sentinel: Select shadcn tidak menerima `value=""` untuk item. */
const ALL = "__all__";

/**
 * Filter laporan FOC — seluruhnya di URL.
 *
 * Ketiganya dilayani `GET /foc-transactions`. Filter outlet & trip sengaja TIDAK ada di
 * sini meski endpoint mendukungnya: keduanya sudah punya pintu masuknya sendiri (detail
 * outlet, detail kunjungan), dan laporan periode yang juga dilingkupi satu trip menjawab
 * pertanyaan yang berbeda dari yang ditanyakan di layar ini.
 */
export function FocFilters({ query }: { query: FocQuery }) {
  const router = useRouter();
  const go = (patch: Partial<FocQuery>) =>
    router.push(buildReportsHref(query, patch), { scroll: false });

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="foc-from" className="text-xs">
            Dari tanggal
          </Label>
          {/* `max` menutup rentang terbalik di kalendernya; `parseFocQuery` tetap
              menjaganya karena URL bisa diketik langsung. */}
          <DatePicker
            id="foc-from"
            value={query.dateFrom}
            max={query.dateTo || undefined}
            onChange={(next) => go({ dateFrom: next })}
            placeholder="Semua tanggal"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="foc-to" className="text-xs">
            Sampai tanggal
          </Label>
          <DatePicker
            id="foc-to"
            value={query.dateTo}
            min={query.dateFrom || undefined}
            onChange={(next) => go({ dateTo: next })}
            placeholder="Semua tanggal"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="foc-reason" className="text-xs">
            Alasan
          </Label>
          <Select
            value={query.reason || ALL}
            onValueChange={(next) => go({ reason: next === ALL ? "" : (next as FocReason) })}
          >
            <SelectTrigger id="foc-reason" size="sm" className="w-full">
              <SelectValue placeholder="Semua alasan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua alasan</SelectItem>
              {FOC_REASONS.map((reason) => (
                <SelectItem key={reason} value={reason}>
                  {FOC_REASON_LABEL[reason]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {hasNonDefaultFocFilter(query) ? (
        // Kembali ke URL POLOS, bukan ke periode baku yang ditulis eksplisit: baku
        // bergerak mengikuti hari, dan menuliskannya membekukan laporan pada hari
        // tombol ini dirender.
        <Link
          href="/owner/reports"
          scroll={false}
          className="flex w-fit items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
        >
          <X className="size-3.5" />
          Setel ulang ke 30 hari terakhir
        </Link>
      ) : null}
    </div>
  );
}
