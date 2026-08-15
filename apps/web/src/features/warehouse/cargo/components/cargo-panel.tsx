"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Plus, Trash2 } from "lucide-react";
import type { PackageType, StockLocation, TopupRequest, Trip } from "@anekasnack/types";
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
import { NumericInput } from "@/shared/ui/numeric-input";
import { cn } from "@/shared/lib/cn";
import { createCargoAction, searchProductsAction } from "../actions";
import { emptyCargoForm, rowsFromTopup, validateCargoForm } from "../form";
import type { CargoDraftRow, CargoFormValues } from "../types";

const PACKAGE_TYPES: { value: PackageType; label: string }[] = [
  { value: "KARDUS", label: "Kardus" },
  { value: "PLASTIK", label: "Plastik" },
  { value: "LOOSE", label: "Satuan" },
];

/**
 * Panel "Buat cargo".
 *
 * Saat dibuka dari kotak masuk top-up (`?topupRequestId=`), packing list-nya DITURUNKAN
 * dari permintaan itu tapi tetap bisa disunting: `qty` permintaan adalah yang DIMINTA
 * sales, sedangkan yang dikirim bergantung stok gudang hari itu. Backend membandingkan
 * keduanya per produk lalu menetapkan `FULFILLED` vs `PARTIALLY_FULFILLED` SENDIRI —
 * itulah sebabnya tidak ada tombol "Penuhi" di mana pun (UC-W-13 Alt-A).
 */
export function CargoPanel({
  open,
  trips,
  warehouses,
  topupRequest,
  onClose,
  onSaved,
}: {
  open: boolean;
  trips: Trip[];
  warehouses: StockLocation[];
  topupRequest: TopupRequest | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          "inset-y-0 h-full gap-0 border-t p-0",
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[34rem] md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">Buat Cargo</SheetTitle>
          <SheetDescription>
            {topupRequest
              ? "Memenuhi permintaan top-up. Statusnya bergerak sendiri setelah kiriman ini terbit — tak ada tombol Penuhi terpisah."
              : "Menyusulkan stok ke sales yang sedang di jalan lewat ekspedisi."}
          </SheetDescription>
        </SheetHeader>

        {/* `key` memaksa form dibuat ulang tiap kali panel dibuka untuk permintaan yang
            berbeda — tanpa ini baris turunan permintaan sebelumnya tertinggal. */}
        <CargoForm
          key={topupRequest?.id ?? (open ? "new" : "closed")}
          trips={trips}
          warehouses={warehouses}
          topupRequest={topupRequest}
          onSaved={onSaved}
          onCancel={onClose}
        />
      </SheetContent>
    </Sheet>
  );
}

