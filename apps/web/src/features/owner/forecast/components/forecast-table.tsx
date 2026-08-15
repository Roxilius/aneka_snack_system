import Link from "next/link";
import { LineChart } from "lucide-react";
import { formatNumber } from "@anekasnack/format";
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
import type { ForecastPeriod, ForecastQuery } from "../params";
import type { ForecastRowView, Urgency } from "../types";

/**
 * Daftar forecast. Satu sumber data, DUA bentuk: tabel di ≥1024px dan tumpukan kartu di
 * bawahnya (pola `products-table.tsx`). Bukan tabel yang di-scroll horizontal — di 390px,
 * tabel bergulir menyamar sebagai daftar yang terpotong dan kolom paling kanan (saran,
 * yang justru jadi alasan layar ini ada) tak pernah terlihat.
 */
export function ForecastTable({
  rows,
  query,
  hasAnyProduct,
}: {
  rows: ForecastRowView[];
  query: ForecastQuery;
  /** Membedakan "belum ada produk" dari "filter tidak menemukan apa pun". */
  hasAnyProduct: boolean;
}) {
  if (rows.length === 0) return <EmptyState hasAnyProduct={hasAnyProduct} />;

  return (
    <>
      {/* ≥1024px — tabel penuh */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Produk</TableHead>
              {/*
                Judulnya mengikuti periode yang dipilih, meski field-nya bernama
                `movingAverage30` di semua jendela. Nama field itu peninggalan saat hanya
                ada 30 hari; menuliskan "30" di layar saat pengguna memilih 90 akan
                mengiklankan angka yang bukan itu.
              */}
              <TableHead className="w-40 text-right">Rata-rata {query.period} hari</TableHead>
              <TableHead className="w-32 text-right">Stok kini</TableHead>
              <TableHead className="w-40">Cukup untuk</TableHead>
              <TableHead className="w-52">Saran</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.productId}>
                <TableCell>
                  <ProductName row={row} />
                </TableCell>
                <TableCell className="text-right">
                  <AverageValue row={row} period={query.period} />
                </TableCell>
                <TableCell className="tabular text-right">
                  {formatNumber(row.currentStock)}
                </TableCell>
                <TableCell>
                  <CoverLabel row={row} />
                </TableCell>
                <TableCell>
                  <Suggestion row={row} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu bertumpuk */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.productId} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <ProductName row={row} />
              <UrgencyBadge urgency={row.suggestion?.urgency ?? null} />
            </div>

            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              <Cell label={`Rata-rata ${query.period} hari`}>
                <AverageValue row={row} period={query.period} />
              </Cell>
              <Cell label="Stok kini">
                <span className="tabular">{formatNumber(row.currentStock)}</span>
              </Cell>
              <Cell label="Cukup untuk">
                <CoverLabel row={row} />
              </Cell>
              <Cell label="Saran produksi">
                {row.suggestion ? (
                  <span className="tabular">{formatNumber(row.suggestion.qty)}</span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </Cell>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.7rem] text-hint">{label}</dt>
      <dd className="truncate">{children}</dd>
    </div>
  );
}

function ProductName({ row }: { row: ForecastRowView }) {
  return (
    <Link
      href={`/owner/products/${row.productId}`}
      className="font-medium text-foreground underline-offset-4 hover:text-primary-strong hover:underline"
    >
      {row.productName}
    </Link>
  );
}

/** Rata-rata nol ditulis "—", bukan "0": nol di sini berarti "tak terukur", bukan "nol unit". */
function AverageValue({ row, period }: { row: ForecastRowView; period: ForecastPeriod }) {
  if (!row.measurable) {
    return (
      <span className="text-muted-foreground" title={`Tidak ada penjualan dalam ${period} hari`}>
        —
      </span>
    );
  }
  return (
    <span className="tabular">
      {formatNumber(row.movingAverage)}
      <span className="text-xs text-muted-foreground">/hari</span>
    </span>
  );
}

/**
 * Label sudah diterjemahkan di `selectors.ts` — komponen ini TIDAK boleh menyentuh
 * `estimatedDaysCover` mentah, sebab nilainya bisa berupa sentinel 999.
 */
function CoverLabel({ row }: { row: ForecastRowView }) {
  // `.tabular` hanya dipakai saat isinya memang angka; "belum ada penjualan" adalah
  // kalimat, dan angka-lebar-tetap pada teks biasa terbaca renggang.
  return (
    <span className={cn("text-sm", row.measurable ? "tabular" : "text-muted-foreground")}>
      {row.coverLabel}
    </span>
  );
}

function Suggestion({ row }: { row: ForecastRowView }) {
  if (!row.suggestion) return <span className="text-sm text-muted-foreground">—</span>;

  return (
    <div className="flex items-center gap-2">
      <UrgencyBadge urgency={row.suggestion.urgency} />
      <span className="tabular text-sm">{formatNumber(row.suggestion.qty)}</span>
    </div>
  );
}

/**
 * Urgensi sebagai badge BERKATA, bukan hanya warna — warna saja tidak terbaca di cetakan
 * hitam-putih maupun oleh sebagian pengguna (conventions.md §4.7).
 */
const URGENCY_LABEL: Record<Urgency, string> = {
  HIGH: "Mendesak",
  MEDIUM: "Segera",
  LOW: "Aman",
};

const URGENCY_VARIANT: Record<Urgency, "danger" | "warning" | "success"> = {
  HIGH: "danger",
  MEDIUM: "warning",
  LOW: "success",
};

function UrgencyBadge({ urgency }: { urgency: Urgency | null }) {
  if (!urgency) return <Badge variant="muted">Tanpa saran</Badge>;
  return <Badge variant={URGENCY_VARIANT[urgency]}>{URGENCY_LABEL[urgency]}</Badge>;
}

/**
 * Keadaan kosong membedakan "belum ada produk" dari "filter tidak menemukan apa pun" —
 * keduanya terlihat sama di layar, tapi hanya satu yang bisa diperbaiki pengguna.
 */
function EmptyState({ hasAnyProduct }: { hasAnyProduct: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <LineChart aria-hidden className="size-8 text-muted-foreground" />
      {hasAnyProduct ? (
        <>
          <p className="text-sm font-medium">Tidak ada produk pada tingkat ini</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Tidak ada produk yang cocok dengan saringan yang dipilih. Lihat tab Semua untuk
            seluruh produk aktif.
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link href="/owner/forecast">Bersihkan filter</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm font-medium">Belum ada produk aktif</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Forecast dihitung dari produk aktif beserta ambang stoknya. Tambahkan produk
            lebih dulu, lalu kembali ke sini.
          </p>
          <Button size="sm" asChild>
            <Link href="/owner/products">Buka daftar produk</Link>
          </Button>
        </>
      )}
    </div>
  );
}
