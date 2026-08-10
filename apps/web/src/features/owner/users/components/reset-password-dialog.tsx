"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Check, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPasswordAction } from "../actions";
import { PASSWORD_MIN } from "../form";
import type { ResetPasswordFormValues } from "../types";

/**
 * Reset password STAF oleh owner — dialog TERSENDIRI, bukan isian di panel Ubah.
 *
 * Alasannya bukan tata letak: konsekuensinya berbeda jenis. Menyimpan panel Ubah
 * memperbaiki data; ini MEMUTUS sesi orang lain. Menggabungkannya berarti owner yang
 * hanya ingin membetulkan nomor telepon bisa diam-diam melempar stafnya keluar di
 * tengah kunjungan.
 *
 * Tidak meminta password lama — memang itu gunanya; owner tak tahu password stafnya.
 */
export function ResetPasswordDialog({
  user,
  onClose,
  onDone,
}: {
  user: User | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const newPassword = watch("newPassword");

  const close = () => {
    setFormError(null);
    setDone(false);
    setShown(false);
    reset({ newPassword: "", confirmPassword: "" });
    onClose();
  };

  const onSubmit = (values: ResetPasswordFormValues) => {
    if (!user) return;
    setFormError(null);
    startTransition(async () => {
      const result = await resetPasswordAction(user.id, values.newPassword);
      if (result.ok) {
        /**
         * Berhenti di keadaan "berhasil" alih-alih langsung menutup: password barunya
         * baru saja diketik dan HARUS dibacakan ke stafnya. Menutup dialog seketika
         * berarti satu-satunya salinan nilai itu hilang bersama dialognya, dan owner
         * harus mereset lagi.
         */
        setDone(true);
        return;
      }
      setFormError(result.error);
    });
  };

  return (
    <Dialog open={Boolean(user)} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="sm:max-w-md">
        {user ? (
          done ? (
            <>
              <DialogHeader>
                <span
                  aria-hidden
                  className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-success-soft text-success-strong"
                >
                  <Check className="size-4" />
                </span>
                <DialogTitle className="font-display">Password sudah diganti</DialogTitle>
                <DialogDescription>
                  Beritahukan password baru ini ke {user.fullName} sekarang — setelah dialog
                  ditutup, nilainya tidak bisa dilihat lagi di mana pun.
                </DialogDescription>
              </DialogHeader>

              <p className="rounded-md bg-muted px-3 py-3 text-center font-mono text-base tracking-wide">
                {newPassword}
              </p>

              <DialogFooter>
                <Button
                  onClick={() => {
                    close();
                    onDone();
                  }}
                >
                  Selesai
                </Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)}>
              <DialogHeader>
                <span
                  aria-hidden
                  className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-warning-soft text-warning-strong"
                >
                  <KeyRound className="size-4" />
                </span>
                <DialogTitle className="font-display">
                  Reset password {user.fullName}?
                </DialogTitle>
                <DialogDescription>
                  Password lamanya langsung tidak berlaku. Anda tidak perlu tahu password
                  lamanya.
                </DialogDescription>
              </DialogHeader>

              <p className="mt-2 rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning-strong">
                Semua sesinya <strong>diputus seketika</strong> — termasuk di ponsel yang
                sedang dipakai di lapangan. Ia harus login lagi dengan password baru ini.
              </p>

              <div className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="newPassword">Password baru</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={shown ? "text" : "password"}
                      autoComplete="new-password"
                      className="pr-10"
                      aria-invalid={Boolean(errors.newPassword)}
                      {...register("newPassword", {
                        required: "Password baru wajib diisi.",
                        minLength: {
                          value: PASSWORD_MIN,
                          message: `Minimal ${PASSWORD_MIN} karakter.`,
                        },
                      })}
                    />
                    <PasswordToggle shown={shown} onToggle={() => setShown((v) => !v)} />
                  </div>
                  {errors.newPassword ? (
                    <p role="alert" className="text-xs text-danger-strong">
                      {errors.newPassword.message}
                    </p>
                  ) : (
                    <p className="text-xs text-hint">Minimal {PASSWORD_MIN} karakter.</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Ulangi password baru</Label>
                  <Input
                    id="confirmPassword"
                    type={shown ? "text" : "password"}
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    {...register("confirmPassword", {
                      // Diketik dua kali karena nilainya akan DIBACAKAN ke orang lain:
                      // salah ketik yang tak ketahuan berarti staf itu terkunci keluar
                      // sampai owner sadar dan mereset lagi.
                      validate: (v) => v === newPassword || "Password tidak sama.",
                    })}
                  />
                  {errors.confirmPassword ? (
                    <p role="alert" className="text-xs text-danger-strong">
                      {errors.confirmPassword.message}
                    </p>
                  ) : null}
                </div>

                {formError ? (
                  <p
                    role="alert"
                    className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    {formError}
                  </p>
                ) : null}
              </div>

              <DialogFooter className="mt-4 flex-col gap-2 sm:flex-col sm:space-x-0">
                <Button type="submit" disabled={pending}>
                  {pending ? (
                    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                  ) : null}
                  Ya, reset password
                </Button>
                <Button type="button" variant="ghost" disabled={pending} onClick={close}>
                  Batal
                </Button>
              </DialogFooter>
            </form>
          )
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Sembunyikan password" : "Tampilkan password"}
      className="absolute right-1 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );
}
