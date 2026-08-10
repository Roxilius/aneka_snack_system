"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import type { Outlet } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteOutletAction } from "../actions";

/**
 * Konfirmasi hapus outlet (soft delete).
 *
 * SENGAJA TIDAK mewarisi peringatan dialog hapus produk. Kode SKU produk tidak bisa
 * didaur ulang karena `products.sku` UNIQUE global menembus baris ter-soft-delete;
 * `outlets.code` adalah UNIQUE biasa, jadi kodenya BOLEH dipakai lagi. Menyalin
 * peringatan itu ke sini akan menakut-nakuti owner soal jebakan yang tidak ada, dan
 * peringatan yang terbukti keliru membuat peringatan berikutnya ikut diabaikan.
 *
 * Yang justru perlu disebut: apa yang hilang (daftar, rute) dan apa yang tetap utuh
 * (riwayat kunjungan, invoice lama) — sebab itulah yang ditakutkan owner saat menghapus
 * outlet yang sudah lama bertransaksi.
 */
export function OutletDeleteDialog({
  outlet,
  onClose,
  onDone,
}: {
  outlet: Outlet | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onClose();
  };

  const confirm = () => {
    if (!outlet) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteOutletAction(outlet.id);
      if (result.ok) {
        onDone();
        return;
      }
      setError(result.error);
    });
  };

  return (
    <Dialog open={Boolean(outlet)} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="sm:max-w-md">
        {outlet ? (
          <>
            <DialogHeader>
              <span
                aria-hidden
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger-strong"
              >
                <Trash2 className="size-4" />
              </span>
              <DialogTitle className="font-display">Hapus outlet {outlet.name}?</DialogTitle>
              <DialogDescription>
                Outlet hilang dari daftar dan dari rute kunjungan sales. Ia tidak bisa lagi
                dipilih saat membuat transaksi baru.
              </DialogDescription>
            </DialogHeader>

            <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              Riwayat kunjungan dan invoice lama outlet ini <strong>tetap utuh</strong> —
              termasuk piutang yang belum lunas. Kode outlet
              {outlet.code ? (
                <>
                  {" "}
                  <span className="tabular font-medium">{outlet.code}</span>
                </>
              ) : null}{" "}
              juga bisa dipakai lagi oleh outlet baru setelah ini.
            </p>

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            ) : null}

            <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              <Button variant="destructive" disabled={pending} onClick={confirm}>
                {pending ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : null}
                Ya, hapus outlet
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
