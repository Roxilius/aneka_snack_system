"use client";

import Link from "next/link";
import { ArrowLeft, Pencil, Truck } from "lucide-react";
import type { Route } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { routeSummary } from "../../selectors";

/**
 * Kepala halaman detail rute.
 *
 * "N trip berjalan" dipajang di sini, bukan hanya di daftar: angka itulah yang membuat
 * owner sadar bahwa mengubah urutan di halaman ini mengubah rencana kunjungan
 * perjalanan yang SEDANG berlangsung. Nol ditulis sebagai kalimat, bukan "0 trip".
 */
export function RouteDetailHeader({
  route,
  canUpdate,
  onLeave,
}: {
  route: Route;
  canUpdate: boolean;
  /**
   * Dipanggil sebelum menavigasi kembali. Mengembalikan `false` membatalkan navigasi —
   * itulah jalur konfirmasi "draf belum disimpan". `beforeunload` hanya menangkap
   * tutup-tab/refresh, jadi navigasi DI DALAM aplikasi harus dijaga di sini.
   */
  onLeave?: () => boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/owner/routes"
        onClick={(e) => {
          if (onLeave && !onLeave()) e.preventDefault();
        }}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Rute
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="truncate font-display text-lg font-semibold">{route.name}</h2>
          {route.description ? (
            <p className="mt-1 text-sm text-muted-foreground">{route.description}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Truck aria-hidden className="size-4" />
            {routeSummary(route)}
          </span>

          {canUpdate ? (
            <Button variant="outline" size="sm" asChild>
              {/* Menyunting identitas kembali ke DAFTAR dengan panel terbuka, bukan
                  panel kedua di halaman ini: satu layar, satu tempat mengubah nama. */}
              <Link
                href={`/owner/routes?edit=${route.id}`}
                onClick={(e) => {
                  if (onLeave && !onLeave()) e.preventDefault();
                }}
              >
                <Pencil className="size-4" />
                Ubah
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
