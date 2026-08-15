"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import type { Route } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createRouteAction, updateRouteAction, type ActionResult } from "../actions";
import { FIELD_LIMITS, emptyRouteForm, routeToForm } from "../form";
import type { RouteFormValues } from "../types";

/**
 * Isi panel Tambah/Ubah rute — IDENTITASNYA saja (nama, deskripsi).
 *
 * Susunan outlet sengaja TIDAK di sini: ia menyusun belasan baris yang bisa
 * dinaik-turunkan dan punya halamannya sendiri. Memisahkannya juga berarti mengganti
 * nama rute tidak pernah bisa mengacak urutan kunjungan karena satu klik Simpan.
 *
 * Pesan dari backend dijahit ke field yang tepat lewat `fieldErrors`, bukan satu banner
 * yang memaksa pengguna menebak isian mana yang salah.
 */
export function RouteForm({
  route,
  onSaved,
  onCancel,
}: {
  /** `undefined` = mode tambah. */
  route?: Route;
  onSaved: (saved?: Route) => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<RouteFormValues>({
    defaultValues: route ? routeToForm(route) : emptyRouteForm(),
  });

  const editing = Boolean(route);

  const onSubmit = (values: RouteFormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result: ActionResult = route
        ? await updateRouteAction(route.id, values)
        : await createRouteAction(values);

      if (result.ok) {
        onSaved(result.route);
        return;
      }

      let attached = false;
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof RouteFormValues, { message });
          attached = true;
        }
      }
      // Nama bentrok datang sebagai 409 tanpa peta field — tempelkan ke isiannya,
      // bukan ke banner: yang harus diubah pengguna persis isian itu.
      if (!attached && result.code === "DUPLICATE_RESOURCE") {
        setError("name", { message: result.error });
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
          label="Nama rute"
          htmlFor="name"
          error={errors.name?.message}
          required
          hint="Sebutan yang dipakai sehari-hari, mis. Rute Aceh."
        >
          <Input
            id="name"
            autoComplete="off"
            placeholder="mis. Rute Aceh"
            aria-invalid={Boolean(errors.name)}
            {...register("name", {
              required: "Nama rute wajib diisi.",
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
          hint="Wilayah yang dilalui dan perkiraan lamanya, mis. Sumbar – Sumut – Aceh, ~14 hari."
        >
          <Textarea id="description" placeholder="Catatan internal." {...register("description")} />
        </Field>

        <p className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          {editing
            ? "Susunan outlet diatur di halaman rute ini, bukan di sini."
            : "Setelah disimpan, buka rutenya untuk menyusun urutan kunjungan outlet."}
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
            "Simpan rute"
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
