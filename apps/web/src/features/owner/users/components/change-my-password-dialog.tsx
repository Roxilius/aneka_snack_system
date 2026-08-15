"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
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
import { changeMyPasswordAction } from "../actions";
import { PASSWORD_MIN } from "../form";
import type { ChangePasswordFormValues } from "../types";

/**
 * Ganti password DIRI SENDIRI.
 *
 * Jalur yang berbeda dari Reset password, dan bedanya disengaja: di sini password lama
 * WAJIB diketik. Tanpa itu, siapa pun yang menemukan layar ini terbuka — laptop yang
 * ditinggal belum ter-logout — bisa mengganti password dan mengunci pemiliknya keluar
 * dari sistemnya sendiri. Backend menolak `reset-password` pada diri sendiri justru
 * untuk memaksa jalur ini.
 *
 * Sesi yang SEDANG dipakai sengaja dipertahankan backend (sesi lain dicabut), jadi tidak
 * ada logout setelah aksi ini — terlempar ke halaman login karena aksinya sendiri akan
 * terbaca sebagai kegagalan.
 */
export function ChangeMyPasswordDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [shown, setShown] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<ChangePasswordFormValues>({
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const newPassword = watch("newPassword");

  const close = () => {
    setFormError(null);
    setShown(false);
    reset({ currentPassword: "", newPassword: "", confirmPassword: "" });
    onClose();
  };

  const onSubmit = (values: ChangePasswordFormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result = await changeMyPasswordAction(values.currentPassword, values.newPassword);
      if (result.ok) {
        close();
        return;
      }

      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof ChangePasswordFormValues, { message });
        }
      }
      /**
       * Password lama salah datang sebagai 401 `AUTH_INVALID_CREDENTIALS` — kode yang
       * SAMA dengan login gagal. Pesannya ditulis di sini, bukan diambil dari server:
       * katalog memetakan kode itu ke "Email atau password salah", dan kata "email"
       * tidak masuk akal di dialog yang tak punya isian email.
       */
      if (result.code === "AUTH_INVALID_CREDENTIALS") {
        setError("currentPassword", { message: "Password saat ini salah." });
        return;
      }
      setFormError(result.error);
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && close()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <span
              aria-hidden
              className="mb-1 inline-flex size-9 items-center justify-center rounded-full bg-muted text-foreground"
            >
              <KeyRound className="size-4" />
            </span>
            <DialogTitle className="font-display">Ganti password saya</DialogTitle>
            <DialogDescription>
              Anda tetap login di perangkat ini. Sesi Anda di perangkat LAIN akan diputus.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="currentPassword">Password saat ini</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.currentPassword)}
                {...register("currentPassword", {
                  required: "Password saat ini wajib diisi.",
                })}
              />
              {errors.currentPassword ? (
                <p role="alert" className="text-xs text-danger-strong">
                  {errors.currentPassword.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="myNewPassword">Password baru</Label>
              <div className="relative">
                <Input
                  id="myNewPassword"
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
              <Label htmlFor="myConfirmPassword">Ulangi password baru</Label>
              <Input
                id="myConfirmPassword"
                type={shown ? "text" : "password"}
                autoComplete="new-password"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register("confirmPassword", {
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
            <Button type="submit" disabled={pending || !isDirty}>
              {pending ? (
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              ) : null}
              Simpan password baru
            </Button>
            <Button type="button" variant="ghost" disabled={pending} onClick={close}>
              Batal
            </Button>
          </DialogFooter>
        </form>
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
