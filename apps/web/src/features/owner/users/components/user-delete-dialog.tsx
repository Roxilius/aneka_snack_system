"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import type { User } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteUserAction } from "../actions";

/**
 * Konfirmasi hapus pengguna (soft delete).
 *
 * Dua konsekuensi yang WAJIB disebut karena keduanya berlawanan dengan dugaan wajar:
 *
 * 1. Riwayatnya TIDAK ikut hilang. `UserClient` sengaja mengembalikan user ter-soft-delete
 *    (`findAllByIdIncludingDeleted`, native agar menembus `@SQLRestriction`) supaya
 *    invoice & kunjungan lama tidak tampak dibuat "oleh tak-dikenal".
 * 2. Emailnya TERBAKAR PERMANEN. `users.email` UNIQUE global menembus soft-delete, dan
 *    `existsByEmailIncludingDeleted` menegakkannya — jadi "hapus lalu buat ulang dengan
 *    email yang sama" ditolak 409 selamanya. Ini kebalikan dari kode outlet, yang justru
 *    boleh dipakai lagi; menyalin kalimat dialog outlet ke sini akan menyesatkan.
 */
export function UserDeleteDialog({
  user,
  onClose,
  onDone,
}: {
  user: User | null;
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
    if (!user) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteUserAction(user.id);
      if (result.ok) {
        onDone();
        return;
      }
      // Backend tetap menolak 400 bila id-nya pemilik sesi. Layar tidak menawarkan
      // Hapus pada baris "Anda", tapi dua sesi membuatnya tetap mungkin terjadi.
      setError(result.error);
    });
  };

  return (
    <Dialog open={Boolean(user)} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="sm:max-w-md">
        {user ? (
          <>
            <DialogHeader>
              <span
                aria-hidden
                className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-danger-soft text-danger-strong"
              >
                <Trash2 className="size-4" />
              </span>
              <DialogTitle className="font-display">
                Hapus pengguna {user.fullName}?
              </DialogTitle>
              <DialogDescription>
                Ia langsung tidak bisa login lagi dan hilang dari daftar ini.
              </DialogDescription>
            </DialogHeader>

            <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              Invoice dan kunjungan yang pernah ia buat <strong>tetap ada</strong>{" "}
              beserta namanya — riwayat lama tidak berubah jadi &ldquo;tak dikenal&rdquo;.
            </p>

            <p className="rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning-strong">
              Tapi email <span className="font-medium">{user.email}</span> tidak bisa dipakai
              lagi <strong>selamanya</strong>, termasuk oleh akun baru. Kalau yang Anda
              butuhkan cuma menghentikan aksesnya sementara, <strong>nonaktifkan</strong> saja
              lewat Ubah data.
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
                Ya, hapus pengguna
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
