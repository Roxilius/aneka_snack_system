import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PageMetadata } from "@anekasnack/types";
import { formatNumber } from "@anekasnack/format";
import { cn } from "@/shared/lib/cn";
import { buildReceivablesHref, type ReceivablesQuery } from "../params";

/**
 * Paginasi daftar piutang — pola `trips-pagination.tsx`.
 *
 * Angkanya dari `metadata` backend, BUKAN dari `rows.length`: `length` adalah ukuran
 * HALAMAN, sehingga "20 outlet berpiutang" akan muncul pada daftar yang sebenarnya memuat
 * jauh lebih banyak. Pada layar piutang salah baca itu lebih mahal daripada di layar lain
 * — angka yang dibacakan owner ke penagih adalah jumlah pekerjaan yang tersisa.
 *
 * Tanpa `"use client"`: seluruh isinya `<Link>`, tak ada satu pun hook. Saringan yang
 * memang butuh interaksi hidup di `receivables-toolbar.tsx`.
 */
export function ReceivablesPagination({
  metadata,
  query,
}: {
  metadata: PageMetadata;
  query: ReceivablesQuery;
}) {
  if (metadata.totalPages <= 1) return null;

  const from = metadata.page * metadata.size + 1;
  const to = Math.min(from + metadata.size - 1, metadata.totalElements);

  return (
    <nav
      aria-label="Navigasi halaman piutang"
      className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs text-muted-foreground">
        Menampilkan <span className="tabular">{formatNumber(from)}</span>–
        <span className="tabular">{formatNumber(to)}</span> dari{" "}
        <span className="tabular">{formatNumber(metadata.totalElements)}</span> outlet
      </p>

      <div className="flex items-center gap-1">
        <PageLink
          query={query}
          page={metadata.page - 1}
          disabled={metadata.first}
          label="Halaman sebelumnya"
        >
          <ChevronLeft className="size-4" />
          <span className="hidden sm:inline">Sebelumnya</span>
        </PageLink>

        <span className="px-3 text-xs text-muted-foreground">
          <span className="tabular font-medium text-foreground">{metadata.page + 1}</span>
          {" / "}
          <span className="tabular">{metadata.totalPages}</span>
        </span>

        <PageLink
          query={query}
          page={metadata.page + 1}
          disabled={metadata.last}
          label="Halaman berikutnya"
        >
          <span className="hidden sm:inline">Berikutnya</span>
          <ChevronRight className="size-4" />
        </PageLink>
      </div>
    </nav>
  );
}

/**
 * Tombol nonaktif dirender `<span>`, bukan `<Link>` ber-`pointer-events-none`: tautan yang
 * dimatikan lewat CSS tetap bisa diaktifkan keyboard dan tetap dibacakan sebagai tautan.
 */
function PageLink({
  query,
  page,
  disabled,
  label,
  children,
}: {
  query: ReceivablesQuery;
  page: number;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const className = cn(
    "inline-flex min-h-9 items-center gap-1 rounded-md border border-border px-3 text-xs font-medium transition-colors",
    disabled ? "cursor-not-allowed text-muted-foreground opacity-50" : "hover:bg-muted",
  );

  if (disabled) {
    return (
      <span aria-hidden className={className}>
        {children}
      </span>
    );
  }

  return (
    <Link
      href={buildReceivablesHref(query, { page })}
      aria-label={label}
      scroll={false}
      className={className}
    >
      {children}
    </Link>
  );
}
