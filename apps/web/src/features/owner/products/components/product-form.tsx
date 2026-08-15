"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import type { Product } from "@anekasnack/types";
import { parseCurrency } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox } from "@/shared/ui/combobox";
import { NumericInput } from "@/shared/ui/numeric-input";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { cn } from "@/shared/lib/cn";
import {
  createProductAction,
  searchCategoriesAction,
  updateProductAction,
  type ActionResult,
} from "../actions";
import { FIELD_LIMITS, UNIT_OPTIONS, emptyProductForm, productToForm } from "../form";
import type { ProductFormValues } from "../types";

/**
 * Isi panel Tambah/Ubah produk.
 *
 * Validasi klien memakai aturan `register()` (pola `login-form.tsx`), dan pesan dari
 * backend dijahit ke field yang tepat lewat `fieldErrors` — bukan satu banner di atas
 * form berisi tujuh isian yang memaksa pengguna menebak isian mana yang salah.
 */
export function ProductForm({
  product,
  onSaved,
  onCancel,
}: {
  /** `undefined` = mode tambah. */
  product?: Product;
  onSaved: (saved?: Product) => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  /**
   * Kategori terpilih disimpan sebagai option, bukan dicari ulang dari sebuah daftar:
   * combobox mencari di server, jadi setelah pengguna mengganti pilihan, nama barunya
   * hanya diketahui dari option yang ia klik. Namanya dipakai petunjuk awalan SKU.
   */
  const [category, setCategory] = useState<ComboboxOption | undefined>(
    product?.categoryId
      ? { value: product.categoryId, label: product.categoryName ?? "Kategori terpilih" }
      : undefined,
  );

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isDirty },
  } = useForm<ProductFormValues>({
    defaultValues: product ? productToForm(product) : emptyProductForm(),
  });

  const skuMode = watch("skuMode");
  const categoryId = watch("categoryId");
  const unit = watch("unit");
  const editing = Boolean(product);

  const onSubmit = (values: ProductFormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result: ActionResult = product
        ? await updateProductAction(product.id, values)
        : await createProductAction(values);

      if (result.ok) {
        onSaved(result.product);
        return;
      }

      // Pesan per-field dulu; sisanya baru jadi banner.
      let attached = false;
      for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
        if (field in values) {
          setError(field as keyof ProductFormValues, { message });
          attached = true;
        }
      }
      if (!attached) setFormError(result.error);
      // SKU bentrok datang sebagai 409 tanpa peta field — tempelkan ke field-nya sendiri.
      if (result.error.toLowerCase().includes("sku")) {
        setError("sku", { message: SKU_CONFLICT_MESSAGE });
        setValue("skuMode", "manual");
      }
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

        <SkuField
          autoSkuEnabled={!editing}
          skuMode={skuMode}
          categoryName={category?.label}
          error={errors.sku?.message}
          // Ikut menandai kotor: berpindah auto↔manual MENGUBAH payload (SKU otomatis
          // dikirim kosong), jadi ia perubahan nyata meski tak ada field lain disentuh.
          onModeChange={(mode) => setValue("skuMode", mode, { shouldDirty: true })}
          register={register}
        />

        <Field label="Nama produk" htmlFor="name" error={errors.name?.message} required>
          <Input
            id="name"
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            {...register("name", {
              required: "Nama produk wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.name,
                message: `Maksimal ${FIELD_LIMITS.name} karakter.`,
              },
            })}
          />
        </Field>

        <Field label="Kategori" htmlFor="categoryId" error={errors.categoryId?.message} required>
          <input
            type="hidden"
            {...register("categoryId", { required: "Kategori wajib dipilih." })}
          />
          <Combobox
            id="categoryId"
            value={categoryId}
            selected={category}
            fetcher={searchCategoriesAction}
            onChange={(option) => {
              setCategory(option ?? undefined);
              setValue("categoryId", option?.value ?? "", {
                shouldValidate: true,
                shouldDirty: true,
              });
            }}
            placeholder="Pilih kategori"
            searchPlaceholder="Cari kategori…"
            emptyText="Kategori tidak ditemukan."
            ariaInvalid={Boolean(errors.categoryId)}
          />
        </Field>

        <div className="grid grid-cols-[1fr_9rem] gap-3">
          <Field label="Harga dasar" htmlFor="basePrice" error={errors.basePrice?.message} required>
            {/* Topeng titik-ribuan dipasang `NumericInput` — satu mekanisme untuk seluruh
                aplikasi, termasuk pemulihan posisi kursor saat menyisipkan digit di
                tengah angka. Konversi ke integer tetap di `toSubmitValues`. */}
            <NumericInput
              id="basePrice"
              mode="integer"
              prefix="Rp"
              aria-invalid={Boolean(errors.basePrice)}
              {...register("basePrice", {
                required: "Harga dasar wajib diisi.",
                validate: (v) => parseCurrency(v) > 0 || "Harga dasar harus lebih dari 0.",
              })}
            />
          </Field>

          <Field label="Satuan" htmlFor="unit" error={errors.unit?.message}>
            <input type="hidden" {...register("unit")} />
            {/* `shouldDirty` WAJIB: tanpa itu mengganti satuan tidak menandai form
                kotor, dan tombol Simpan (yang kini menuntut perubahan) tetap mati pada
                satu-satunya perubahan yang dibuat pengguna. */}
            <Select
              value={unit}
              onValueChange={(value) => setValue("unit", value, { shouldDirty: true })}
            >
              <SelectTrigger id="unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {UNIT_OPTIONS.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field
          label="Ambang stok menipis"
          htmlFor="lowStockThreshold"
          error={errors.lowStockThreshold?.message}
          hint='Di bawah angka ini, produk muncul di peringatan "Stok Menipis" pada dashboard.'
        >
          <NumericInput
            id="lowStockThreshold"
            mode="integer"
            aria-invalid={Boolean(errors.lowStockThreshold)}
            {...register("lowStockThreshold")}
          />
        </Field>

        <Field
          label="Deskripsi (opsional)"
          htmlFor="description"
          hint={
            editing
              ? "Backend belum mengirim deskripsi pada daftar produk, jadi isian ini mulai kosong. Mengisinya akan menimpa deskripsi lama."
              : undefined
          }
        >
          <Textarea
            id="description"
            placeholder="Catatan internal, mis. varian rasa atau ukuran kemasan."
            {...register("description")}
          />
        </Field>
      </div>

      <div className="flex gap-2 border-t border-border bg-card px-4 py-3 sm:px-5">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={pending}>
          Batal
        </Button>
        <Button type="submit" className="flex-1" disabled={pending || !isDirty}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Menyimpan…
            </>
          ) : (
            "Simpan produk"
          )}
        </Button>
      </div>
    </form>
  );
}

