"use client";

import { useState } from "react";
import Link from "next/link";
import { History, Info } from "lucide-react";
import type { AuditLog, AuditLogPage, PageMetadata } from "@anekasnack/types";
import { formatDateTime } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildAuditLogsHref, hasActiveFilter, type AuditLogQuery } from "../params";
import { ACTION_LABEL, actorLabel, entityLabel, retentionNotice } from "../selectors";
import { AuditLogDetailDialog } from "./audit-log-detail-dialog";

/**
 * Aksi yang MENGHILANGKAN data ditandai lebih keras daripada yang mengubahnya.
 *
 * Nada LUNAK (`danger`, bukan `destructive`) — ini label keadaan yang muncul berulang di
 * dalam daftar, dan nada pekat membuat kolomnya terbaca sebagai deretan tombol.
 */
const ACTION_TONE: Record<AuditLog["action"], "success" | "warning" | "danger"> = {
  CREATE: "success",
  UPDATE: "warning",
  DELETE: "danger",
  APPROVE: "success",
  REJECT: "danger",
};

export function AuditLogsView({
  page,
  query,
}: {
  page: AuditLogPage;
  query: AuditLogQuery;
}) {
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const notice = retentionNotice(query.dateFrom, page.retention);

  return (
    <div className="flex flex-col gap-3">
      {/*
       * Kebijakan retensi SELALU disebut, bukan hanya saat rentangnya melewati batas:
       * owner yang tahu batasnya sebelum memilih tanggal tidak perlu menyimpulkan apa pun
       * dari daftar yang kosong.
       */}
      <p
        className={
          notice
            ? "flex items-start gap-2 rounded-md border border-border bg-warning-soft px-3 py-2 text-sm"
            : "flex items-center gap-2 text-xs text-muted-foreground"
        }
        role={notice ? "status" : undefined}
      >
        <Info className="mt-0.5 size-4 shrink-0" />
        {notice ??
          `Jejak audit disimpan ${page.retention.retentionMonths} bulan terakhir.`}
      </p>

      {page.content.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card p-8 text-center">
          <History className="size-8 text-muted-foreground" />
          {/*
           * Dua keadaan kosong yang BERBEDA. Menyamakannya membuat saringan yang terlalu
           * sempit terbaca sebagai "tidak pernah ada yang mengubah apa pun" — kesimpulan
           * yang persis terbalik dari yang dicari orang saat membuka layar ini.
           */}
          <p className="text-sm font-medium">
            {hasActiveFilter(query)
              ? "Tidak ada perubahan yang cocok dengan saringan ini"
              : "Belum ada perubahan tercatat"}
          </p>
          <p className="text-xs text-muted-foreground">
            {hasActiveFilter(query)
              ? "Longgarkan saringan atau perlebar rentang tanggalnya."
              : "Perubahan pada outlet, harga, produk, pengguna, kuitansi, dan pengaturan akan muncul di sini."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">Waktu</th>
                <th className="px-3 py-2 font-medium">Pelaku</th>
                <th className="px-3 py-2 font-medium">Aksi</th>
                <th className="px-3 py-2 font-medium">Data</th>
                <th className="px-3 py-2 font-medium">Ringkasan</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {page.content.map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {formatDateTime(row.createdAt)}
                  </td>
                  <td className="px-3 py-2">{actorLabel(row)}</td>
                  <td className="px-3 py-2">
                    <Badge variant={ACTION_TONE[row.action]}>
                      {ACTION_LABEL[row.action]}
                    </Badge>
                  </td>
                  <td className="px-3 py-2">{entityLabel(row.entityType)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{row.summary ?? "—"}</td>
                  <td className="px-3 py-2 text-right">
                    <Button variant="outline" size="sm" onClick={() => setSelected(row)}>
                      Detail
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination metadata={page.metadata} query={query} />

      <AuditLogDetailDialog row={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

/**
 * Paginasi. `metadata.totalPages` dari backend — bukan dihitung dari panjang `content`,
 * yang hanya tahu satu halaman.
 */
function Pagination({
  metadata,
  query,
}: {
  metadata: PageMetadata;
  query: AuditLogQuery;
}) {
  if (metadata.totalPages <= 1) return null;
  const current = metadata.page;

  return (
    <nav
      aria-label="Navigasi halaman audit log"
      className="flex items-center justify-between gap-2"
    >
      <span className="text-xs text-muted-foreground">
        Halaman {current + 1} dari {metadata.totalPages} · {metadata.totalElements} catatan
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" asChild={!metadata.first} disabled={metadata.first}>
          {metadata.first ? (
            <span>Sebelumnya</span>
          ) : (
            <Link href={buildAuditLogsHref(query, { page: current - 1 })} scroll={false}>
              Sebelumnya
            </Link>
          )}
        </Button>
        <Button variant="outline" size="sm" asChild={!metadata.last} disabled={metadata.last}>
          {metadata.last ? (
            <span>Berikutnya</span>
          ) : (
            <Link href={buildAuditLogsHref(query, { page: current + 1 })} scroll={false}>
              Berikutnya
            </Link>
          )}
        </Button>
      </div>
    </nav>
  );
}
