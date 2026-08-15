"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, XCircle } from "lucide-react";
import type { TopupRequest } from "@anekasnack/types";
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
import { rejectTopupAction } from "../actions";

/**
 * Tolak permintaan top-up — alasan WAJIB.
 *
 * Bukan formalitas: sales yang berdiri di lapangan dengan van menipis tidak terbantu
 * oleh kata "ditolak". Yang ia butuhkan adalah tahu apakah harus menunggu batch
 * berikutnya, meminta lebih sedikit, atau melanjutkan rute tanpa tambahan. Aturan yang
 * sama sudah dipakai penolakan outlet (§4.5).
 */
export function RejectTopupDialog({
  request,
  onClose,
  onDone,
}: {
  request: TopupRequest | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setReason("");
    setError(null);
    onClose();
  };

  const confirm = () => {
    if (!request) return;
    setError(null);
    startTransition(async () => {
      const result = await rejectTopupAction(request.id, reason);
      if (result.ok) {
        close();
        onDone();
        router.refresh();
        return;
      }
      setError(result.error);
    });
  };

  return (
    <Dialog open={Boolean(request)} onOpenChange={(next) => !next && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tolak permintaan top-up</DialogTitle>
          <DialogDescription>
            Permintaan dari {request?.requestedByUserName ?? "sales"}. Alasannya akan
            dibaca di lapangan, jadi sebutkan apa yang harus dilakukan berikutnya.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="rejectReason">
            Alasan<span aria-hidden className="text-danger-strong"> *</span>
          </Label>
          <Textarea
            id="rejectReason"
            placeholder="mis. stok sanjai kosong, tunggu batch produksi Kamis."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={pending}
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={pending}>
            Batal
          </Button>
          {/* Tombol mati selama alasan kosong — dialog tidak mengirim permintaan yang
              pasti ditolak backend dengan 400. */}
          <Button
            type="button"
            variant="destructive"
            onClick={confirm}
            disabled={pending || !reason.trim()}
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                Menolak…
              </>
            ) : (
              <>
                <XCircle className="size-4" />
                Tolak permintaan
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
