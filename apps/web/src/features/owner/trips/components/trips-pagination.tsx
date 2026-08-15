"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PageMetadata } from "@anekasnack/types";
import { formatNumber } from "@anekasnack/format";
import { cn } from "@/shared/lib/cn";
import { buildTripsHref, type TripQuery } from "../params";

/**
 * Paginasi dari `metadata` backend, bukan dari `trips.length` — `length` adalah ukuran
 * HALAMAN, jadi "20 trip" muncul di layar yang sebenarnya memuat lebih banyak.
 *
 * `pathname` bisa diganti karena daftar yang sama dipakai layar gudang
 * (`/warehouse/trips`) dengan komponen paginasi ini.
 */
export function TripsPagination({
  metadata,
  query,
  pathname,
}: {
  metadata: PageMetadata;
  query: TripQuery;
  pathname?: string;
}) {
  if (metadata.totalPages <= 1) return null;

  const from = metadata.page * metadata.size + 1;
  const to = Math.min(from + metadata.size - 1, metadata.totalElements);

  return (
    <nav
      aria-label="Navigasi halaman trip"
      className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs text-muted-foreground">
        Menampilkan <span className="tabular">{formatNumber(from)}</span>–
        <span className="tabular">{formatNumber(to)}</span> dari{" "}
        <span className="tabular">{formatNumber(metadata.totalElements)}</span>
      </p>

      <div className="flex items-center gap-1">
        <PageLink
          query={query}
          pathname={pathname}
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
          pathname={pathname}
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
 * Tombol nonaktif dirender sebagai `<span>`, bukan `<Link>` ber-`pointer-events-none`:
 * tautan yang dimatikan lewat CSS tetap bisa diaktifkan keyboard dan tetap dibacakan
 * sebagai tautan oleh pembaca layar.
 */
function PageLink({
  query,
  pathname,
  page,
  disabled,
  label,
  children,
}: {
  query: TripQuery;
  pathname?: string;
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
      href={buildTripsHref(query, { page }, pathname)}
      aria-label={label}
      scroll={false}
      className={className}
    >
      {children}
    </Link>
  );
}
