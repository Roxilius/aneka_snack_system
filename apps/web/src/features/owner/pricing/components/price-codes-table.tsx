"use client";

import Link from "next/link";
import { ChevronRight, Tags } from "lucide-react";
import type { PriceCode } from "@anekasnack/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buildPricingPanelHref, priceCodeDetailHref, type PriceCodeQuery } from "../params";
import { PriceCodeRowActions, type PriceCodeRowPermissions } from "./price-code-row-actions";

/**
 * Daftar price code. Satu sumber data, DUA bentuk: tabel di ≥1024px dan kartu di
 * bawahnya. Bukan tabel yang di-scroll horizontal — di 390px, tabel bergulir menyamar
 * sebagai daftar yang terpotong, dan kolom paling kanan tak pernah terlihat.
 *
 * Baris ADALAH tautan ke halaman detail — berbeda dari daftar Outlet, karena di sini
 * halaman detail memang punya isi sendiri (seluruh produk beserta harganya) yang tidak
 * muat di panel geser.
 */
export function PriceCodesTable({
  priceCodes,
  totalProducts,
  query,
  permissions,
  canCreate,
  onDelete,
}: {
  priceCodes: PriceCode[];
  /** Penyebut "3 dari 9" — jumlah produk aktif, dihitung backend lewat metadata daftar. */
  totalProducts: number | null;
  query: PriceCodeQuery;
  permissions: PriceCodeRowPermissions;
  canCreate: boolean;
  onDelete: (priceCode: PriceCode) => void;
}) {
  if (priceCodes.length === 0) {
    return <EmptyState query={query} canCreate={canCreate} />;
  }

  return (
    <>
      {/* ≥1024px — tabel penuh; kolom angka rata kanan. */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-24">Kode</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead className="w-44 text-right">Produk berharga</TableHead>
              <TableHead className="w-36 text-right">Dipakai</TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {priceCodes.map((code) => (
              <TableRow key={code.id}>
                <TableCell>
                  <Badge variant="secondary" className="tabular">
                    {code.code}
                  </Badge>
                </TableCell>
                <TableCell>
                  {/* Tautan menempati sel nama, bukan seluruh baris: baris yang jadi
                      tautan akan menelan klik pada menu ⋮ di ujungnya. */}
                  <Link
                    href={priceCodeDetailHref(code.id)}
                    className="block min-w-0 font-medium underline-offset-4 hover:underline"
                  >
                    <span className="block truncate">{code.name}</span>
                  </Link>
                  {code.description ? (
                    <p className="truncate text-xs text-muted-foreground">{code.description}</p>
                  ) : null}
                </TableCell>
                <TableCell className="tabular text-right text-sm">
                  <ItemCount code={code} totalProducts={totalProducts} />
                </TableCell>
                <TableCell className="text-right text-sm">
                  <UsageCount count={code.outletCount} />
                </TableCell>
                <TableCell>
                  <PriceCodeRowActions
                    priceCode={code}
                    query={query}
                    permissions={permissions}
                    onDelete={onDelete}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu; dua kolom mulai 640px karena isinya pendek. */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {priceCodes.map((code) => (
          <li key={code.id} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <Link
                href={priceCodeDetailHref(code.id)}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2"
              >
                <Badge variant="secondary" className="tabular shrink-0">
                  {code.code}
                </Badge>
                <span className="truncate font-medium">{code.name}</span>
                <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-muted-foreground" />
              </Link>
              <PriceCodeRowActions
                priceCode={code}
                query={query}
                permissions={permissions}
                onDelete={onDelete}
              />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
              <span className="tabular">
                <ItemCount code={code} totalProducts={totalProducts} />
              </span>
              <UsageCount count={code.outletCount} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * "3 dari 9" — penyebutnya penting: price code memang boleh memuat SEBAGIAN produk,
 * dan sisanya memakai harga dasar. Tanpa penyebut, "3" terbaca sebagai daftar yang
 * belum selesai diisi.
 */
function ItemCount({ code, totalProducts }: { code: PriceCode; totalProducts: number | null }) {
  if (totalProducts === null) return <>{code.itemCount}</>;
  return (
    <>
      {code.itemCount} dari {totalProducts}
    </>
  );
}

/**
 * `0` ditulis "belum dipakai", bukan "0 outlet": itulah satu-satunya price code yang
 * aman dihapus, dan kalimatnya harus menyebut hal itu — bukan angka yang harus
 * ditafsirkan sendiri.
 */
function UsageCount({ count }: { count: number }) {
  if (count === 0) {
    return <span className="text-muted-foreground">belum dipakai</span>;
  }
  return (
    <span className="tabular">
      {count} outlet
    </span>
  );
}

/**
 * Keadaan kosong membedakan "belum ada price code" dari "pencarian tidak menemukan apa
 * pun" — keduanya terlihat sama di layar, tapi hanya satu yang bisa diperbaiki pengguna.
 */
function EmptyState({ query, canCreate }: { query: PriceCodeQuery; canCreate: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <Tags aria-hidden className="size-8 text-muted-foreground" />
      {query.search ? (
        <>
          <p className="text-sm font-medium">Tidak ada price code yang cocok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Coba kata kunci lain, atau bersihkan pencarian.
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link href="/owner/pricing">Bersihkan pencarian</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm font-medium">Belum ada price code</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Price code adalah daftar harga bernama, mis. &ldquo;Harga Grosir&rdquo;. Outlet
            yang belum diberi price code memakai harga dasar produk.
          </p>
          {canCreate ? (
            <Button size="sm" asChild>
              <Link href={buildPricingPanelHref(query, { mode: "new" })} scroll={false}>
                Tambah price code pertama
              </Link>
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
