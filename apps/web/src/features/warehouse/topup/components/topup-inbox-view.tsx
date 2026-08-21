"use client";

import { useState } from "react";
import Link from "next/link";
import { Inbox, PackagePlus, XCircle } from "lucide-react";
import type { PageMetadata, TopupRequest, TopupStatus } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";
import { RejectTopupDialog } from "./reject-topup-dialog";
import { labelProduk } from "@/shared/lib/product-label";

const STATUS_LABEL: Record<TopupStatus, string> = {
  PENDING: "Menunggu",
  FULFILLED: "Terpenuhi",
  PARTIALLY_FULFILLED: "Terpenuhi sebagian",
  REJECTED: "Ditolak",
};

const STATUS_TONE: Record<TopupStatus, string> = {
  PENDING: "border-warning-strong/20 bg-warning-soft text-warning-strong",
  FULFILLED: "border-success-strong/20 bg-success-soft text-success-strong",
  PARTIALLY_FULFILLED: "border-primary/20 bg-primary-soft text-primary-strong",
  REJECTED: "border-border bg-muted text-muted-foreground",
};

/**
 * KOTAK MASUK top-up (§6.3) — bukan sekadar daftar.
 *
 * Pekerjaan yang menunggu DIDATANGKAN lewat banner di atas daftar, bukan disembunyikan
 * di tab yang harus diingat sendiri (pola `owner/outlets`). Permintaan yang menggantung
 * berarti sales berdiri di lapangan dengan van menipis.
 *
 * **Dua aksi saja, dan itu disengaja.** Tidak ada "Penuhi": pemenuhan ADALAH penerbitan
 * cargo yang menyebut `topupRequestId`, dan statusnya bergerak sendiri
 * (UC-W-13 Alt-A). Tombol yang mengubah status tanpa memindahkan barang hanya
 * melaporkan kiriman yang sebenarnya masih di gudang.
 */
export function TopupInboxView({
  requests,
  metadata,
  pendingCount,
  canFulfill,
  canCreateCargo,
}: {
  requests: TopupRequest[];
  metadata: PageMetadata;
  /** `null` = gagal dihitung; banner absen, daftar tetap terbaca. */
  pendingCount: number | null;
  canFulfill: boolean;
  canCreateCargo: boolean;
}) {
  const [rejectTarget, setRejectTarget] = useState<TopupRequest | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {pendingCount !== null && pendingCount > 0 ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-lg border border-warning-strong/20 bg-warning-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2.5 text-sm text-warning-strong">
            <Inbox aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="tabular font-semibold">{formatNumber(pendingCount)}</span>{" "}
              permintaan menunggu ditanggapi. Sales tidak bisa menambah muatan sebelum
              cargo dikirim.
            </span>
          </p>
        </div>
      ) : null}

      <p className="text-sm text-muted-foreground">
        <span className="tabular font-medium text-foreground">
          {formatNumber(metadata.totalElements)}
        </span>{" "}
        permintaan
      </p>

      {requests.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Inbox aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Kotak masuk kosong</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Sales mengajukan permintaan top-up dari aplikasi lapangan saat van menipis.
            </p>
          </div>
        </div>
      ) : (
        <ul className="grid gap-2">
          {requests.map((request) => (
            <li key={request.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {request.requestedByUserName ?? "Sales tidak diketahui"}
                  </p>
                  <p className="tabular mt-0.5 text-xs text-muted-foreground">
                    {formatDateTime(request.requestedAt, request.createdTz)}
                    {request.destination ? ` · usul tujuan: ${request.destination}` : ""}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={cn("shrink-0 font-medium", STATUS_TONE[request.status])}
                >
                  {STATUS_LABEL[request.status]}
                </Badge>
              </div>

              <ul className="mt-3 flex flex-col divide-y divide-border border-y border-border">
                {request.items.map((item) => (
                  <li
                    key={item.id ?? item.productId}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="truncate">{labelProduk(item.productName)}</span>
                    <span className="tabular shrink-0 text-muted-foreground">
                      {/* Diminta vs terkirim berdampingan — "terpenuhi sebagian" harus
                          bisa dibaca sebagai ANGKA, bukan hanya sebagai label status. */}
                      {item.fulfilledQty > 0
                        ? `${formatNumber(item.fulfilledQty)} / ${formatNumber(item.qty)}`
                        : formatNumber(item.qty)}{" "}
                      pcs
                    </span>
                  </li>
                ))}
              </ul>

              {request.notes ? (
                <p className="mt-2 text-xs text-muted-foreground">{request.notes}</p>
              ) : null}

              {request.status === "REJECTED" && request.rejectReason ? (
                <p className="mt-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Alasan penolakan:</span>{" "}
                  {request.rejectReason}
                </p>
              ) : null}

              {/* Aksi HANYA pada permintaan yang masih menunggu — sisanya sudah
                  terjawab, dan menawarkan tombol yang pasti ditolak server memaksa
                  pengguna menemukan aturannya lewat pesan error. */}
              {request.status === "PENDING" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {canCreateCargo ? (
                    <Button size="sm" asChild>
                      <Link href={`/warehouse/cargo?new=1&topupRequestId=${request.id}`}>
                        <PackagePlus className="size-4" />
                        Buat cargo
                      </Link>
                    </Button>
                  ) : null}
                  {canFulfill ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRejectTarget(request)}
                    >
                      <XCircle className="size-4" />
                      Tolak
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <RejectTopupDialog
        request={rejectTarget}
        onClose={() => setRejectTarget(null)}
        onDone={() => setRejectTarget(null)}
      />
    </div>
  );
}
