import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Outlet, OutletStatus } from "@anekasnack/types";
import { Badge } from "@/components/ui/badge";

/**
 * Kepala halaman detail outlet: remah roti, nama, kode, lokasi, status, aksi.
 *
 * Dirender SEGERA — di luar Suspense — supaya pengguna langsung tahu ia berada di
 * outlet yang benar sementara kartu-kartu di bawahnya masih dimuat (pola
 * `product-detail-header.tsx`).
 */
export function OutletDetailHeader({
  outlet,
  actionsSlot,
}: {
  outlet: Outlet;
  /** Tombol Ubah/⋮ — komponen KLIEN, dirakit pemanggil. */
  actionsSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Remah roti" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/owner/outlets" className="underline-offset-4 hover:text-foreground hover:underline">
          Outlet
        </Link>
        <ChevronRight aria-hidden className="size-3.5" />
        <span className="truncate text-foreground">{outlet.name}</span>
      </nav>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-xl font-semibold sm:text-2xl">{outlet.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {/* Kode boleh KOSONG secara desain — outlet buatan sales belum punya. */}
            {outlet.code?.trim() ? (
              <Badge variant="secondary" className="tabular">
                {outlet.code}
              </Badge>
            ) : null}
            <span className="truncate text-sm text-muted-foreground">
              {outlet.city} · {outlet.provinceName ?? "—"}
            </span>
            <StatusBadge status={outlet.status} />
          </div>
        </div>

        {actionsSlot ? <div className="shrink-0">{actionsSlot}</div> : null}
      </div>
    </div>
  );
}

const STATUS_LABEL: Record<OutletStatus, string> = {
  PENDING_APPROVAL: "Menunggu",
  ACTIVE: "Aktif",
  INACTIVE: "Nonaktif",
};

const STATUS_VARIANT = {
  PENDING_APPROVAL: "warning",
  ACTIVE: "success",
  INACTIVE: "muted",
} as const;

function StatusBadge({ status }: { status: OutletStatus }) {
  return (
    <Badge variant={STATUS_VARIANT[status]}>
      <span
        aria-hidden
        className="mr-1 inline-block size-1.5 rounded-full bg-current opacity-70 align-middle"
      />
      {STATUS_LABEL[status]}
    </Badge>
  );
}
