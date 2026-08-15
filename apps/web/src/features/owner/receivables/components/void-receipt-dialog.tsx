"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Ban, Loader2 } from "lucide-react";
import type { Receipt } from "@anekasnack/types";
import { formatCurrency, formatNumber } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { voidReceiptAction } from "../actions";

/**
 * Batalkan penerimaan uang yang salah dicatat (`POST /receipts/{id}/void`).
 *
 * Dialognya sendiri, bukan menumpang menu baris: konsekuensinya berlawanan arah dengan
 * seluruh aksi lain di layar ini — ia MEMBUKA KEMBALI tagihan yang tampak lunas. Aturan
 * `owner/users` berlaku penuh (aksi berkonsekuensi-beda tidak digabung), dan alasannya
 * sama: yang membedakan bukan jumlah kliknya, melainkan apa yang harus dibaca pengguna
 * sebelum klik terakhir.
 *
 * **Akibatnya disebut sebelum dikirim**, pola `close-trip-dialog`: invoice mana yang
 * kembali terbuka dan berapa. Angkanya dari `allocations` milik kuitansi itu — apa yang
 * BENAR-BENAR dialokasikan server saat kuitansi terbit, bukan perkiraan layar.
 */
export function VoidReceiptDialog({
  receipt,
  outletId,
  onClose,
  onDone,
}: {
  /** `null` = dialog tertutup. */
  receipt: Receipt | null;
  outletId: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  /**
   * `RECEIPT_ALREADY_VOID` — sesi lain sudah membatalkannya. Percobaan kedua pasti gagal
   * dengan cara yang sama, jadi tombolnya mati alih-alih mengundang owner menekannya lagi.
   */
  const [sudahBatal, setSudahBatal] = useState(false);

  const close = () => {
    setReason("");
    setError(null);
    setFieldError(null);
    setSudahBatal(false);
    onClose();
  };

  const alasan = reason.trim();

  const confirm = () => {
    if (!receipt || !alasan) return;
    setError(null);
    setFieldError(null);
    startTransition(async () => {
      const result = await voidReceiptAction(receipt.id, outletId, alasan);
      if (result.ok) {
        close();
        onDone();
        return;
      }
      setSudahBatal(result.code === "RECEIPT_ALREADY_VOID");
      setFieldError(result.fieldErrors?.reason ?? null);
      setError(result.error);
    });
  };

  return (
    <Dialog open={Boolean(receipt)} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {receipt ? (
          <>
            <DialogHeader>
              <span
                aria-hidden
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger-strong"
              >
                <Ban className="size-4" />
              </span>
              <DialogTitle className="font-display">
                Batalkan pembayaran {receipt.docNo}?
              </DialogTitle>
              <DialogDescription>
                Penerimaan sebesar {formatCurrency(receipt.totalAmount)} dianggap tidak
                pernah terjadi. Barisnya TETAP ada di riwayat, ditandai batal — jejak bahwa
                uang ini pernah dicatat tidak dihapus.
              </DialogDescription>
            </DialogHeader>

            {/*
              AKIBAT, disebut sebelum dikirim. `allocations` adalah pembagian yang
              benar-benar dilakukan server saat kuitansi terbit, jadi inilah tagihan yang
              persis kembali terbuka — bukan tebakan.
            */}
            {receipt.allocations.length > 0 ? (
              <div className="rounded-md border border-border px-3 py-2.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Tagihan yang kembali terbuka
                </p>
                <ul className="mt-2 space-y-1.5">
                  {receipt.allocations.map((alloc) => (
                    <li
                      key={alloc.invoiceId}
                      className="flex items-baseline justify-between gap-3 text-sm"
                    >
                      <span className="tabular truncate">
                        {alloc.invoiceDocNo ?? alloc.invoiceId}
                      </span>
                      <span className="tabular shrink-0">
                        {formatCurrency(alloc.allocatedAmount)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2.5 border-t border-border pt-2 text-sm">
                  Piutang outlet naik kembali sebesar{" "}
                  <span className="tabular font-semibold">
                    {formatCurrency(receipt.totalAmount)}
                  </span>{" "}
                  pada{" "}
                  <span className="tabular">{formatNumber(receipt.allocations.length)}</span>{" "}
                  invoice.
                </p>
              </div>
            ) : (
              /*
                Kuitansi tanpa alokasi memang mungkin (mis. walk-in yang tak menutup
                tagihan apa pun). Dikatakan apa adanya — kotak akibat yang kosong terbaca
                seperti data yang gagal dimuat.
              */
              <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
                Kuitansi ini tidak dialokasikan ke invoice mana pun, jadi tidak ada tagihan
                yang kembali terbuka.
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="void-reason">
                Alasan pembatalan
                <span aria-hidden className="text-danger-strong">
                  {" "}
                  *
                </span>
              </Label>
              <Textarea
                id="void-reason"
                placeholder="mis. salah outlet — transfer ini milik Toko Melati."
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setFieldError(null);
                }}
                disabled={pending || sudahBatal}
                aria-invalid={Boolean(fieldError)}
              />
              {fieldError ? (
                <p role="alert" className="text-xs text-danger-strong">
                  {fieldError}
                </p>
              ) : (
                /*
                  Alasannya wajib, dan pantas dijelaskan kenapa: void tidak menggerakkan
                  stok, jadi ia tak tertangkap opname van mana pun. Kalimat ini
                  satu-satunya keterangan yang tertinggal saat rekonsiliasi
                  mempertanyakan setoran yang menyusut.
                */
                <p className="text-xs text-hint">
                  Wajib diisi. Ini satu-satunya keterangan yang tersimpan tentang kenapa
                  penerimaan ini dibatalkan.
                </p>
              )}
            </div>

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>
                  {error}
                  {sudahBatal ? " Muat ulang halaman untuk melihat keadaan terbarunya." : ""}
                </span>
              </p>
            ) : null}

            <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              <Button
                variant="destructive"
                onClick={confirm}
                disabled={pending || !alasan || sudahBatal}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : null}
                Ya, batalkan pembayaran
              </Button>
              <Button variant="ghost" onClick={close} disabled={pending}>
                Batal
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
