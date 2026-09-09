"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { AuditAction } from "@anekasnack/types";
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from "@anekasnack/constants";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox } from "@/shared/ui/combobox";
import { DatePicker } from "@/shared/ui/date-picker";
import { searchAuditUsersAction } from "../actions";
import {
  EMPTY_AUDIT_LOG_QUERY,
  buildAuditLogsHref,
  hasActiveFilter,
  type AuditLogQuery,
} from "../params";
import { ACTION_LABEL, entityLabel } from "../selectors";

/** Nilai sentinel: Select shadcn tidak menerima `value=""` untuk item. */
const ALL = "__all__";

/**
 * Filter audit log — seluruhnya di URL (FR-AUDIT-02).
 *
 * Keempatnya PERSIS yang dilayani `AuditLogController.list`. Pilihan entitas diambil dari
 * katalog klien, dan itu satu-satunya tempat katalog itu dipakai untuk MEMBATASI: kalau
 * backend menulis entitas yang belum ada di sini, barisnya tetap tampil di daftar dan
 * tetap bisa disaring lewat URL — yang belum ada hanyalah pilihannya di dropdown.
 */
export function AuditLogFilters({
  query,
  selectedUser,
}: {
  query: AuditLogQuery;
  selectedUser?: { value: string; label: string };
}) {
  const router = useRouter();
  const go = (patch: Partial<AuditLogQuery>) =>
    router.push(buildAuditLogsHref(query, patch), { scroll: false });

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-entity" className="text-xs">
            Data
          </Label>
          <Select
            value={query.entityType || ALL}
            onValueChange={(next) => go({ entityType: next === ALL ? "" : next })}
          >
            <SelectTrigger id="f-entity" size="sm" className="w-full">
              <SelectValue placeholder="Semua data" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua data</SelectItem>
              {AUDIT_ENTITY_TYPES.map((entityType) => (
                <SelectItem key={entityType} value={entityType}>
                  {entityLabel(entityType)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-action" className="text-xs">
            Aksi
          </Label>
          <Select
            value={query.action || ALL}
            onValueChange={(next) =>
              go({ action: next === ALL ? "" : (next as AuditAction) })
            }
          >
            <SelectTrigger id="f-action" size="sm" className="w-full">
              <SelectValue placeholder="Semua aksi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Semua aksi</SelectItem>
              {AUDIT_ACTIONS.map((action) => (
                <SelectItem key={action} value={action}>
                  {ACTION_LABEL[action]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-user" className="text-xs">
            Pelaku
          </Label>
          <Combobox
            id="f-user"
            value={query.userId}
            selected={selectedUser}
            fetcher={searchAuditUsersAction}
            onChange={(option) => go({ userId: option?.value ?? "" })}
            placeholder="Semua pelaku"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-from" className="text-xs">
            Dari tanggal
          </Label>
          {/* `max` menutup rentang terbalik di kalendernya; `parseAuditLogQuery` tetap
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
          href={buildAuditLogsHref(EMPTY_AUDIT_LOG_QUERY)}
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
