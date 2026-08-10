"use client";

import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { formatNumber } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import { buildOutletsHref, type OutletQuery } from "../params";

/**
 * Banner antrean persetujuan — DI ATAS daftar, bukan halaman terpisah.
 *
 * Halaman terpisah menuntut owner pergi memeriksa, dan yang harus diingat sendiri
 * cepat atau lambat tidak diingat: outlet yang didaftarkan sales dari lapangan
 * menggantung berhari-hari, dan sales tidak bisa berjualan ke sana. Banner
 * mendatangkan pekerjaannya.
 *
 * Hanya muncul bagi pemegang `outlet:approve` — staf gudang yang cuma punya
 * `outlet:read` tidak melihat pekerjaan yang bukan miliknya.
 */
export function PendingApprovalBanner({
  count,
  query,
}: {
  count: number;
  query: OutletQuery;
}) {
  // Tidak ada antrean → tidak ada banner. Dan saat owner SUDAH berada di tab Menunggu,
  // banner ini hanya menawarkan tempat ia berdiri — itu kebisingan, bukan bantuan.
  if (count <= 0 || query.status === "pending") return null;

  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-lg border border-warning-strong/20 bg-warning-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2.5 text-sm text-warning-strong">
        <ClipboardCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="tabular font-semibold">{formatNumber(count)}</span> outlet menunggu
          persetujuan
        </span>
      </p>
      <Button variant="outline" size="sm" asChild className="shrink-0 bg-card">
        <Link href={buildOutletsHref(query, { status: "pending" })} scroll={false}>
          Lihat antrean
        </Link>
      </Button>
    </div>
  );
}
