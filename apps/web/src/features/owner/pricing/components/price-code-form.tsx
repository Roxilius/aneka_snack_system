"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import type { PriceCode } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createPriceCodeAction,
  updatePriceCodeAction,
  type ActionResult,
} from "../actions";
import { CODE_PATTERN, FIELD_LIMITS, emptyPriceCodeForm, priceCodeToForm } from "../form";
import type { PriceCodeFormValues } from "../types";

/**
 * Isi panel Tambah/Ubah price code — IDENTITASNYA saja (kode, nama, deskripsi).
 *
 * Harga per produk sengaja TIDAK di sini: ia menyunting seluruh katalog sekaligus dan
 * punya halamannya sendiri. Memisahkannya juga berarti mengubah nama tidak pernah bisa
 * menghapus harga karena satu klik Simpan yang salah.
 *
 * Pesan dari backend dijahit ke field yang tepat lewat `fieldErrors`, bukan satu banner
 * yang memaksa pengguna menebak isian mana yang salah.
 */
export function PriceCodeForm({
  priceCode,
  onSaved,
  onCancel,
}: {
  /** `undefined` = mode tambah. */
  priceCode?: PriceCode;
  onSaved: (saved?: PriceCode) => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<PriceCodeFormValues>({
    defaultValues: priceCode ? priceCodeToForm(priceCode) : emptyPriceCodeForm(),
  });

  const editing = Boolean(priceCode);

  const onSubmit = (values: PriceCodeFormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result: ActionResult = priceCode
        ? await updatePriceCodeAction(priceCode.id, values)
        : await createPriceCodeAction(values);

      if (result.ok) {
        onSaved(result.priceCode);
        return;
      }

      let attached = false;
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof PriceCodeFormValues, { message });
          attached = true;
        }
      }
      // Kode bentrok datang sebagai 409 tanpa peta field — tempelkan ke isiannya.
      if (!attached && result.code === "DUPLICATE_RESOURCE") {
        setError("code", { message: result.error });
        attached = true;
      }
      if (!attached) setFormError(result.error);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-4 sm:px-5">
        {formError ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-strong"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {formError}
          </p>
        ) : null}

        <Field
          label="Kode"
          htmlFor="code"
          error={errors.code?.message}
          required
          hint="Label pendek yang muncul di daftar outlet, mis. A atau GROSIR."
        >
          <Input
            id="code"
            autoComplete="off"
            placeholder="mis. A"
            className="tabular uppercase"
            aria-invalid={Boolean(errors.code)}
            {...register("code", {
              required: "Kode wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.code,
                message: `Maksimal ${FIELD_LIMITS.code} karakter.`,
              },
              validate: (v) =>
                CODE_PATTERN.test(v.trim().toUpperCase()) ||
                "Hanya huruf, angka, dan tanda hubung.",
            })}
          />
        </Field>

        <Field label="Nama" htmlFor="name" error={errors.name?.message} required>
          <Input
            id="name"
            autoComplete="off"
            placeholder="mis. Harga Grosir"
            aria-invalid={Boolean(errors.name)}
            {...register("name", {
              required: "Nama wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.name,
                message: `Maksimal ${FIELD_LIMITS.name} karakter.`,
              },
            })}
          />
        </Field>

        <Field
          label="Deskripsi (opsional)"
          htmlFor="description"
          hint="Untuk siapa daftar harga ini, mis. toko yang mengambil dalam jumlah besar."
        >
          <Textarea
            id="description"
            placeholder="Catatan internal."
            {...register("description")}
          />
        </Field>

        <p className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          {editing
            ? "Harga per produk diatur di halaman price code ini, bukan di sini."
            : "Setelah disimpan, buka price code-nya untuk mengisi harga per produk. Produk yang tidak diberi harga khusus tetap memakai harga dasar."}
        </p>
      </div>

      <div className="flex gap-2 border-t border-border bg-card px-4 py-3 sm:px-5">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={pending}
        >
          Batal
        </Button>
        <Button type="submit" className="flex-1" disabled={pending || !isDirty}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Menyimpan…
            </>
          ) : (
            "Simpan price code"
          )}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  required = false,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span aria-hidden className="text-danger-strong">
            {" "}
            *
          </span>
        ) : null}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-danger-strong">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-hint">{hint}</p>
      ) : null}
    </div>
  );
}
