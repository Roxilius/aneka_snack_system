"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import type { StockLocation } from "@anekasnack/types";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Combobox } from "@/shared/ui/combobox";
import { DatePicker } from "@/shared/ui/date-picker";
import { NumericInput } from "@/shared/ui/numeric-input";
import { createBatchAction, searchProductsAction } from "../actions";
import { emptyBatchForm, suggestBatchCode, validateBatchForm } from "../form";
import type { BatchFormValues } from "../types";

/**
 * Panel "Catat batch produksi" (§5.1).
 *
 * Bukan sekadar pencatatan: backend menerbitkan movement `IN` ke gudang yang dipilih
 * dengan kondisi `GOOD`. Itu disebut di layar — staf yang mengira ini hanya buku catatan
 * tidak akan mengerti kenapa saldo berubah, dan yang salah memilih gudang harus tahu
 * koreksinya menuntut mutasi manual tersendiri.
 */
export function BatchPanel({
  open,
  warehouses,
  onClose,
  onSaved,
}: {
  open: boolean;
  warehouses: StockLocation[];
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          "inset-y-0 h-full gap-0 border-t p-0",
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-120 md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">Catat Batch Produksi</SheetTitle>
          <SheetDescription>
            Hasil produksi masuk sebagai stok baik di gudang yang dipilih.
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang tiap kali panel dibuka — tanpa itu isian dari
            percobaan sebelumnya tertinggal dan bisa terkirim tanpa disadari. */}
        {open ? <BatchForm key="form" warehouses={warehouses} onSaved={onSaved} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function BatchForm({
  warehouses,
  onSaved,
}: {
  warehouses: StockLocation[];
  onSaved: () => void;
}) {
  const [values, setValues] = useState<BatchFormValues>(() => ({
    ...emptyBatchForm(),
    // Satu gudang = tidak ada yang perlu dipilih. Menyodorkan dropdown berisi satu
    // pilihan hanya menambah langkah yang jawabannya sudah pasti.
    warehouseLocationId: warehouses.length === 1 ? (warehouses[0]?.id ?? "") : "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [pending, startTransition] = useTransition();

  const patch = (next: Partial<BatchFormValues>) => {
    setTouched(true);
    setValues((prev) => ({ ...prev, ...next }));
  };

  const suggestion = suggestBatchCode(values.productName, values.productionDate);

  function submit() {
    const found = validateBatchForm(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    startTransition(async () => {
      // Zona PERANGKAT: batch dicatat di tempat orangnya berada, dan movement yang
      // lahir darinya MEWARISI zona itu (CLAUDE.md keputusan 8).
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const result = await createBatchAction(values, timeZone);
      if (result.ok) {
        onSaved();
        return;
      }
      setFormError(result.error);
      if (result.fieldErrors) setErrors(result.fieldErrors);
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-5">
        {formError ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger-strong"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {formError}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="productId">Produk</Label>
          <Combobox
            id="productId"
            value={values.productId}
            selected={
              values.productId
                ? { value: values.productId, label: values.productName }
                : undefined
            }
            fetcher={searchProductsAction}
            onChange={(option) =>
              patch({ productId: option?.value ?? "", productName: option?.label ?? "" })
            }
            placeholder="Pilih produk"
            searchPlaceholder="Cari nama atau SKU…"
            ariaInvalid={Boolean(errors.productId)}
          />
          <FieldError message={errors.productId} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qty">Jumlah produksi</Label>
            <NumericInput
              id="qty"
              mode="integer"
              suffix="pcs"
              value={values.qty}
              onValueChange={(next) => patch({ qty: next })}
              aria-invalid={Boolean(errors.qty)}
            />
            <FieldError message={errors.qty} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="batchCode">Kode batch</Label>
            <Input
              id="batchCode"
              autoComplete="off"
              value={values.batchCode}
              onChange={(e) => patch({ batchCode: e.target.value })}
              aria-invalid={Boolean(errors.batchCode)}
            />
            {errors.batchCode ? (
              <FieldError message={errors.batchCode} />
            ) : suggestion && values.batchCode !== suggestion ? (
              /* Usulan, bukan paksaan: pabrik yang sudah punya penomoran sendiri harus
                 bisa memakainya. Yang dihindari isian kosong yang memaksa staf mengarang
                 kode berbeda tiap hari — padahal kode itulah yang dicocokkan ke fisik. */
              <button
                type="button"
                onClick={() => patch({ batchCode: suggestion })}
                className="flex w-fit items-center gap-1 text-xs font-medium text-primary-strong hover:underline"
              >
                <Sparkles className="size-3" />
                Pakai &ldquo;{suggestion}&rdquo;
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="productionDate">Tanggal produksi</Label>
            <DatePicker
              id="productionDate"
              value={values.productionDate}
              clearable={false}
              onChange={(next) => patch({ productionDate: next })}
              ariaInvalid={Boolean(errors.productionDate)}
            />
            <FieldError message={errors.productionDate} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="expiryDate">Kedaluwarsa</Label>
            <DatePicker
              id="expiryDate"
              value={values.expiryDate}
              min={values.productionDate || undefined}
              onChange={(next) => patch({ expiryDate: next })}
              placeholder="Tanpa batas"
              ariaInvalid={Boolean(errors.expiryDate)}
            />
            {errors.expiryDate ? (
              <FieldError message={errors.expiryDate} />
            ) : (
              <p className="text-xs text-hint">Boleh dikosongkan.</p>
            )}
          </div>
        </div>

        {/* Satu gudang → tidak ditanyakan sama sekali; nilainya sudah terisi. */}
        {warehouses.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="warehouseLocationId">Gudang tujuan</Label>
            <Select
              value={values.warehouseLocationId}
              onValueChange={(next) => patch({ warehouseLocationId: next })}
            >
              <SelectTrigger id="warehouseLocationId" className="w-full">
                <SelectValue placeholder="Pilih gudang" />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((location) => (
                  <SelectItem key={location.id} value={location.id}>
                    {location.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={errors.warehouseLocationId} />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="notes">Keterangan</Label>
          <Textarea
            id="notes"
            rows={2}
            value={values.notes}
            onChange={(e) => patch({ notes: e.target.value })}
            placeholder="Opsional"
          />
        </div>

        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          Menyimpan batch ini menambah stok <strong>baik</strong> sebanyak jumlah di atas
          di{" "}
          {warehouses.length === 1
            ? (warehouses[0]?.name ?? "gudang")
            : "gudang yang dipilih"}
          .
        </p>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-3 sm:px-5">
        <Button size="sm" onClick={submit} disabled={pending || !touched}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          Simpan batch
        </Button>
      </div>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-danger-strong">{message}</p>;
}
