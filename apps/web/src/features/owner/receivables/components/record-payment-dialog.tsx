"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Loader2, Wallet } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { NumericInput } from "@/shared/ui/numeric-input";
import { recordOfficePaymentAction } from "../actions";
import {
  OFFICE_PAYMENT_METHODS,
  OFFICE_PAYMENT_METHOD_LABEL,
  deviceTimeZone,
  emptyOfficePaymentForm,
  selectedOutstanding,
  totalOf,
  usesCash,
  usesTransfer,
  validateOfficePayment,
} from "../form";
import { allocationPreview } from "../selectors";
import type { OfficePaymentFormValues, OfficePaymentMethod, PayableInvoiceView } from "../types";

/**
 * Catat pembayaran kantor — DIALOG KONSEKUENSI, bukan panel.
 *
 * Ia menerbitkan dokumen ber-nomor dan MENUTUP tagihan; panel geser yang bisa ditutup
 * dengan Esc di tengah pengisian memperlakukan uang seperti sunting biasa. Aturan yang
 * sama sudah dipakai `close-trip-dialog` dan dialog ganti password di `owner/users`:
 * aksi berkonsekuensi-beda punya dialognya sendiri.
 *
 * Yang WAJIB ada di sini, dan alasan komponen ini bukan sekadar form:
 *
 * 1. **Σ sisa tagihan terpilih disebut**, dan nominal yang melebihinya ditolak SEBELUM
 *    dikirim. Kelebihan bayar yang baru ditolak server memaksa owner mengetik ulang
 *    seluruh isian.
 * 2. **Akibatnya disebut sebelum Simpan** — invoice mana yang tertutup dan berapa sisanya
 *    setelah pembayaran ini. Owner yang baru mengetahui uangnya mendarat di invoice yang
 *    salah setelah kuitansi terbit harus membatalkannya, dan pembatalan meninggalkan
 *    jejaknya sendiri di riwayat.
 * 3. **Tanpa tombol unggah bukti.** Backend belum punya penyimpanan berkas (T-13);
 *    menawarkannya membuat owner mengira bukti transfernya tersimpan padahal tak pernah
 *    terkirim. Yang tercatat sebagai jejak adalah `transferRef`, dan ia wajib.
 */