function CargoForm({
  trips,
  warehouses,
  topupRequest,
  onSaved,
  onCancel,
}: {
  trips: Trip[];
  warehouses: StockLocation[];
  topupRequest: TopupRequest | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [values, setValues] = useState<CargoFormValues>(() => ({
    ...emptyCargoForm(),
    tripId: topupRequest?.tripId ?? "",
    topupRequestId: topupRequest?.id ?? "",
    sourceLocationId: warehouses[0]?.id ?? "",
    // Tujuan yang DIUSULKAN sales dipakai sebagai nilai awal — tetap bisa diubah,
    // sebab hanya gudang yang tahu ekspedisi mana melayani rute itu hari ini.
    destinationCity: topupRequest?.destination ?? "",
    items: topupRequest ? rowsFromTopup(topupRequest.items) : [],
  }));

  const patch = (next: Partial<CargoFormValues>) => setValues((v) => ({ ...v, ...next }));

  const patchRow = (rowId: string, next: Partial<CargoDraftRow>) => {
    setValues((v) => ({
      ...v,
      items: v.items.map((row) => (row.rowId === rowId ? { ...row, ...next } : row)),
    }));
    setErrors((current) => {
      if (!(rowId in current)) return current;
      const { [rowId]: _dibuang, ...sisa } = current;
      return sisa;
    });
  };

  const addRow = () =>
    setValues((v) => ({
      ...v,
      items: [
        ...v.items,
        {
          rowId: crypto.randomUUID(),
          packageLabel: `C-${String(v.items.length + 1).padStart(2, "0")}`,
          packageType: "KARDUS",
          productId: "",
          productName: "",
          qty: "",
          weightKg: "",
        },
      ],
    }));

  const submit = () => {
    setFormError(null);
    const found = validateCargoForm(values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setFormError("Periksa kembali isian yang ditandai.");
      return;
    }
    startTransition(async () => {
      const result = await createCargoAction(
        values,
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      );
      if (result.ok) {
        onSaved();
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-4 sm:px-5">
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
          <Label htmlFor="tripId">
            Trip tujuan<span className="text-danger-strong"> *</span>
          </Label>
          <Select
            value={values.tripId || undefined}
            onValueChange={(value) => patch({ tripId: value })}
            /* Dikunci saat memenuhi top-up: permintaan itu MILIK sebuah trip, dan
               mengirimkannya ke trip lain akan menandai permintaan terpenuhi oleh
               barang yang tak pernah sampai ke salesnya. */
            disabled={Boolean(topupRequest)}
          >
            <SelectTrigger id="tripId" aria-invalid={Boolean(errors.tripId)}>
              <SelectValue placeholder="Pilih trip berjalan" />
            </SelectTrigger>
            <SelectContent>
              {trips.map((trip) => (
                <SelectItem key={trip.id} value={trip.id}>
                  {trip.routeName ?? "Rute terhapus"} — {trip.salesUserName ?? "sales"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.tripId ? (
            <p role="alert" className="text-xs text-danger-strong">
              {errors.tripId}
            </p>
          ) : (
            <p className="text-xs text-hint">
              Hanya trip yang sedang berjalan — cargo menyusul sales yang sudah di jalan.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sourceLocationId">
            Gudang asal<span className="text-danger-strong"> *</span>
          </Label>
          <Select
            value={values.sourceLocationId || undefined}
            onValueChange={(value) => patch({ sourceLocationId: value })}
          >
            <SelectTrigger id="sourceLocationId" aria-invalid={Boolean(errors.sourceLocationId)}>
              <SelectValue placeholder="Pilih gudang" />
            </SelectTrigger>
            <SelectContent>
              {warehouses.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  {w.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            id="expedition"
            label="Ekspedisi"
            required
            value={values.expedition}
            error={errors.expedition}
            onChange={(value) => patch({ expedition: value })}
          />
          <TextField
            id="trackingNo"
            label="Nomor resi"
            hint="Boleh diisi belakangan."
            value={values.trackingNo}
            error={errors.trackingNo}
            onChange={(value) => patch({ trackingNo: value })}
          />
          <TextField
            id="destinationCity"
            label="Kota tujuan"
            required
            value={values.destinationCity}
            error={errors.destinationCity}
            onChange={(value) => patch({ destinationCity: value })}
          />
          <TextField
            id="destinationLoket"
            label="Loket tujuan"
            value={values.destinationLoket}
            error={errors.destinationLoket}
            onChange={(value) => patch({ destinationLoket: value })}
          />
        </div>

        {/* Bukan `TextField`: ini angka, dan `TextField` bahkan tak memasang `inputMode`
            sama sekali — di ponsel ia membuka papan-ketik huruf penuh untuk isian berat. */}
        <div className="space-y-1.5">
          <Label htmlFor="totalWeightKg">Berat total (kg)</Label>
          <NumericInput
            id="totalWeightKg"
            mode="decimal"
            suffix="kg"
            value={values.totalWeightKg}
            aria-invalid={Boolean(errors.totalWeightKg)}
            onValueChange={(totalWeightKg) => patch({ totalWeightKg })}
          />
          {errors.totalWeightKg ? (
            <p role="alert" className="text-xs text-danger-strong">
              {errors.totalWeightKg}
            </p>
          ) : (
            <p className="text-xs text-hint">
              Kosongkan untuk menjumlahkan dari berat tiap kemasan.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>
              Packing list<span className="text-danger-strong"> *</span>
            </Label>
            <Button type="button" variant="outline" size="sm" onClick={addRow}>
              <Plus className="size-4" />
              Tambah kemasan
            </Button>
          </div>

          {errors.items ? (
            <p role="alert" className="text-xs text-danger-strong">
              {errors.items}
            </p>
          ) : null}

          <ul className="flex flex-col gap-2">
            {values.items.map((row) => (
              <li
                key={row.rowId}
                className={cn(
                  "rounded-lg border bg-card p-2.5",
                  errors[row.rowId] ? "border-danger-strong/40" : "border-border",
                )}
              >
                <div className="grid gap-2 sm:grid-cols-[6rem_1fr_5rem_auto] sm:items-end">
                  <div className="space-y-1">
                    <Label htmlFor={`label-${row.rowId}`} className="text-xs">
                      Label
                    </Label>
                    <Input
                      id={`label-${row.rowId}`}
                      value={row.packageLabel}
                      onChange={(e) => patchRow(row.rowId, { packageLabel: e.target.value })}
                      className="tabular"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Produk</Label>
                    <Combobox
                      value={row.productId}
                      selected={
                        row.productId
                          ? { value: row.productId, label: row.productName || "Produk terpilih" }
                          : undefined
                      }
                      fetcher={searchProductsAction}
                      onChange={(option) =>
                        patchRow(row.rowId, {
                          productId: option?.value ?? "",
                          productName: option?.label ?? "",
                        })
                      }
                      placeholder="Pilih produk"
                      searchPlaceholder="Cari nama atau SKU…"
                      emptyText="Produk tidak ditemukan."
                      ariaLabel={`Produk untuk ${row.packageLabel || "kemasan"}`}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`qty-${row.rowId}`} className="text-xs">
                      Jumlah
                    </Label>
                    {/* Jumlah pcs — `integer` sama seperti uang (topeng titik-ribuan),
                        yang membedakan uang cuma prefix "Rp". */}
                    <NumericInput
                      id={`qty-${row.rowId}`}
                      mode="integer"
                      value={row.qty}
                      onValueChange={(qty) => patchRow(row.rowId, { qty })}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Hapus baris ${row.packageLabel || "kemasan"}`}
                    onClick={() =>
                      setValues((v) => ({
                        ...v,
                        items: v.items.filter((i) => i.rowId !== row.rowId),
                      }))
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-[6rem_5rem]">
                  <Select
                    value={row.packageType}
                    onValueChange={(value) =>
                      patchRow(row.rowId, { packageType: value as PackageType })
                    }
                  >
                    <SelectTrigger aria-label="Jenis kemasan" className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PACKAGE_TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <NumericInput
                    mode="decimal"
                    placeholder="kg"
                    aria-label="Berat kemasan"
                    value={row.weightKg}
                    onValueChange={(weightKg) => patchRow(row.rowId, { weightKg })}
                    className="h-8 text-xs"
                  />
                </div>

                {errors[row.rowId] ? (
                  <p role="alert" className="mt-1.5 text-xs text-danger-strong">
                    {errors[row.rowId]}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cargoNotes">Catatan (opsional)</Label>
          <Textarea
            id="cargoNotes"
            value={values.notes}
            onChange={(e) => patch({ notes: e.target.value })}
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
        <Button type="button" className="flex-1" onClick={submit} disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Mengirim…
            </>
          ) : (
            "Terbitkan cargo"
          )}
        </Button>
      </div>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  error,
  hint,
  required = false,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  hint?: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-danger-strong"> *</span> : null}
      </Label>
      <Input
        id={id}
        value={value}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        onChange={(e) => onChange(e.target.value)}
      />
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
