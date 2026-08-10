"use client";

import Link from "next/link";
import { ArrowLeft, Pencil, Store } from "lucide-react";
import type { PriceCode } from "@anekasnack/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/**
 * Kepala halaman detail price code.
 *
 * "Dipakai N outlet" dipajang di sini, bukan hanya di daftar: angka itulah yang membuat
 * owner sadar bahwa menyunting harga di halaman ini mengubah harga jual di N toko
 * sekaligus. Nol ditulis "belum dipakai outlet mana pun" — bukan "0 outlet".
 */
export function PriceCodeDetailHeader({
  priceCode,
  canUpdate,
}: {
  priceCode: PriceCode;
  canUpdate: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/owner/pricing"
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Harga Outlet
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="tabular">
              {priceCode.code}
            </Badge>
            <h2 className="truncate font-display text-lg font-semibold">{priceCode.name}</h2>
          </div>
          {priceCode.description ? (
            <p className="mt-1 text-sm text-muted-foreground">{priceCode.description}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Store aria-hidden className="size-4" />
            {priceCode.outletCount === 0 ? (
              "belum dipakai outlet mana pun"
            ) : (
              <>
                <span className="tabular font-medium text-foreground">
                  {priceCode.outletCount}
                </span>{" "}
                outlet memakai
              </>
            )}
          </span>

          {canUpdate ? (
            <Button variant="outline" size="sm" asChild>
              {/* Menyunting identitas kembali ke DAFTAR dengan panel terbuka, bukan
                  panel kedua di halaman ini: satu layar, satu tempat mengubah nama. */}
              <Link href={`/owner/pricing?edit=${priceCode.id}`}>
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