export function RecordPaymentDialog({
  open,
  outletId,
  outletName,
  selected,
  onClose,
  onDone,
}: {
  open: boolean;
  outletId: string;
  outletName?: string | null;
  /** Invoice yang DICENTANG di kartu tagihan — seluruhnya terlihat di layar yang sama. */
  selected: PayableInvoiceView[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState<OfficePaymentFormValues>(emptyOfficePaymentForm);
  const [error, setError] = useState<string | null>(null);
  /** Pesan per-isian: dari validasi lokal MAUPUN `errors.fields` milik backend. */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const patch = (next: Partial<OfficePaymentFormValues>) => {
    setValues((prev) => ({ ...prev, ...next }));
    setFieldErrors({});
    setError(null);
  };

  const close = () => {
    setValues(emptyOfficePaymentForm());
    setFieldErrors({});
    setError(null);
    onClose();
  };

  const batas = selectedOutstanding(selected);
  const total = totalOf(values);
  /**
   * Pratinjau dihitung dari nominal yang SAH saja. Menghitungnya pada nominal yang
   * melebihi batas akan memajang alokasi yang mustahil terjadi — server menolak
   * pengirimannya — tepat di tempat yang seharusnya menerangkan akibat.
   */
  const preview = total > 0 && total <= batas ? allocationPreview(selected, total) : null;

  const submit = () => {
    const errors = validateOfficePayment(values, selected);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await recordOfficePaymentAction({
        outletId,
        selectedInvoiceIds: selected.map((inv) => inv.id),
        values,
        // Zona PERANGKAT, dibaca di klien: Server Action berjalan di server yang UTC.
        timeZone: deviceTimeZone(),
      });

      if (result.ok) {
        close();
        onDone();
        return;
      }
      setFieldErrors(result.fieldErrors ?? {});
      setError(result.error);
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">Catat pembayaran</DialogTitle>
          <DialogDescription>
            Pembayaran {outletName ?? "outlet ini"} yang diterima langsung di kantor —
            transfer ke rekening atau tunai yang diserahkan. Kuitansinya tidak menempel
            pada trip mana pun.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Angka yang menjadi batas atas seluruh isian di bawah, disebut lebih dulu. */}
          <dl className="rounded-md border border-border bg-muted/40 px-3 py-2.5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Invoice dipilih</dt>
              <dd className="tabular">{formatNumber(selected.length)}</dd>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-2 font-medium">
              <dt>Sisa tagihan terpilih</dt>
              <dd className="tabular">{formatCurrency(batas)}</dd>
            </div>
          </dl>

          <div className="space-y-1.5">
            <Label htmlFor="pay-method">
              Metode pembayaran
              <span aria-hidden className="text-danger-strong">
                {" "}
                *
              </span>
            </Label>
            {/*
              Tanpa nilai awal — metode menentukan angka mana yang tercatat sebagai tunai
              dan mana sebagai transfer, dan salah kolom baru ketahuan saat rekonsiliasi
              rekening. Isian nominalnya baru muncul setelah maksudnya dipilih.
            */}
            <Select
              value={values.method || undefined}
              onValueChange={(next) =>
                patch({ method: next as OfficePaymentMethod, cash: "", transfer: "" })
              }
              disabled={pending}
            >
              <SelectTrigger id="pay-method" className="w-full" aria-invalid={Boolean(fieldErrors.method)}>
                <SelectValue placeholder="Pilih metode" />
              </SelectTrigger>
              <SelectContent>
                {OFFICE_PAYMENT_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    {OFFICE_PAYMENT_METHOD_LABEL[method]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.method} />
          </div>

          {usesCash(values.method) ? (
            <div className="space-y-1.5">
              <Label htmlFor="pay-cash">Nominal tunai</Label>
              <NumericInput
                id="pay-cash"
                mode="integer"
                prefix="Rp"
                placeholder="500.000"
                value={values.cash}
                onValueChange={(masked) => patch({ cash: masked })}
                disabled={pending}
                aria-invalid={Boolean(fieldErrors.cashAmount)}
              />
              <FieldError message={fieldErrors.cashAmount} />
            </div>
          ) : null}

          {usesTransfer(values.method) ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="pay-transfer">Nominal transfer</Label>
                <NumericInput
                  id="pay-transfer"
                  mode="integer"
                  prefix="Rp"
                  placeholder="540.000"
                  value={values.transfer}
                  onValueChange={(masked) => patch({ transfer: masked })}
                  disabled={pending}
                  aria-invalid={Boolean(fieldErrors.transferAmount)}
                />
                <FieldError message={fieldErrors.transferAmount} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pay-ref">
                  Nomor referensi transfer
                  <span aria-hidden className="text-danger-strong">
                    {" "}
                    *
                  </span>
                </Label>
                <Input
                  id="pay-ref"
                  placeholder="BCA-20260815-8842"
                  value={values.transferRef}
                  onChange={(e) => patch({ transferRef: e.target.value })}
                  disabled={pending}
                  aria-invalid={Boolean(fieldErrors.transferRef)}
                />
                {fieldErrors.transferRef ? (
                  <FieldError message={fieldErrors.transferRef} />
                ) : (
                  /*
                    Disebut alasannya, bukan hanya diberi tanda wajib: ini SATU-SATUNYA
                    jejak yang menghubungkan baris kuitansi ke mutasi rekening — bukti
                    transfer belum bisa diunggah ke mana pun (T-13).
                  */
                  <p className="text-xs text-hint">
                    Satu-satunya jejak yang menautkan kuitansi ini ke mutasi rekening.
                    Bukti transfer belum bisa dilampirkan.
                  </p>
                )}
              </div>
            </>
          ) : null}

          {/*
            KONSEKUENSI, disebut sebelum Simpan — pola `close-trip-dialog`. Dilabeli
            PERKIRAAN dengan sengaja: pembagian uang ke tiap invoice diputuskan server,
            dan menampilkannya sebagai kepastian akan berbohong pada baris yang berubah
            oleh sesi lain sejak halaman ini dimuat.
          */}
          {preview ? (
            <div aria-live="polite" className="rounded-md border border-border px-3 py-2.5">
              <p className="text-xs font-medium text-muted-foreground">
                Perkiraan setelah pembayaran ini
              </p>

              <ul className="mt-2 space-y-1.5">
                {preview.rows.map((row) => (
                  <li key={row.invoiceId} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="tabular truncate">{row.docNo}</span>
                    <span className="flex shrink-0 items-baseline gap-2">
                      <span className="tabular">{formatCurrency(row.allocatedAmount)}</span>
                      {row.willClose ? (
                        <span className="inline-flex items-center gap-1 rounded bg-success-soft px-1.5 py-0.5 text-xs text-success-strong">
                          <CheckCircle2 aria-hidden className="size-3" />
                          lunas
                        </span>
                      ) : (
                        <span className="text-xs text-hint">
                          sisa <span className="tabular">{formatCurrency(row.remainingOutstanding)}</span>
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              <p className="mt-2.5 border-t border-border pt-2 text-sm">
                {preview.closedCount > 0 ? (
                  <>
                    <span className="tabular font-semibold">
                      {formatNumber(preview.closedCount)}
                    </span>{" "}
                    invoice akan tertutup.{" "}
                  </>
                ) : null}
                Sisa tagihan terpilih menjadi{" "}
                <span className="tabular font-semibold">
                  {formatCurrency(preview.remainingTotal)}
                </span>
                .
              </p>

              <p className="mt-1.5 text-xs text-hint">
                Pembagian ke tiap invoice (tertua dulu) ditetapkan server saat disimpan.
              </p>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="pay-notes">Catatan (opsional)</Label>
            <Textarea
              id="pay-notes"
              placeholder="mis. pelunasan Juli, ditransfer pemilik outlet."
              value={values.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              disabled={pending}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={pending}>
            Batal
          </Button>
          {/*
            Tombol mati selama nominalnya belum bisa dipertanggungjawabkan: nol, melebihi
            sisa tagihan, atau tak ada invoice yang dicentang. Dialog tidak mengirim
            permintaan yang sudah pasti ditolak.
          */}
          <Button
            type="button"
            onClick={submit}
            disabled={pending || selected.length === 0 || total <= 0 || total > batas}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                Menyimpan…
              </>
            ) : (
              <>
                <Wallet className="size-4" />
                Simpan pembayaran
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs text-danger-strong">
      {message}
    </p>
  );
}
