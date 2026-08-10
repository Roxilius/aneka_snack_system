"use client";

import Link from "next/link";
import { Store } from "lucide-react";
import type { Outlet, OutletStatus } from "@anekasnack/types";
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
import { cn } from "@/shared/lib/cn";
import { buildOutletPanelHref, outletDetailHref, type OutletQuery } from "../params";
import { OutletRowActions, type OutletRowPermissions } from "./outlet-row-actions";

/**
 * Daftar outlet. Satu sumber data, DUA bentuk: tabel di ≥1024px dan kartu di bawahnya.
 * Bukan tabel yang di-scroll horizontal — di 390px, tabel bergulir menyamar sebagai
 * daftar yang terpotong, dan kolom paling kanan (aksi) tak pernah terlihat.
 *
 * Nama outlet ADALAH tautan ke `/owner/outlets/{id}` (10 Agu 2026). Sebelumnya baris ini
 * sengaja bukan tautan karena halaman detailnya "hanya akan jadi panel yang sama tapi
 * lebih besar" — isinya milik modul yang belum digarap. Alasan itu gugur begitu sisi
 * baca modul penjualan dibuka: detailnya kini punya penjualan, piutang, transaksi, dan
 * riwayat kunjungan yang tak satu pun muat di panel geser.
 *
 * Yang jadi tautan hanya SEL NAMA, bukan seluruh baris: baris-sebagai-tautan menelan
 * klik pada menu ⋮ di ujungnya.
 *
 * Kota & provinsi ditumpuk di bawah nama, bukan jadi kolom sendiri: keduanya jarang
 * dibaca terpisah dan memakan lebar yang lebih dibutuhkan nama outlet.
 */
export function OutletsTable({
  outlets,
  query,
  permissions,
  canCreate,
  onApprove,
  onDelete,
}: {
  outlets: Outlet[];
  query: OutletQuery;
  permissions: OutletRowPermissions;
  canCreate: boolean;
  onApprove: (outlet: Outlet) => void;
  onDelete: (outlet: Outlet) => void;
}) {
  if (outlets.length === 0) return <EmptyState query={query} canCreate={canCreate} />;

  const actionsFor = (outlet: Outlet) => (
    <OutletRowActions
      outlet={outlet}
      query={query}
      permissions={permissions}
      onApprove={onApprove}
      onDelete={onDelete}
    />
  );

  return (
    <>
      {/* ≥1024px — tabel penuh */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-28">Kode</TableHead>
              <TableHead>Nama outlet</TableHead>
              <TableHead className="w-44">Harga</TableHead>
              <TableHead className="w-48">Kontak</TableHead>
              <TableHead className="w-32">Status</TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {outlets.map((o) => (
              <TableRow key={o.id} className={cn(o.status === "INACTIVE" && "opacity-70")}>
                <TableCell>
                  <OutletCode code={o.code} />
                </TableCell>
                <TableCell>
                  <Link
                    href={outletDetailHref(o.id)}
                    className="block min-w-0 font-medium underline-offset-4 hover:underline"
                  >
                    <span className="block truncate">{o.name}</span>
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {o.city} · {o.provinceName ?? "—"}
                  </p>
                </TableCell>
                <TableCell>
                  <PriceCodeLabel outlet={o} />
                </TableCell>
                <TableCell>
                  <p className="truncate text-sm">{o.contactPerson?.trim() || "—"}</p>
                  {o.contactPhone?.trim() ? (
                    <p className="tabular text-xs text-muted-foreground">{o.contactPhone}</p>
                  ) : null}
                </TableCell>
                <TableCell>
                  <StatusBadge status={o.status} />
                </TableCell>
                <TableCell>{actionsFor(o)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu; dua kolom mulai 640px karena isinya pendek. */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {outlets.map((o) => (
          <li
            key={o.id}
            className={cn(
              "rounded-lg border border-border bg-card p-3",
              o.status === "INACTIVE" && "opacity-70",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <Link href={outletDetailHref(o.id)} className="min-w-0 flex-1">
                <p className="truncate font-medium underline-offset-4 hover:underline">
                  {o.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {o.city} · {o.provinceName ?? "—"}
                </p>
              </Link>
              <div className="flex shrink-0 items-center gap-1">
                <StatusBadge status={o.status} />
                {actionsFor(o)}
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
              <OutletCode code={o.code} />
              <span className="truncate text-muted-foreground">
                {o.contactPerson?.trim() || "Tanpa kontak"}
                {o.contactPhone?.trim() ? (
                  <>
                    {" · "}
                    <span className="tabular">{o.contactPhone}</span>
                  </>
                ) : null}
              </span>
            </div>
            {/* Baris keterangan tersendiri di kartu: di ≥1024px ia jadi kolom. Harga
                adalah hal yang dicari owner saat menelusuri outlet, bukan detail yang
                pantas disembunyikan sampai panel dibuka. */}
            <p className="mt-1 truncate text-xs">
              <PriceCodeLabel outlet={o} />
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Kode boleh KOSONG secara desain (`outlets.code` nullable): outlet buatan sales belum
 * punya kode sampai owner memberinya. Tanda pisah lebih jujur daripada sel kosong, yang
 * terbaca sebagai kolom yang gagal dimuat.
 */
function OutletCode({ code }: { code?: string | null }) {
  if (!code?.trim()) {
    return (
      <span className="text-xs text-muted-foreground" title="Belum punya kode">
        —
      </span>
    );
  }
  return (
    <Badge variant="secondary" className="tabular">
      {code}
    </Badge>
  );
}

/**
 * Price code yang dipakai outlet (§4.6).
 *
 * Kosong ditulis "Harga dasar", BUKAN sel kosong: outlet tanpa price code memang
 * menjual dengan `product.basePrice` — itu keadaan yang sah dan sering, bukan kolom
 * yang gagal dimuat. Sel kosong akan membuat owner mengira datanya belum lengkap dan
 * mulai mengisi price code yang tidak ia butuhkan.
 */
function PriceCodeLabel({ outlet }: { outlet: Outlet }) {
  if (!outlet.priceCodeId) {
    return <span className="text-muted-foreground">Harga dasar</span>;
  }
  return (
    <span className="truncate">
      {outlet.priceCodeName?.trim() || "Price code terpilih"}
    </span>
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

/**
 * Keadaan kosong membedakan "belum ada outlet" dari "filter tidak menemukan apa pun" —
 * keduanya terlihat sama di layar, tapi hanya satu yang bisa diperbaiki pengguna.
 */
function EmptyState({ query, canCreate }: { query: OutletQuery; canCreate: boolean }) {
  const filtered = Boolean(query.search || query.provinceId || query.status !== "all");

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <Store aria-hidden className="size-8 text-muted-foreground" />
      {filtered ? (
        <>
          <p className="text-sm font-medium">Tidak ada outlet yang cocok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {query.status === "pending"
              ? "Tidak ada outlet yang menunggu persetujuan saat ini."
              : "Coba ubah kata kunci, pilih provinsi lain, atau lihat tab Semua."}
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link href="/owner/outlets">Bersihkan filter</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm font-medium">Belum ada outlet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Outlet yang terdaftar di sini yang bisa dikunjungi sales, dimasukkan ke rute, dan
            diberi harga khusus.
          </p>
          {canCreate ? (
            <Button size="sm" asChild>
              <Link href={buildOutletPanelHref(query, { mode: "new" })} scroll={false}>
                Tambah outlet pertama
              </Link>
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