const SKU_CONFLICT_MESSAGE =
  "SKU ini sudah dipakai — termasuk oleh produk yang pernah dihapus. Kode SKU tidak bisa didaur ulang, silakan pakai kode lain.";

/**
 * Dua mode dalam satu field.
 *
 * Mode otomatis TIDAK menampilkan contoh nomor. Nomor final dibuat backend saat simpan,
 * bukan dipesan saat form dibuka — form yang ditinggal akan meninggalkan lubang nomor,
 * dan dua owner yang membuka form bersamaan bisa mendapat nomor yang sama. Menampilkan
 * "KRP-0019" di sini berarti menjanjikan kode yang belum tentu jadi milik mereka.
 *
 * Mode manual tetap ada karena Aneka sudah punya kode lama di kemasan dan nota.
 */
function SkuField({
  autoSkuEnabled,
  skuMode,
  categoryName,
  error,
  onModeChange,
  register,
}: {
  autoSkuEnabled: boolean;
  skuMode: ProductFormValues["skuMode"];
  categoryName?: string;
  error?: string;
  onModeChange: (mode: ProductFormValues["skuMode"]) => void;
  register: ReturnType<typeof useForm<ProductFormValues>>["register"];
}) {
  const auto = autoSkuEnabled && skuMode === "auto";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="sku">Kode SKU</Label>
        {autoSkuEnabled ? (
          <div
            role="tablist"
            aria-label="Cara pengisian SKU"
            className="flex gap-0.5 rounded-md border border-border bg-muted p-0.5"
          >
            {(["auto", "manual"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={skuMode === mode}
                onClick={() => onModeChange(mode)}
                className={cn(
                  "rounded-[0.25rem] px-2.5 py-1 text-xs font-medium transition-colors",
                  skuMode === mode
                    ? "bg-card font-semibold text-primary-strong shadow-xs"
                    : "text-muted-foreground hover:text-primary-strong",
                )}
              >
                {mode === "auto" ? "Otomatis" : "Isi sendiri"}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {auto ? (
        <>
          <div className="flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">
            <Sparkles aria-hidden className="size-4 shrink-0" />
            Dibuat sistem saat disimpan
          </div>
          <p className="text-xs text-hint">
            {categoryName
              ? `Kode diturunkan dari kategori ${categoryName}. `
              : "Kode diturunkan dari kategori yang dipilih. "}
            Nomornya baru ditetapkan saat produk disimpan, jadi belum bisa ditampilkan di sini.
          </p>
        </>
      ) : (
        <>
          <Input
            id="sku"
            autoComplete="off"
            placeholder="mis. KSB-100G"
            className="tabular uppercase"
            aria-invalid={Boolean(error)}
            {...register("sku", {
              validate: (value, values) =>
                values.skuMode === "auto" || value.trim().length > 0 || "Kode SKU wajib diisi.",
              maxLength: {
                value: FIELD_LIMITS.sku,
                message: `Maksimal ${FIELD_LIMITS.sku} karakter.`,
              },
            })}
          />
          {error ? (
            <p role="alert" className="text-xs text-danger-strong">
              {error}
            </p>
          ) : (
            <p className="text-xs text-hint">
              Kode SKU tidak bisa didaur ulang setelah produk dihapus — pastikan tidak salah ketik.
            </p>
          )}
        </>
      )}
    </div>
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
