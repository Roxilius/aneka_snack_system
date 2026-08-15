"use client";

import { useState } from "react";
import { Ban, Inbox } from "lucide-react";
import type { PageMetadata, Receipt } from "@anekasnack/types";
import { formatCurrency, formatDate, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { VoidReceiptDialog } from "./void-receipt-dialog";

/**
 * Riwayat penerimaan uang satu outlet (`GET /receipts?outletId=`, §8.5).
 *
 * **Kuitansi `VOID` TETAP dipajang, ditandai jelas.** Ini uang: jejak bahwa sebuah
 * penerimaan pernah dicatat lalu dibatalkan justru bagian yang harus terlihat — daftar
 * yang membuangnya membuat kuitansi yang salah dicatat lenyap tanpa bekas, dan owner yang
 * bertanya "ke mana perginya pembayaran yang tadi saya catat" tak menemukan apa pun.
 * Yang wajib mengabaikan baris `VOID` adalah perhitungan piutang, dan itu urusan backend.
 *
 * Komponen KLIEN karena barisnya menawarkan aksi ber-dialog. Datanya tetap dimuat di
 * Server Component dan diteruskan sebagai prop — halaman yang memutuskan apa yang
 * boleh dilihat, kartu ini hanya menampilkannya.
 */
export function ReceiptHistoryCard({
  receipts,
  metadata,
  outletId,
  canVoid,
  errorSlot,
}: {
  /** `undefined` = gagal dimuat. Kartunya TETAP dirender; `errorSlot` yang menerangkan. */
  receipts?: Receipt[];
  metadata?: PageMetadata;
  outletId: string;
  /**
   * `receipt:void` — OWNER-saja, keluarga izin yang BERBEDA dari yang menjaga halaman
   * ini. Tanpa izin itu tombolnya tidak ada sama sekali, bukan ada lalu ditolak server.
   */
  canVoid: boolean;
  errorSlot?: React.ReactNode;
}) {
  const [voidTarget, setVoidTarget] = useState<Receipt | null>(null);

  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Riwayat Pembayaran</CardTitle>
        {receipts && receipts.length > 0 ? (
          <span className="text-xs text-hint">
            <span className="tabular">{formatNumber(receipts.length)}</span> kuitansi
          </span>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3">
        {!receipts ? (
          errorSlot
        ) : receipts.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {/* ≥768px — tabel penuh, yang bergulir tabelnya SENDIRI bukan halaman. */}
            <div className="hidden md:block">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="min-w-40">Dokumen</TableHead>
                      <TableHead className="w-28">Tanggal</TableHead>
                      <TableHead className="w-32 text-right">Tunai</TableHead>
                      <TableHead className="w-32 text-right">Transfer</TableHead>
                      <TableHead className="min-w-36">Referensi</TableHead>
                      <TableHead className="w-28">Status</TableHead>
                      {canVoid ? <TableHead className="w-28" /> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {receipts.map((receipt) => (
                      <TableRow key={receipt.id}>
                        <TableCell className="tabular text-sm font-medium">
                          {receipt.docNo}
                        </TableCell>
                        <TableCell className="tabular text-sm text-muted-foreground">
                          <ReceivedAt receipt={receipt} />
                        </TableCell>
                        <TableCell className="tabular text-right text-sm">
                          {formatCurrency(receipt.cashAmount)}
                        </TableCell>
                        <TableCell className="tabular text-right text-sm">
                          {formatCurrency(receipt.transferAmount)}
                        </TableCell>
                        <TableCell className="text-sm">
                          <TransferRef receipt={receipt} />
                        </TableCell>
                        <TableCell>
                          <StatusBadge receipt={receipt} />
                        </TableCell>
                        {canVoid ? (
                          <TableCell className="text-right">
                            <VoidButton receipt={receipt} onVoid={setVoidTarget} />
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* <768px — kartu bertumpuk; tujuh kolom tak punya bentuk jujur di 390px. */}
            <ul className="divide-y divide-border md:hidden">
              {receipts.map((receipt) => (
                <li key={receipt.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="tabular truncate text-sm font-medium">{receipt.docNo}</p>
                    <StatusBadge receipt={receipt} />
                  </div>

                  <p className="tabular mt-1.5 text-base font-medium tracking-tight">
                    {formatCurrency(receipt.totalAmount)}
                  </p>

                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <Row label="Tanggal">
                      <ReceivedAt receipt={receipt} />
                    </Row>
                    <Row label="Tunai">{formatCurrency(receipt.cashAmount)}</Row>
                    <Row label="Transfer">{formatCurrency(receipt.transferAmount)}</Row>
                    <Row label="Referensi">
                      <TransferRef receipt={receipt} />
                    </Row>
                  </dl>

                  {/*
                    Alasan pembatalan dipajang pada baris yang batal — tanpa itu, badge
                    "Dibatalkan" memberi tahu BAHWA uangnya dianggap tak pernah masuk
                    tanpa satu pun keterangan kenapa, dan itulah pertanyaan pertama
                    siapa pun yang membacanya.
                  */}
                  {receipt.status === "VOID" && receipt.voidReason ? (
                    <p className="mt-2 rounded bg-muted px-2 py-1.5 text-xs text-muted-foreground">
                      {receipt.voidReason}
                    </p>
                  ) : null}

                  {canVoid ? (
                    <div className="mt-2">
                      <VoidButton receipt={receipt} onVoid={setVoidTarget} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>

            {/* Keterangan void pada tampilan tabel — di bawah, agar kolomnya tetap ramping. */}
            <VoidReasons receipts={receipts} />

            {metadata && metadata.totalElements > receipts.length ? (
              <p className="text-xs text-hint">
                Menampilkan <span className="tabular">{formatNumber(receipts.length)}</span>{" "}
                dari <span className="tabular">{formatNumber(metadata.totalElements)}</span>{" "}
                kuitansi.
              </p>
            ) : null}
          </>
        )}
      </CardContent>

      <VoidReceiptDialog
        receipt={voidTarget}
        outletId={outletId}
        onClose={() => setVoidTarget(null)}
        onDone={() => setVoidTarget(null)}
      />
    </Card>
  );
}

/**
 * Baris yang SUDAH batal tidak menawarkan tombolnya — aksi yang pasti ditolak server
 * (`RECEIPT_ALREADY_VOID`) tidak dipajang.
 */
function VoidButton({
  receipt,
  onVoid,
}: {
  receipt: Receipt;
  onVoid: (receipt: Receipt) => void;
}) {
  if (receipt.status === "VOID") return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-danger-strong hover:text-danger-strong"
      onClick={() => onVoid(receipt)}
    >
      <Ban className="size-4" />
      Batalkan
    </Button>
  );
}

function VoidReasons({ receipts }: { receipts: Receipt[] }) {
  const voided = receipts.filter((r) => r.status === "VOID" && r.voidReason);
  if (voided.length === 0) return null;

  return (
    <dl className="hidden space-y-1.5 rounded-md bg-muted px-3 py-2.5 text-xs md:block">
      {voided.map((receipt) => (
        <div key={receipt.id} className="flex gap-2">
          <dt className="tabular shrink-0 font-medium">{receipt.docNo}</dt>
          <dd className="text-muted-foreground">dibatalkan — {receipt.voidReason}</dd>
        </div>
      ))}
    </dl>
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
 * `receivedAt` adalah KEJADIAN ber-jam-dinding → dibaca memakai `createdTz` DOKUMENNYA,
 * bukan zona pembaca: kuitansi bisa dicatat di zona mana pun, dan tanggal yang bergeser
 * sehari pada dokumen uang adalah tanggal yang salah (keputusan terkunci 8).
 */
function ReceivedAt({ receipt }: { receipt: Receipt }) {
  return <>{formatDate(receipt.receivedAt, receipt.createdTz)}</>;
}

/**
 * Kuitansi tunai murni memang TIDAK punya referensi — itu bukan data yang hilang, jadi
 * ia tidak ditulis "—" yang berbunyi seperti kolom yang gagal terisi.
 */
function TransferRef({ receipt }: { receipt: Receipt }) {
  if (receipt.transferAmount <= 0) return <span className="text-hint">tunai</span>;
  if (!receipt.transferRef) return <span className="text-hint">—</span>;
  return <span className="tabular">{receipt.transferRef}</span>;
}

function StatusBadge({ receipt }: { receipt: Receipt }) {
  if (receipt.status === "VOID") return <Badge variant="muted">Dibatalkan</Badge>;
  return <Badge variant="success">Sah</Badge>;
}

/**
 * Kosong di sini berarti outlet ini belum pernah membayar sepeser pun — BUKAN bahwa
 * pembayarannya gagal dimuat. Kartu kosong pada halaman yang dibuka dari baris berpiutang
 * paling mudah dibaca sebagai data yang tak datang, jadi kalimatnya wajib mengatakannya.
 */
function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <Inbox aria-hidden className="size-7 text-muted-foreground" />
      <p className="text-sm font-medium">Belum ada pembayaran tercatat</p>
      <p className="max-w-sm text-xs text-muted-foreground">
        Pembayaran yang diterima di kantor maupun lewat sales di lapangan akan muncul di
        sini, termasuk yang kemudian dibatalkan.
      </p>
    </div>
  );
}
