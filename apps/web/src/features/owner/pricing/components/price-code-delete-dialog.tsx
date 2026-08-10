"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import type { PriceCode } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deletePriceCodeAction } from "../actions";

/**
 * Konfirmasi hapus price code.
 *
 * Konsekuensi sebenarnya disebut lebih dulu: outlet yang memakainya akan KEMBALI KE
 * HARGA DASAR. Itu bukan "data hilang" melainkan perubahan harga jual di lapangan —
 * kalimat generik "tindakan ini tidak bisa dibatalkan" tidak memberi tahu apa pun
 * tentang itu.
 *
 * Bila masih dipakai, backend MENOLAK (400 `VALIDATION_FAILED`). Penolakan itu
 * ditampilkan sebagai jalan keluar yang bisa ditindak — pindahkan outletnya dulu —
 * bukan sebagai kegagalan buntu (pola `category-delete-dialog.tsx`).
 */
export function PriceCodeDeleteDialog({
  priceCode,
  onClose,
  onDone,
}: {
  priceCode: PriceCode | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [stillInUse, setStillInUse] = useState(false);

  const close = () => {
    setError(null);
    setStillInUse(false);
    onClose();
  };

  const confirm = () => {
    if (!priceCode) return;
    setError(null);
    setStillInUse(false);
    startTransition(async () => {
      const result = await deletePriceCodeAction(priceCode.id);
      if (result.ok) {
        onDone();
        return;
      }
      setStillInUse(result.code === "VALIDATION_FAILED");
      setError(result.error);
    });
  };

  const inUse = (priceCode?.outletCount ?? 0) > 0;

  return (
    <Dialog open={Boolean(priceCode)} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="sm:max-w-md">
        {priceCode ? (
          <>
            <DialogHeader>
              <span
                aria-hidden
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger-strong"
              >
                <Trash2 className="size-4" />
              </span>
              <DialogTitle className="font-display">
                Hapus price code {priceCode.code} · {priceCode.name}?
              </DialogTitle>
              <DialogDescription>
                Seluruh harga khusus di dalamnya ikut hilang. Produk yang tadinya
                berharga khusus akan dijual dengan harga dasar.
              </DialogDescription>
            </DialogHeader>

            {/* Konsekuensi yang paling mudah terlewat: bukan datanya, tapi HARGA JUAL
                outlet yang memakainya. Disebut sebelum tombol, bukan setelah ditolak. */}
            <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              {inUse ? (
                <>
                  <span className="tabular font-medium text-foreground">
                    {priceCode.outletCount} outlet
                  </span>{" "}
                  masih memakai price code ini. Pindahkan dulu outletnya — selama masih
                  dipakai, penghapusan akan ditolak.
                </>
              ) : (
                <>Belum ada outlet yang memakainya, jadi tidak ada harga jual yang berubah.</>
              )}
            </p>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p>{error}</p>
                  {stillInUse ? (
                    <Link
                      href="/owner/outlets"
                      className="mt-1 inline-block font-medium underline underline-offset-4"
                    >
                      Buka daftar outlet
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}

            <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              <Button variant="destructive" disabled={pending} onClick={confirm}>
                {pending ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : null}
                Ya, hapus price code
              </Button>
              <Button variant="ghost" disabled={pending} onClick={close}>
                Batal
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
