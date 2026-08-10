"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import type { Category } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteCategoryAction } from "../actions";

/**
 * Konfirmasi hapus kategori.
 *
 * Berbeda dari dialog hapus produk, dan bedanya penting: **awalan SKU kategori BOLEH
 * dipakai ulang** setelah dihapus (`uq_categories_sku_prefix_active` adalah partial index
 * `WHERE deleted_at IS NULL`), sedangkan kode SKU produk tidak. Menyamakan peringatannya
 * akan menakut-nakuti owner untuk hal yang sebenarnya aman.
 *
 * Yang justru perlu ditonjolkan: backend MENOLAK menghapus kategori yang masih dipakai
 * produk (400 `VALIDATION_FAILED`). Penolakan itu ditampilkan sebagai jalan keluar yang
 * bisa ditindak — pindahkan produknya dulu — bukan sebagai kegagalan buntu.
 */
export function CategoryDeleteDialog({
  category,
  onClose,
  onDone,
}: {
  category: Category | null;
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
    if (!category) return;
    setError(null);
    setStillInUse(false);
    startTransition(async () => {
      const result = await deleteCategoryAction(category.id);
      if (result.ok) {
        onDone();
        return;
      }
      setStillInUse(result.code === "VALIDATION_FAILED");
      setError(result.error);
    });
  };

  return (
    <Dialog open={Boolean(category)} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="sm:max-w-md">
        {category ? (
          <>
            <DialogHeader>
              <span
                aria-hidden
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger-strong"
              >
                <Trash2 className="size-4" />
              </span>
              <DialogTitle className="font-display">Hapus kategori {category.name}?</DialogTitle>
              <DialogDescription>
                Kategori disembunyikan dari daftar dan dari pilihan saat menambah produk.
                Produk yang sudah ada tidak ikut terhapus.
              </DialogDescription>
            </DialogHeader>

            <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              Awalan <span className="tabular font-medium">{category.skuPrefix}</span> bisa
              dipakai lagi oleh kategori baru setelah ini — berbeda dengan kode SKU produk,
              yang tidak bisa didaur ulang.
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
                      href="/owner/products"
                      className="mt-1 inline-block font-medium underline underline-offset-4"
                    >
                      Buka daftar produk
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
                Ya, hapus kategori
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
