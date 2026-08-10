"use client";

import { useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveOutletAction } from "../actions";

/**
 * Konfirmasi setujui outlet.
 *
 * Menyebut nama DAN kota karena nama toko di Indonesia sering berulang antar kota
 * ("Toko Berkah Jaya" ada di mana-mana): owner yang membersihkan antrean panjang harus
 * bisa memastikan ia menyetujui yang benar tanpa menutup dialog dan mengecek ulang.
 */
export function OutletApproveDialog({
  outlet,
  onClose,
  onDone,
}: {
  outlet: Outlet | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notPending, setNotPending] = useState(false);

  const close = () => {
    setNotes("");
    setError(null);
    setNotPending(false);
    onClose();
  };

  const confirm = () => {
    if (!outlet) return;
    setError(null);
    setNotPending(false);
    startTransition(async () => {
      const result = await approveOutletAction(outlet.id, notes);
      if (result.ok) {
        setNotes("");
        onDone();
        return;
      }
      // 422 `OUTLET_NOT_PENDING` = seseorang sudah menyetujuinya lebih dulu. Itu bukan
      // kegagalan yang perlu dicoba ulang, jadi kalimatnya pun berbeda.
      setNotPending(result.code === "OUTLET_NOT_PENDING");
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
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-success-soft text-success-strong"
              >
                <CheckCircle2 className="size-4" />
              </span>
              <DialogTitle className="font-display">Setujui outlet ini?</DialogTitle>
              <DialogDescription>
                <span className="font-medium text-foreground">{outlet.name}</span> di{" "}
                {outlet.city}
                {outlet.provinceName ? `, ${outlet.provinceName}` : ""}. Setelah disetujui,
                outlet menjadi aktif dan bisa dikunjungi sales serta ditagih.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <Label htmlFor="approvalNotes">Catatan persetujuan (opsional)</Label>
              <Textarea
                id="approvalNotes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="mis. Verifikasi lapangan OK, pemilik sudah dihubungi."
                disabled={pending}
              />
              <p className="text-xs text-hint">
                Tersimpan di data outlet sebagai jejak siapa memutuskan apa.
              </p>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p>{error}</p>
                  {notPending ? (
                    <p className="mt-1 text-xs">
                      Statusnya sudah berubah — tutup dialog ini lalu muat ulang daftar.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              <Button disabled={pending || notPending} onClick={confirm}>
                {pending ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : null}
                Setujui outlet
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
