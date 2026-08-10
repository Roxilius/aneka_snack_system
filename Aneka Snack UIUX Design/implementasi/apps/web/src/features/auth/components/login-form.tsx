"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CircleAlert, CircleCheck, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { loginAction } from "../actions";
import type { LoginFormValues } from "../types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Form login web (arah visual 1a, komposisi 1c). Alur data tak berubah:
 * submit → Server Action `loginAction` → redirect per `role.name`.
 * Animasi: reveal berjenjang saat mount + transisi banner (Framer Motion).
 */

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } },
};

const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const } },
};

export function LoginForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    defaultValues: { email: "", password: "", rememberMe: true },
  });

  const onSubmit = (values: LoginFormValues) => {
    setServerError(null);
    setDone(null);
    startTransition(async () => {
      const res = await loginAction(values);
      if (!res.ok) {
        setServerError(res.error);
        return;
      }
      const gudang = res.role === "WAREHOUSE_STAFF";
      setDone(`Berhasil masuk — membuka Dashboard ${gudang ? "Gudang" : "Owner"}…`);
      router.replace(gudang ? "/warehouse/dashboard" : "/owner/dashboard");
      router.refresh();
    });
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show">
      <motion.h1
        variants={item}
        className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
      >
        Selamat datang kembali.
      </motion.h1>
      <motion.p variants={item} className="mt-2 text-sm text-muted-foreground">
        Masuk dengan email kantor Anda. Halaman terbuka otomatis sesuai peran.
      </motion.p>

      <motion.form
        variants={item}
        onSubmit={handleSubmit(onSubmit)}
        className="mt-6 flex flex-col gap-4"
        noValidate
      >
        <AnimatePresence initial={false} mode="wait">
          {serverError && (
            <motion.div
              key="err"
              initial={{ opacity: 0, y: -6, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -6, height: 0 }}
              transition={{ duration: 0.22 }}
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-3"
            >
              <CircleAlert aria-hidden className="mt-px size-[18px] shrink-0 text-danger" />
              <span className="text-sm font-medium leading-snug text-danger-strong">{serverError}</span>
            </motion.div>
          )}
          {done && (
            <motion.div
              key="ok"
              initial={{ opacity: 0, y: -6, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -6, height: 0 }}
              transition={{ duration: 0.22 }}
              role="status"
              className="flex items-start gap-2.5 rounded-md border border-success/30 bg-success-soft px-3.5 py-3"
            >
              <CircleCheck aria-hidden className="mt-px size-[18px] shrink-0 text-success" />
              <span className="text-sm font-medium leading-snug text-success-strong">{done}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-hint"
            />
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              placeholder="nama@anekasnack.com"
              aria-invalid={!!errors.email}
              className="h-[46px] bg-card pl-10 text-[15px] shadow-sm"
              {...register("email", { required: "Email wajib diisi." })}
            />
          </div>
          {errors.email && <p className="text-xs text-danger-strong">{errors.email.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-hint"
            />
            <Input
              id="password"
              type={reveal ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              className="h-[46px] bg-card pl-10 pr-14 text-[15px] shadow-sm"
              {...register("password", { required: "Password wajib diisi." })}
            />
            <button
              type="button"
              onClick={() => setReveal((v) => !v)}
              aria-label={reveal ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={reveal}
              className="absolute right-1.5 top-1.5 flex size-[34px] items-center justify-center rounded-sm bg-muted text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {reveal ? <EyeOff className="size-[17px]" /> : <Eye className="size-[17px]" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-danger-strong">{errors.password.message}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              className="size-[17px] cursor-pointer accent-primary"
              {...register("rememberMe")}
            />
            Ingat saya
          </label>
          <span className="text-[13px] text-hint">Lupa password? Hubungi Owner untuk reset.</span>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="mt-1 h-12 gap-2.5 rounded-md text-[15px] font-semibold shadow-sm transition-colors hover:bg-primary-hover"
        >
          {pending ? (
            <>
              <Loader2 aria-hidden className="size-4 animate-spin" />
              Memproses…
            </>
          ) : (
            <>
              Masuk
              <ArrowRight aria-hidden className="size-[17px]" />
            </>
          )}
        </Button>
      </motion.form>
    </motion.div>
  );
}
