"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import type { Category } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createCategoryAction, updateCategoryAction, type ActionResult } from "../actions";
import { FIELD_LIMITS, categoryToForm, emptyCategoryForm, suggestSkuPrefix } from "../form";
import type { CategoryFormValues } from "../types";

export function CategoryForm({
  category,
  onSaved,
  onCancel,
}: {
  /** `undefined` = mode tambah. */
  category?: Category;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const editing = Boolean(category);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isDirty },
  } = useForm<CategoryFormValues>({
    defaultValues: category ? categoryToForm(category) : emptyCategoryForm(),
  });

  const name = watch("name");
  const skuPrefix = watch("skuPrefix");
  const suggestion = suggestSkuPrefix(name ?? "");

  const onSubmit = (values: CategoryFormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result: ActionResult = category
        ? await updateCategoryAction(category.id, values)
        : await createCategoryAction(values);

      if (result.ok) {
        onSaved();
        return;
      }

      let attached = false;
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof CategoryFormValues, { message });
          attached = true;
        }
      }
      // Bentrok datang sebagai 409 tanpa peta field. Backend memakai kata "nama" atau
      // "Awalan SKU" di pesannya, jadi arahkan ke isian yang tepat alih-alih satu banner.
      if (!attached && result.code === "DUPLICATE_RESOURCE") {
        const target = result.error.toLowerCase().includes("awalan") ? "skuPrefix" : "name";
        setError(target, { message: result.error });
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

        <div className="space-y-1.5">
          <Label htmlFor="name">
            Nama kategori
            <span aria-hidden className="text-danger-strong"> *</span>
          </Label>
          <Input
            id="name"
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            {...register("name", {
              required: "Nama kategori wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.name,
                message: `Maksimal ${FIELD_LIMITS.name} karakter.`,
              },
            })}
          />
          {errors.name ? (
            <p role="alert" className="text-xs text-danger-strong">
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="skuPrefix">Awalan kode SKU</Label>
          <Input
            id="skuPrefix"
            autoComplete="off"
            placeholder={suggestion || "otomatis dari nama"}
            className="tabular uppercase"
            aria-invalid={Boolean(errors.skuPrefix)}
            {...register("skuPrefix", {
              maxLength: {
                value: FIELD_LIMITS.skuPrefix,
                message: `Maksimal ${FIELD_LIMITS.skuPrefix} karakter.`,
              },
              pattern: {
                value: /^[A-Za-z0-9]*$/,
                message: "Hanya huruf dan angka.",
              },
            })}
          />
          {errors.skuPrefix ? (
            <p role="alert" className="text-xs text-danger-strong">
              {errors.skuPrefix.message}
            </p>
          ) : (
            <p className="text-xs text-hint">
              {editing ? (
                <>
                  Menentukan pola kode produk baru di kategori ini —{" "}
                  <span className="tabular">{(skuPrefix || suggestion || "KRP").toUpperCase()}-0019</span>.
                  Mengubahnya tidak menyentuh kode produk yang sudah ada, jadi kategori ini
                  akan punya dua pola kode.
                </>
              ) : (
                <>
                  Dipakai untuk kode produk otomatis:{" "}
                  <span className="tabular">{(skuPrefix || suggestion || "KRP").toUpperCase()}-0019</span>.
                  Kosongkan saja — sistem menurunkannya dari nama kategori.
                </>
              )}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Deskripsi (opsional)</Label>
          <Textarea
            id="description"
            placeholder="Catatan internal, mis. cakupan kategori ini."
            {...register("description")}
          />
        </div>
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
            "Simpan kategori"
          )}
        </Button>
      </div>
    </form>
  );
}
