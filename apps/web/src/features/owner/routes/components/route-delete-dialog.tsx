"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import type { Route } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteRouteAction } from "../actions";

/**
 * Konfirmasi hapus rute.
 *
 * Konsekuensi sebenarnya disebut lebih dulu: yang hilang adalah SUSUNAN KUNJUNGANNYA,
 * bukan outletnya — toko-tokonya tetap ada, hanya tidak lagi terjadwal disinggahi.
 * Kalimat generik "tindakan ini tidak bisa dibatalkan" tidak memberi tahu apa pun
 * tentang itu.
 *
 * Bila masih dipakai trip berjalan, backend MENOLAK (400 `VALIDATION_FAILED`).
 * Penolakan itu ditampilkan sebagai jalan keluar yang bisa ditindak — tutup dulu
 * tripnya — bukan sebagai kegagalan buntu (pola `price-code-delete-dialog.tsx`).
 */
export function RouteDeleteDialog({
  route,
  onClose,
  onDone,
}: {
  route: Route | null;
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
    if (!route) return;
    setError(null);
    setStillInUse(false);
    startTransition(async () => {
      const result = await deleteRouteAction(route.id);
      if (result.ok) {
        onDone();
        return;
      }
      // `code`, bukan pencocokan string pesan: kalimat backend boleh diperhalus
      // kapan saja tanpa membuat dialog ini kehilangan jalan keluarnya.
      setStillInUse(result.code === "VALIDATION_FAILED");
      setError(result.error);
    });
  };

  const inUse = (route?.tripCount ?? 0) > 0;

  return (
    <Dialog open={Boolean(route)} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="sm:max-w-md">
        {route ? (
          <>
            <DialogHeader>
              <span
                aria-hidden
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger-strong"
              >
                <Trash2 className="size-4" />
              </span>
              <DialogTitle className="font-display">Hapus rute {route.name}?</DialogTitle>
              <DialogDescription>
                Susunan kunjungannya ikut hilang. Outletnya sendiri TIDAK terhapus — ia
                hanya tidak lagi terjadwal disinggahi lewat rute ini.
              </DialogDescription>
            </DialogHeader>

            {/* Konsekuensi yang paling mudah terlewat: bukan datanya, tapi trip yang
                sedang berjalan di rute ini. Disebut sebelum tombol, bukan setelah ditolak. */}
            <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              {inUse ? (
                <>
                  <span className="tabular font-medium text-foreground">
                    {route.tripCount} trip
                  </span>{" "}
                  masih berjalan di rute ini. Tutup dulu tripnya — selama masih dipakai,
                  penghapusan akan ditolak.
                </>
              ) : (
                <>
                  Belum ada trip berjalan yang memakainya, jadi tidak ada perjalanan yang
                  kehilangan rutenya.
                </>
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
                      href="/owner/trips"
                      className="mt-1 inline-block font-medium underline underline-offset-4"
                    >
                      Buka daftar trip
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
                Ya, hapus rute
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
