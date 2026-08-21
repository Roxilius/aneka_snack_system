"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import type { StockCondition, StockLocation } from "@anekasnack/types";
import { STOCK_CONDITIONS } from "@anekasnack/constants";
import { Button } from "@/components/ui/button";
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
import { NumericInput } from "@/shared/ui/numeric-input";
import { cn } from "@/shared/lib/cn";
import { CONDITION_HINT, CONDITION_LABEL } from "@/shared/lib/stock-labels";
import { createMovementAction, searchProductsAction } from "../actions";
import { INTENT_OPTIONS, emptyMovementForm, locationFieldsFor, validateMovementForm } from "../form";
import type { MovementFormValues, MovementIntent } from "../types";


/**
 * Panel "Catat mutasi" (§5.2).
 *
 * Bentuk form mengikuti MAKSUD, bukan `movementType` mentah: pengguna memilih apa yang
 * ingin dilakukannya, lalu hanya isian lokasi yang relevan yang muncul. Tanpa itu,
 * kombinasi yang bertentangan (mis. "Masuk" dengan hanya lokasi asal) bisa dikirim —
 * stoknya berkurang sementara riwayatnya berbunyi "Masuk", dan baris itu tidak bisa
 * dikoreksi belakangan. Backend menegakkan aturan yang sama; layar ini menjadikannya
 * tak mungkin diketik, bukan sekadar ditolak setelah dikirim.
 *
 * Tidak ada pilihan "jenis dokumen": jalur ini selalu `MANUAL` — alasannya di `form.ts`.
 */
export function MovementPanel({
  open,
  locations,
  onClose,
  onSaved,
}: {
  open: boolean;
  locations: StockLocation[];
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          "inset-y-0 h-full gap-0 border-t p-0",
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[30rem] md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">Catat Mutasi</SheetTitle>
          <SheetDescription>
            Perpindahan atau penyesuaian stok yang tidak lahir dari dokumen lain. Tercatat
            sebagai penyesuaian manual.
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang tiap kali panel dibuka — tanpa itu, isian
            dari percobaan sebelumnya tertinggal dan bisa terkirim tanpa disadari. */}
        {open ? <MovementForm key="form" locations={locations} onSaved={onSaved} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function MovementForm({
  locations,
  onSaved,
}: {
  locations: StockLocation[];
  onSaved: () => void;
}) {
  const [values, setValues] = useState<MovementFormValues>(emptyMovementForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  /**
   * Simpan baru hidup setelah ada yang diubah — aturan yang sama dengan seluruh form
   * di aplikasi ini. Form ini terkendali (bukan react-hook-form), jadi "kotor"-nya
   * ditandai sendiri di `patch` alih-alih membandingkan seluruh nilai terhadap keadaan
   * awal setiap render.
   */
  const [touched, setTouched] = useState(false);
  const [pending, startTransition] = useTransition();

  const fields = locationFieldsFor(values.intent);
  const intentHint = INTENT_OPTIONS.find((o) => o.value === values.intent)?.hint ?? "";

  const patch = (next: Partial<MovementFormValues>) => {
    setTouched(true);
    setValues((prev) => ({ ...prev, ...next }));
  };

  function submit() {
    const found = validateMovementForm(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    startTransition(async () => {
      // Zona PERANGKAT, bukan zona server: mutasi dicatat di tempat orangnya berada,
      // dan dokumen menampilkan waktunya memakai zona itu (CLAUDE.md keputusan 8).
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const result = await createMovementAction(values, timeZone);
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
          <Label htmlFor="intent">Yang ingin dicatat</Label>
          <Select
            value={values.intent}
            onValueChange={(next) =>
              // Lokasi yang tidak lagi relevan DIKOSONGKAN, bukan disembunyikan sambil
              // tetap membawa nilainya: `toSubmitValues` menyaring per maksud, tapi nilai
              // tertinggal akan muncul lagi bila pengguna kembali ke maksud semula dan
              // menyangka sudah memilih ulang.
              patch({
                intent: next as MovementIntent,
                fromLocationId: "",
                toLocationId: "",
              })
            }
          >
            <SelectTrigger id="intent" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INTENT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-hint">{intentHint}</p>
        </div>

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

        {fields.from ? (
          <LocationField
            id="fromLocationId"
            label="Lokasi asal"
            hint="Stok berkurang di sini."
            locations={locations}
            value={values.fromLocationId}
            onChange={(next) => patch({ fromLocationId: next })}
            error={errors.fromLocationId}
          />
        ) : null}

        {fields.to ? (
          <LocationField
            id="toLocationId"
            label="Lokasi tujuan"
            hint="Stok bertambah di sini."
            locations={locations}
            value={values.toLocationId}
            onChange={(next) => patch({ toLocationId: next })}
            error={errors.toLocationId}
          />
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qty">Jumlah</Label>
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
            <Label htmlFor="condition">Kondisi</Label>
            <Select
              value={values.condition}
              onValueChange={(next) => patch({ condition: next as StockCondition })}
            >
              <SelectTrigger id="condition" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STOCK_CONDITIONS.map((condition) => (
                  <SelectItem key={condition} value={condition}>
                    {CONDITION_LABEL[condition]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Keterangan menyusul pilihannya: "Lewat best-before" tidak mengatakan
                apakah barangnya masih boleh keluar gudang, dan itu justru yang perlu
                diketahui orang yang sedang mencatat mutasi. */}
            <p className="text-xs text-hint">{CONDITION_HINT[values.condition]}</p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="notes">Keterangan</Label>
          <Textarea
            id="notes"
            rows={2}
            value={values.notes}
            onChange={(e) => patch({ notes: e.target.value })}
            placeholder="Mis. sisa trip dikembalikan ke gudang"
          />
          {/* Mutasi manual tak punya dokumen, jadi keterangan inilah satu-satunya
              penjelasan yang akan dibaca orang lain di riwayat berbulan kemudian. */}
          <p className="text-xs text-hint">
            Tanpa keterangan, riwayat hanya berbunyi &ldquo;Penyesuaian manual&rdquo;.
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-3 sm:px-5">
        <Button size="sm" onClick={submit} disabled={pending || !touched}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          Simpan
        </Button>
      </div>
    </div>
  );
}

function LocationField({
  id,
  label,
  hint,
  locations,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  hint: string;
  locations: StockLocation[];
  value: string;
  onChange: (next: string) => void;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className={cn("w-full", error && "border-danger")}>
          <SelectValue placeholder="Pilih lokasi" />
        </SelectTrigger>
        <SelectContent>
          {locations.map((location) => (
            <SelectItem key={location.id} value={location.id}>
              {location.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? <FieldError message={error} /> : <p className="text-xs text-hint">{hint}</p>}
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-danger-strong">{message}</p>;
}
