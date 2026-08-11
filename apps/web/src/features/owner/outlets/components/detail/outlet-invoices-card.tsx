import Link from "next/link";
import type { Invoice, InvoiceStatus, PageMetadata } from "@anekasnack/types";
import { formatCurrency, formatDate, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/**
 * Transaksi terakhir di outlet ini.
 *
 * Dua bentuk, bukan tabel yang digulir: tabel di ≥768px, kartu bertumpuk di bawahnya.
 * Kolom paling kanan di sini adalah STATUS & sisa tagihan — justru yang paling dicari,
 * dan pada tabel bergulir ialah yang pertama menghilang (pola `movements-card.tsx`).
 */
export function OutletInvoicesCard({
  invoices,
  metadata,
}: {
  invoices: Invoice[];
  /** Jumlah SELURUHNYA dari backend — bukan `invoices.length`, yang cuma sehalaman. */
  metadata: PageMetadata;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Transaksi Terakhir</CardTitle>
        <Link
          href="/owner/invoices"
          className="text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
        >
          Semua invoice
        </Link>
      </CardHeader>

      <CardContent className="space-y-3">
        {invoices.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Belum ada transaksi di outlet ini.
          </p>
        ) : (
          <>
            {/* ≥768px — tabel penuh; kolom angka rata kanan. */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-28">Tanggal</TableHead>
                    <TableHead>Dokumen</TableHead>
                    <TableHead className="w-36 text-right">Nilai</TableHead>
                    <TableHead className="w-36 text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell className="tabular text-sm text-muted-foreground">
                        {invoice.issuedAt ? formatDate(invoice.issuedAt, invoice.createdTz) : "—"}
                      </TableCell>
                      <TableCell className="tabular truncate text-sm">{invoice.docNo}</TableCell>
                      <TableCell className="tabular text-right text-sm font-medium">
                        {formatCurrency(invoice.totalAmount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <StatusBadge invoice={invoice} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* <768px — kartu bertumpuk. */}
            <ul className="divide-y divide-border md:hidden">
              {invoices.map((invoice) => (
                <li key={invoice.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="tabular truncate text-sm font-medium">{invoice.docNo}</p>
                    <p className="tabular text-xs text-muted-foreground">
                      {invoice.issuedAt ? formatDate(invoice.issuedAt, invoice.createdTz) : "—"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular text-sm font-medium">
                      {formatCurrency(invoice.totalAmount)}
                    </p>
                    <StatusBadge invoice={invoice} />
                  </div>
                </li>
              ))}
            </ul>

            {/*
              Jumlah SELURUHNYA dari `metadata`, bukan `invoices.length`: kartunya
              memang hanya menampilkan beberapa baris teratas, dan menuliskan
              panjang daftar di layar akan melaporkan 5 untuk outlet yang punya 40.
            */}
            {metadata.totalElements > invoices.length ? (
              <p className="text-xs text-hint">
                Menampilkan {formatNumber(invoices.length)} dari{" "}
                <span className="tabular">{formatNumber(metadata.totalElements)}</span> invoice.
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  UNPAID: "Belum lunas",
  PARTIAL: "Sebagian",
  PAID: "Lunas",
  VOID: "Batal",
};

const STATUS_VARIANT = {
  UNPAID: "warning",
  PARTIAL: "warning",
  PAID: "success",
  VOID: "muted",
} as const;

/**
 * Invoice yang LEWAT jatuh tempo diberi label berbeda — "belum lunas" dan "lewat 12
 * hari" adalah dua urgensi berbeda, dan hanya yang kedua yang menuntut tindakan hari ini.
 */
function StatusBadge({ invoice }: { invoice: Invoice }) {
  const belumLunas = invoice.status === "UNPAID" || invoice.status === "PARTIAL";
  const hariTerlambat =
    belumLunas && invoice.dueDate ? daysOverdue(invoice.dueDate) : 0;

  if (hariTerlambat > 0) {
    return (
      <Badge variant="danger">Lewat {formatNumber(hariTerlambat)} hari</Badge>
    );
  }
  return <Badge variant={STATUS_VARIANT[invoice.status]}>{STATUS_LABEL[invoice.status]}</Badge>;
}

/**
 * Selisih hari terhadap hari ini. Dihitung di sini karena murni TAMPILAN — angka
 * uangnya (sisa tagihan, status piutang) tetap datang dari backend.
 */
function daysOverdue(dueDate: string): number {
  const due = new Date(`${dueDate}T00:00:00Z`).getTime();
  const today = new Date().setUTCHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((today - due) / (24 * 60 * 60 * 1000)));
}
