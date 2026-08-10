"use client";

import { useState, useTransition } from "react";
import { AlertCircle, AlertTriangle, Loader2, Trash2 } from "lucide-react";
import type { Product } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteProductAction, setProductActiveAction } from "../actions";

/**
 * Konfirmasi hapus produk.
 *
 * Sengaja BUKAN "Yakin hapus?". Yang perlu diketahui owner sebelum menekan tombol adalah
 * konsekuensi yang tak bisa dibatalkan: `sku` UNIQUE **global** di DB termasuk baris
 * ter-soft-delete (§4.4), jadi kode produk yang dihapus TIDAK bisa dipakai ulang —
 * bahkan untuk produk yang sama bila kelak didaftarkan lagi. Itulah jebakan nyatanya,
 * dan itulah kalimat yang ditonjolkan.
 *
 * "Nonaktifkan saja" berdiri sejajar dengan Hapus karena hampir setiap kali owner
 * sebenarnya hanya ingin menghentikan penjualan sementara.
 */
export function ProductDeleteDialog({
  product,
  canToggleActive,
  onClose,
  onDone,
}: {
  product: Product | null;
  canToggleActive: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        onDone();
        return;
      }
      setError(result.error ?? "Terjadi kesalahan, coba lagi.");
    });
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogContent className="sm:max-w-md">
        {product ? (
          <>
            <DialogHeader>
              <span
                aria-hidden
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger-strong"
              >
                <Trash2 className="size-4" />
              </span>
              <DialogTitle className="font-display">Hapus {product.name}?</DialogTitle>
              <DialogDescription>
                Produk disembunyikan dari daftar dan tidak bisa dijual lagi. Riwayat penjualan dan
                invoice lama tetap utuh.
              </DialogDescription>
            </DialogHeader>

            <p className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning-strong">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Kode SKU <span className="tabular font-semibold">{product.sku}</span>{" "}
                <strong className="font-semibold">tidak bisa dipakai ulang</strong> setelah dihapus.
                {canToggleActive
                  ? " Kalau hanya ingin menghentikan penjualan sementara, matikan saja statusnya."
                  : ""}
              </span>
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
              <Button
                variant="destructive"
                disabled={pending}
                onClick={() => run(() => deleteProductAction(product.id))}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : null}
                Ya, hapus produk
              </Button>

              {canToggleActive && product.isActive ? (
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={() => run(() => setProductActiveAction(product.id, false))}
                >
                  Nonaktifkan saja
                </Button>
              ) : null}

              <Button variant="ghost" disabled={pending} onClick={onClose}>
                Batal
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
