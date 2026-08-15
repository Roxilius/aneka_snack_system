import Link from "next/link";
import { CheckCircle2, SearchX } from "lucide-react";
import { RECEIVABLE_AGING_BUCKETS } from "@anekasnack/constants";
import type { Receivable, ReceivableAging } from "@anekasnack/types";
import { formatCurrency, formatDate, formatNumber } from "@anekasnack/format";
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
import { bucketCells, overdueLabel } from "../selectors";
import {
  AGING_BUCKET_LABEL,
  EMPTY_RECEIVABLES_QUERY,
  RECEIVABLE_STATUS_LABEL,
  buildReceivablesHref,
  hasActiveFilter,
  receivableDetailHref,
  type ReceivablesQuery,
} from "../params";

/**
 * Daftar piutang per outlet. Satu sumber data, DUA bentuk: tabel di ≥1024px dan tumpukan
 * kartu di bawahnya (pola `products-table.tsx` / `trips-table.tsx`).
 *
 * Tabelnya punya SEMBILAN kolom — empat di antaranya kolom umur — dan itu masih bisa
 * melebihi laptop sempit. Karena itu ia dibungkus wadah ber-`overflow-x-auto`: yang
 * bergulir adalah tabelnya SENDIRI, bukan halaman. Halaman yang bergulir menyamping
 * menyeret ikut judul, toolbar, dan rekap — dan rekap yang tergeser keluar layar adalah
 * satu-satunya bagian yang tidak bisa ditemukan kembali dengan menggulir tabel.
 */
