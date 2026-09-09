"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import type { AuditLog, AuditLogDetail } from "@anekasnack/types";
import { formatDateTime } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/shared/lib/cn";
import { loadAuditLogDetailAction } from "../actions";
import { ACTION_LABEL, actorLabel, diffRows, entityLabel } from "../selectors";

/**
 * Nilai sebelum & sesudah berdampingan (FR-AUDIT-03).
 *
 * Isinya dimuat lewat endpoint KEDUA saat dialog dibuka, bukan ikut di daftar: dua kolom
 * JSONB pada setiap baris setiap halaman adalah muatan yang hanya dibaca kalau ada yang
 * mengklik salah satunya.
 */
export function AuditLogDetailDialog({
  row,
  onClose,
}: {
  row: AuditLog | null;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<AuditLogDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const id = row?.id ?? null;

  useEffect(() => {
    if (!id) return;
    /*
     * Kosongkan LEBIH DULU. Tanpa ini, membuka baris kedua akan memajang before/after
     * milik baris pertama selama pemuatan — dan tidak ada apa pun di layar yang
     * memberitahu bahwa yang terbaca adalah milik baris lain.
     */
    setDetail(null);
    setError(null);
    startTransition(async () => {
      const res = await loadAuditLogDetailAction(id);
      if (res.ok) setDetail(res.detail);
      else setError(res.error);
    });
  }, [id]);

  if (!row) return null;

  const rows = diffRows(detail?.before ?? null, detail?.after ?? null);
  const isCreate = row.action === "CREATE";
  const isDelete = row.action === "DELETE";

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {entityLabel(row.entityType)} · {ACTION_LABEL[row.action]}
          </DialogTitle>
          <DialogDescription>
            {actorLabel(row)} — {formatDateTime(row.createdAt)}
          </DialogDescription>
        </DialogHeader>

        {row.summary ? (
          <p className="rounded-md bg-muted px-3 py-2 text-sm">{row.summary}</p>
        ) : null}

        {pending ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        ) : null}

        {/* Dialog TIDAK ditutup saat gagal: menutupnya membuang konteks barisnya dan
            memaksa owner mencarinya lagi di daftar untuk sekadar mencoba ulang. */}
        {error ? (
          <div role="alert" className="flex flex-col gap-2 rounded-md border border-border p-3">
            <p className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="size-4" />
              {error}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() =>
                startTransition(async () => {
                  setError(null);
                  const res = await loadAuditLogDetailAction(row.id);
                  if (res.ok) setDetail(res.detail);
                  else setError(res.error);
                })
              }
            >
              <Loader2 className="size-4" />
              Coba lagi
            </Button>
          </div>
        ) : null}

        {detail && !pending ? (
          <>
            {rows.length === 0 ? (
              /*
               * before & after sama-sama kosong. Bukan kerusakan: reset password sengaja
               * tidak mencatat nilainya, sebab yang berubah adalah satu-satunya field yang
               * tak boleh muncul di layar ini. Dikatakan, bukan dibiarkan sebagai dialog
               * kosong yang terbaca sebagai gagal muat.
               */
              <p className="text-sm text-muted-foreground">
                Perubahan ini tidak menyimpan nilai sebelum/sesudah — isinya tidak layak
                dicatat. Ringkasan di atas yang menjelaskan apa yang terjadi.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Field</th>
                      <th className="py-2 pr-3 font-medium">
                        {isCreate ? "Sebelum — data baru dibuat" : "Sebelum"}
                      </th>
                      <th className="py-2 font-medium">
                        {isDelete ? "Sesudah — data dihapus" : "Sesudah"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((diff) => (
                      <tr
                        key={diff.key}
                        className={cn(
                          "border-b border-border/60 align-top",
                          diff.changed && "bg-warning-soft",
                        )}
                      >
                        <td className="py-2 pr-3 font-medium">{diff.key}</td>
                        <td className="py-2 pr-3 whitespace-pre-wrap break-words">
                          {diff.before ?? "—"}
                        </td>
                        <td className="py-2 whitespace-pre-wrap break-words">
                          {diff.after ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <div>
                <dt className="font-medium">Alamat IP</dt>
                <dd>{detail.ipAddress ?? "—"}</dd>
              </div>
              <div>
                <dt className="font-medium">Perangkat</dt>
                <dd className="break-words">{detail.userAgent ?? "—"}</dd>
              </div>
            </dl>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
