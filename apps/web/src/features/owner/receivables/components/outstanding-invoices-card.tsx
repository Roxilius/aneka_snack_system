"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Wallet } from "lucide-react";
import type { Invoice, InvoiceStatus, PageMetadata } from "@anekasnack/types";
import { formatCurrency, formatDate, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { selectedOutstanding, toPayableInvoice } from "../form";
import type { PayableInvoiceView } from "../types";
import { RecordPaymentDialog } from "./record-payment-dialog";

/**
 * Invoice yang MASIH beredar di satu outlet
 * (`GET /invoices?outletId=&status=UNPAID&status=PARTIAL`, §8.4).
 *
 * **Urutannya milik BACKEND** — `issuedAt` terbaru dulu, ditetapkan di querynya. Layar
 * TIDAK mengurutkan ulang meski "jatuh tempo terlama dulu" terasa lebih pas untuk layar
 * penagihan: pengurutan di klien hanya benar untuk baris yang kebetulan terbawa, sehingga
 * begitu ada halaman kedua ia menampilkan "yang terlama" dari sebagian data sambil
 * terlihat seperti yang terlama dari semuanya. Yang bisa dilakukan tanpa berbohong adalah
 * MEMAJANG kolom jatuh tempo, dan itulah yang dilakukan di sini.
 *
 * `PAID` & `VOID` tak pernah diminta: yang pertama bukan pekerjaan, yang kedua bukan uang
 * yang beredar. Peta label di bawah tetap mencakup KEEMPAT status karena `InvoiceStatus`
 * memang punya empat — peta yang hanya berdua akan diam-diam merender sel kosong bila
 * saringan di `api/views.ts` kelak berubah.
 *
 * **Komponen KLIEN sejak 15 Agu 2026**, saat pencatatan pembayaran kantor masuk. Pemilihan
 * invoice tinggal di baris yang MEMANG sudah dipajang di sini, bukan di daftar kedua di
 * dalam dialog: dua daftar invoice yang sama pada satu halaman adalah dua tempat yang bisa
 * berbeda isinya, dan yang dicentang owner harus persis yang ia baca.
 */
export function OutstandingInvoicesCard({
  invoices,
  metadata,
  outletId,
  outletName,
  canRecordPayment,
  errorSlot,
}: {
  /** `undefined` = gagal dimuat. Kartunya TETAP dirender; `errorSlot` yang menerangkan. */
  invoices?: Invoice[];
  metadata?: PageMetadata;
  outletId: string;
  /**
   * Dipakai dialog untuk MENYEBUT outlet mana yang sedang dibayar. `null`/`undefined` bila
   * namanya gagal dimuat — dialog lalu berbunyi "outlet ini" alih-alih menahan diri
   * terbuka, sebab nama yang tak datang bukan alasan melarang owner mencatat uang.
   */
  outletName?: string | null;
  /**
   * `receipt:create_office` — OWNER-saja, keluarga izin yang BERBEDA dari `invoice:read`
   * yang menjaga halaman ini. Tanpa izin itu tak ada kolom centang dan tak ada tombol
   * sama sekali; kartunya kembali persis seperti sebelum fitur ini ada.
   */
  canRecordPayment: boolean;
  /**
   * Diisi `<LoadError>` oleh halaman. Slot, bukan `ApiFailure` langsung: bentuk kegagalan
   * itu hidup di `src/server` (ber-`server-only`), dan komponen tampilan tak perlu
   * mengetahuinya untuk bisa menampilkannya (pola slot `AppShell`/`OutletDetailHeader`).
   */
  errorSlot?: React.ReactNode;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  /**
   * Baris yang boleh dicentang. `toPayableInvoice` membuang yang tak punya
   * `outstandingAmount` atau `issuedAt` — tanpa keduanya, batas nominal dan urutan FIFO
   * tak punya angka untuk dipegang (alasannya di `form.ts`). Barisnya tetap TAMPIL.
   */
  const payableById = useMemo(() => {
    const map = new Map<string, PayableInvoiceView>();
    for (const invoice of invoices ?? []) {
      const payable = toPayableInvoice(invoice);
      if (payable) map.set(invoice.id, payable);
    }
    return map;
  }, [invoices]);

  const selected = selectedIds
    .map((id) => payableById.get(id))
    .filter((inv): inv is PayableInvoiceView => Boolean(inv));

  const showSelection = canRecordPayment && payableById.size > 0;
  const semuaTercentang = showSelection && selected.length === payableById.size;

  const toggle = (invoiceId: string, checked: boolean) =>
    setSelectedIds((prev) =>
      checked ? [...prev, invoiceId] : prev.filter((id) => id !== invoiceId),
    );

  const toggleSemua = (checked: boolean) =>
    setSelectedIds(checked ? [...payableById.keys()] : []);

  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Invoice Beredar</CardTitle>
        {invoices && invoices.length > 0 ? (
          <span className="text-xs text-hint">
            <span className="tabular">{formatNumber(invoices.length)}</span> invoice
          </span>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3">
        {!invoices ? (
          errorSlot
        ) : invoices.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {/*
              ≥768px — tabel penuh di dalam wadah ber-`overflow-x-auto`: yang bergulir
              adalah tabelnya SENDIRI, bukan halaman.
            */}
            <div className="hidden md:block">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      {showSelection ? (
                        <TableHead className="w-10">
                          <Checkbox
                            checked={semuaTercentang}
                            onCheckedChange={(next) => toggleSemua(next === true)}
                            aria-label="Pilih semua invoice yang bisa dibayar"
                          />
                        </TableHead>
                      ) : null}
                      <TableHead className="min-w-40">Dokumen</TableHead>
                      <TableHead className="w-28">Terbit</TableHead>
                      <TableHead className="w-28">Jatuh tempo</TableHead>
                      <TableHead className="w-32 text-right">Nilai</TableHead>
                      <TableHead className="w-32 text-right">Dibayar</TableHead>
                      <TableHead className="w-32 text-right">Sisa</TableHead>
                      <TableHead className="w-36">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((invoice) => (
                      <TableRow key={invoice.id}>
                        {showSelection ? (
                          <TableCell>
                            <Checkbox
                              checked={selectedIds.includes(invoice.id)}
                              onCheckedChange={(next) => toggle(invoice.id, next === true)}
                              disabled={!payableById.has(invoice.id)}
                              aria-label={`Pilih invoice ${invoice.docNo}`}
                            />
                          </TableCell>
                        ) : null}
                        <TableCell className="tabular text-sm font-medium">
                          {invoice.docNo}
                        </TableCell>
                        <TableCell className="tabular text-sm text-muted-foreground">
                          <IssuedAt invoice={invoice} />
                        </TableCell>
                        <TableCell className="tabular text-sm">
                          <DueDate invoice={invoice} />
                        </TableCell>
                        <TableCell className="tabular text-right text-sm">
                          {formatCurrency(invoice.totalAmount)}
                        </TableCell>
                        <TableCell className="tabular text-right text-sm text-muted-foreground">
                          {formatCurrency(invoice.paidAmount)}
                        </TableCell>
                        <TableCell className="tabular text-right text-sm font-medium">
                          <Outstanding invoice={invoice} />
                        </TableCell>
                        <TableCell>
                          <InvoiceStatusBadge status={invoice.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* <768px — kartu bertumpuk. Tujuh kolom tak punya bentuk jujur di 390px. */}
            <ul className="divide-y divide-border md:hidden">
              {invoices.map((invoice) => (
                <li key={invoice.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2">
                      {showSelection ? (
                        <Checkbox
                          className="mt-0.5"
                          checked={selectedIds.includes(invoice.id)}
                          onCheckedChange={(next) => toggle(invoice.id, next === true)}
                          disabled={!payableById.has(invoice.id)}
                          aria-label={`Pilih invoice ${invoice.docNo}`}
                        />
                      ) : null}
                      <p className="tabular truncate text-sm font-medium">{invoice.docNo}</p>
                    </div>
                    <InvoiceStatusBadge status={invoice.status} />
                  </div>

                  <p className="tabular mt-1.5 text-base font-medium tracking-tight">
                    <Outstanding invoice={invoice} />
                    <span className="ml-1.5 text-xs font-normal text-hint">sisa</span>
                  </p>

                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <Row label="Terbit">
                      <IssuedAt invoice={invoice} />
                    </Row>
                    <Row label="Jatuh tempo">
                      <DueDate invoice={invoice} />
                    </Row>
                    <Row label="Nilai">{formatCurrency(invoice.totalAmount)}</Row>
                    <Row label="Dibayar">{formatCurrency(invoice.paidAmount)}</Row>
                  </dl>
                </li>
              ))}
            </ul>

            {/*
              Jumlah SELURUHNYA dari `metadata`, bukan `invoices.length`: daftar ini
              dipotong satu halaman, dan menuliskan panjang array akan melaporkan 50 untuk
              outlet yang punya 80 tagihan beredar — persis outlet yang paling perlu
              ditagih.
            */}
            {metadata && metadata.totalElements > invoices.length ? (
              <p className="text-xs text-hint">
                Menampilkan <span className="tabular">{formatNumber(invoices.length)}</span>{" "}
                dari <span className="tabular">{formatNumber(metadata.totalElements)}</span>{" "}
                invoice beredar.
              </p>
            ) : null}

            {/*
              Bar aksi menyebut BERAPA yang dipilih dan berapa nilainya — pola bar lengket
              `owner/pricing/[id]` dan packing list. Angkanya disebut di sini, bukan hanya
              di dalam dialog, supaya owner bisa memeriksa centangannya terhadap daftar
              yang sedang ia baca sebelum dialognya menutupi layar.
            */}
            {showSelection ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-3 py-2.5">
                <p className="text-sm">
                  {selected.length === 0 ? (
                    <span className="text-muted-foreground">
                      Centang invoice yang dibayar untuk mencatat pembayaran.
                    </span>
                  ) : (
                    <>
                      <span className="tabular font-medium">
                        {formatNumber(selected.length)}
                      </span>{" "}
                      invoice dipilih ·{" "}
                      <span className="tabular font-medium">
                        {formatCurrency(selectedOutstanding(selected))}
                      </span>
                    </>
                  )}
                </p>
                <Button
                  type="button"
                  size="sm"
                  disabled={selected.length === 0}
                  onClick={() => setDialogOpen(true)}
                >
                  <Wallet className="size-4" />
                  Catat pembayaran
                </Button>
              </div>
            ) : null}
          </>
        )}
      </CardContent>

      {/* Dialog dirender hanya bila izinnya ada — bukan dirender lalu disembunyikan. */}
      {canRecordPayment ? (
        <RecordPaymentDialog
          open={dialogOpen}
          outletId={outletId}
          outletName={outletName}
          selected={selected}
          onClose={() => setDialogOpen(false)}
          onDone={() => {
            setDialogOpen(false);
            // Centangan dilepas setelah tersimpan: baris-baris itu sudah berubah, dan
            // membiarkannya tercentang mengundang pembayaran kedua atas tagihan yang
            // baru saja lunas.
            setSelectedIds([]);
          }}
        />
      ) : null}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-hint">{label}</dt>
      <dd className="tabular">{children}</dd>
    </div>
  );
}

/**
 * `issuedAt` adalah KEJADIAN ber-jam-dinding → dibaca memakai `createdTz` dokumennya,
 * sebab invoice bisa terbit di zona mana pun (keputusan terkunci 8).
 */
function IssuedAt({ invoice }: { invoice: Invoice }) {
  if (!invoice.issuedAt) return <span className="text-hint">—</span>;
  return <>{formatDate(invoice.issuedAt, invoice.createdTz)}</>;
}

/**
 * `dueDate` sebaliknya: TANGGAL tempo (`LocalDate`, tanpa jam) → `formatDate` tanpa zona,
 * yang di WIB bisa memundurkannya sehari. `null` berarti tunai/tanpa tempo — bukan
 * tanggal yang hilang, jadi ia tidak ditulis "—".
 */
function DueDate({ invoice }: { invoice: Invoice }) {
  if (!invoice.dueDate) return <span className="text-hint">tanpa tempo</span>;
  return <>{formatDate(invoice.dueDate)}</>;
}

/**
 * Sisa tagihan dibaca dari `outstandingAmount` BACKEND — layar tidak mengurangkan
 * `totalAmount − paidAmount` sendiri (§8.4, conventions.md §1). Keduanya angka uang, dan
 * pengurangan di layar melahirkan sumber kebenaran kedua yang menyimpang begitu backend
 * memperhitungkan sesuatu yang tak terlihat dari kedua kolom itu.
 *
 * Field-nya opsional di kontrak, dan bila memang tak dikirim jawabannya "—", BUKAN
 * `formatCurrency(undefined)` yang berbunyi "Rp 0" — nol di kolom sisa berarti lunas, dan
 * itu kebalikan dari keadaan setiap baris yang muncul di daftar ini.
 */
function Outstanding({ invoice }: { invoice: Invoice }) {
  if (typeof invoice.outstandingAmount !== "number") {
    return <span className="text-hint">—</span>;
  }
  return <>{formatCurrency(invoice.outstandingAmount)}</>;
}

const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  UNPAID: "Belum dibayar",
  PARTIAL: "Dibayar sebagian",
  PAID: "Lunas",
  VOID: "Batal",
};

const INVOICE_STATUS_VARIANT: Record<InvoiceStatus, "warning" | "success" | "muted"> = {
  UNPAID: "warning",
  PARTIAL: "warning",
  PAID: "success",
  VOID: "muted",
};

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <Badge variant={INVOICE_STATUS_VARIANT[status]}>{INVOICE_STATUS_LABEL[status]}</Badge>;
}

/**
 * Kosong di sini berarti hal yang sama dengan kosong di daftar utama: outlet ini LUNAS.
 * Kalimatnya wajib mengatakannya, sebab kartu kosong pada halaman yang justru dibuka dari
 * baris berpiutang paling mudah dibaca sebagai data yang gagal datang.
 */
function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <CheckCircle2 aria-hidden className="size-7 text-success-strong" />
      <p className="text-sm font-medium">Tidak ada invoice beredar</p>
      <p className="max-w-sm text-xs text-muted-foreground">
        Seluruh tagihan outlet ini sudah lunas. Invoice yang sudah dibayar dan yang
        dibatalkan memang tidak ditampilkan di sini.
      </p>
    </div>
  );
}