export function ReceivablesTable({
  rows,
  query,
}: {
  rows: ReceivableAging[];
  query: ReceivablesQuery;
}) {
  if (rows.length === 0) return <EmptyState query={query} />;

  return (
    <>
      {/* ≥1024px — tabel penuh, bergulir menyamping di dalam wadahnya sendiri */}
      <div className="hidden rounded-lg border border-border bg-card lg:block">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="min-w-52">Outlet</TableHead>
                <TableHead className="w-28 text-right">Invoice</TableHead>
                <TableHead className="w-36 text-right">Nilai beredar</TableHead>
                <TableHead className="w-44">Jatuh tempo terlama</TableHead>
                <TableHead className="w-40">Status</TableHead>
                {/* Judul kolom umur dirakit dari `RECEIVABLE_AGING_BUCKETS` — sumber
                    urutan yang SAMA dengan `bucketCells` di badan tabel. Menulis keempat
                    judul sebagai literal berarti menukar dua kolom kelak memindahkan
                    angkanya tanpa memindahkan judulnya, dan tak ada yang gagal. */}
                {RECEIVABLE_AGING_BUCKETS.map((bucket) => (
                  <TableHead key={bucket} className="w-32 text-right">
                    {AGING_BUCKET_LABEL[bucket]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.outletId}>
                  <TableCell>
                    <OutletLink row={row} query={query} />
                  </TableCell>
                  <TableCell className="tabular text-right text-muted-foreground">
                    {formatNumber(row.outstandingInvoiceCount)}
                  </TableCell>
                  <TableCell className="tabular text-right font-medium">
                    {formatCurrency(row.outstandingAmount)}
                  </TableCell>
                  <TableCell>
                    <OldestDue row={row} />
                  </TableCell>
                  <TableCell>
                    <ReceivableStatusBadge status={row.status} />
                  </TableCell>
                  {bucketCells(row.aging).map((bucket) => (
                    <TableCell key={bucket.bucket} className="text-right">
                      <BucketAmount amount={bucket.amount} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* <1024px — kartu bertumpuk. Sembilan kolom tak punya bentuk yang jujur di 390px:
          tabel bergulir di sana menyamar sebagai daftar yang terpotong. */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.outletId} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <OutletLink row={row} query={query} />
              <ReceivableStatusBadge status={row.status} />
            </div>

            <p className="tabular mt-2 text-lg font-medium tracking-tight">
              {formatCurrency(row.outstandingAmount)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              <span className="tabular">{formatNumber(row.outstandingInvoiceCount)}</span>{" "}
              invoice beredar · jatuh tempo terlama <OldestDue row={row} inline />
            </p>

            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-border pt-2 text-xs">
              {bucketCells(row.aging).map((bucket) => (
                <div key={bucket.bucket} className="flex items-baseline justify-between gap-2">
                  <dt className="text-hint">{bucket.label}</dt>
                  <dd>
                    <BucketAmount amount={bucket.amount} />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * `outletName` boleh `null` menurut kontrak, jadi jalur itu tetap ditangani — meski guard
 * `DELETE /outlets/{id}` (menolak selama outlet masih punya invoice `UNPAID`/`PARTIAL`)
 * membuatnya nyaris tak terjangkau. `—` saja, tanpa keterangan khusus: sel yang meledak
 * lebih buruk daripada sel yang datar, dan keadaan yang tak bisa lagi terjadi tidak perlu
 * dijelaskan kepada pengguna.
 */
function OutletLink({ row, query }: { row: ReceivableAging; query: ReceivablesQuery }) {
  return (
    <Link
      href={receivableDetailHref(row.outletId, query)}
      className="font-medium text-foreground underline-offset-4 hover:text-primary-strong hover:underline"
    >
      {row.outletName ?? "—"}
    </Link>
  );
}

/**
 * Tanggal jatuh tempo terlama beserta umurnya.
 *
 * `formatDate` TANPA argumen zona: `oldestDueDate` adalah tanggal tempo (`LocalDate` di
 * backend, tanpa jam), bukan kejadian yang punya jam dinding — memberinya `createdTz`
 * akan menggesernya sehari di zona tertentu (pola `trips-table.tsx`).
 */
function OldestDue({ row, inline = false }: { row: ReceivableAging; inline?: boolean }) {
  if (!row.oldestDueDate) {
    return <span className="text-muted-foreground">—</span>;
  }

  const overdue = overdueLabel(row.daysOverdue);

  return (
    <span className={inline ? undefined : "flex flex-col"}>
      <span className="tabular text-sm">{formatDate(row.oldestDueDate)}</span>
      {overdue ? (
        <span className={inline ? "text-danger-strong" : "text-xs text-danger-strong"}>
          {inline ? " · " : null}
          lewat {overdue}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Nol ditulis "—", bukan "Rp 0".
 *
 * Empat kolom berisi "Rp 0" pada hampir setiap baris membuat mata berhenti membedakan
 * kolom yang berisi dari yang kosong — dan justru itulah satu-satunya hal yang dicari
 * pembaca di deretan ini. Total per baris tetap punya kolomnya sendiri, jadi tidak ada
 * angka yang hilang.
 */
function BucketAmount({ amount }: { amount: number }) {
  if (amount === 0) return <span className="text-hint">—</span>;
  return <span className="tabular text-sm">{formatCurrency(amount)}</span>;
}

/**
 * Nada per status. Hanya `OVERDUE` yang merah: menyorot setiap tagihan berjalan membuat
 * warna berhenti berarti apa-apa (aturan yang sama dipakai kartu KPI outlet).
 */
const STATUS_VARIANT: Record<Receivable["status"], "danger" | "warning" | "success"> = {
  OVERDUE: "danger",
  PARTIAL: "warning",
  PENDING: "warning",
  PAID: "success",
};

export function ReceivableStatusBadge({ status }: { status: Receivable["status"] }) {
  return <Badge variant={STATUS_VARIANT[status]}>{RECEIVABLE_STATUS_LABEL[status]}</Badge>;
}

/**
 * Keadaan kosong MEMBEDAKAN dua hal yang terlihat sama di layar tapi berarti sebaliknya:
 *
 * 1. **Tanpa saringan** → tidak ada piutang beredar sama sekali. Ini KABAR BAIK, bukan
 *    kegagalan memuat. Daftar ini adalah daftar PEKERJAAN: outlet yang sudah lunas memang
 *    tidak pernah muncul di sini (E1), jadi daftar kosong berarti semua sudah lunas.
 *    Tanpa kalimat itu owner menyimpulkan datanya hilang lalu mencari-cari di tempat lain.
 * 2. **Dengan saringan** → mungkin ada piutang, hanya tidak yang cocok. Ini bisa
 *    diperbaiki pengguna, dan tombolnya ada di sini.
 */
function EmptyState({ query }: { query: ReceivablesQuery }) {
  const menyaring = hasActiveFilter(query);

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      {menyaring ? (
        <SearchX aria-hidden className="size-8 text-muted-foreground" />
      ) : (
        <CheckCircle2 aria-hidden className="size-8 text-success-strong" />
      )}
      <div>
        <p className="font-medium">
          {menyaring ? "Tidak ada piutang yang cocok" : "Tidak ada piutang beredar"}
        </p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {menyaring
            ? "Saringan yang aktif tidak menemukan outlet berpiutang. Ubah atau hapus saringannya untuk melihat sisanya."
            : "Seluruh tagihan sudah lunas. Daftar ini hanya memuat outlet yang masih punya tagihan beredar — outlet yang sudah lunas memang tidak ditampilkan di sini."}
        </p>
      </div>
      {menyaring ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={buildReceivablesHref(EMPTY_RECEIVABLES_QUERY)} scroll={false}>
            Hapus saringan
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
