"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Plus, Trash2, TriangleAlert } from "lucide-react";
import type { StockCondition, StockLocation, Trip } from "@anekasnack/types";
import { STOCK_CONDITIONS } from "@anekasnack/constants";
import { formatNumber } from "@anekasnack/format";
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
import { DatePicker } from "@/shared/ui/date-picker";
import { NumericInput } from "@/shared/ui/numeric-input";
import { cn } from "@/shared/lib/cn";
import { CONDITION_LABEL } from "@/shared/lib/stock-labels";
import { createOpnameAction, loadLocationRowsAction, searchProductsAction } from "../actions";
import {
  emptyOpnameForm,
  manualRow,
  parseCount,
  summarize,
  validateOpnameForm,
} from "../form";
import type { OpnameDraftRow, OpnameFormValues } from "../types";

/* Urutannya dari `@anekasnack/constants`, bukan daftar sendiri — tiga kondisi yang sama
   muncul di filter saldo, dan dua daftar yang tampak sama bisa berbeda urutan. */
const CONDITIONS = STOCK_CONDITIONS;

/**
 * Panel "Opname baru" (§5.4) — penyusun ber-DRAF, pola `owner/pricing/[id]`.
 *
 * Alurnya: pilih lokasi → baris hitung dimuat dari saldo lokasi itu → isi hitungan fisik
 * → kirim SEKALI. Bar aksi lengket menyebut berapa baris sudah dihitung dan berapa yang
 * akan menerbitkan koreksi, supaya konsekuensinya diketahui SEBELUM dikirim, bukan
 * setelah saldo terlanjur berubah.
 *
 * Yang paling menentukan di layar ini: **isian kosong bukan nol.** Baris yang terlewat
 * dihitung, kalau dikirim sebagai 0, akan menghapus seluruh saldonya. Karena itu Simpan
 * menolak selama masih ada baris kosong, dan baris kosong ditandai sendiri-sendiri.
 */
export function OpnamePanel({
  open,
  locations,
  runningTrips,
  onClose,
  onSaved,
}: {
  open: boolean;
  locations: StockLocation[];
  runningTrips: Trip[];
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className={[
          "inset-y-0 h-full gap-0 border-t p-0",
          "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[38rem] md:border-l md:border-t-0",
          "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
        ].join(" ")}
      >
        <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
          <SheetTitle className="font-display text-lg">Opname Baru</SheetTitle>
          <SheetDescription>
            Catat hasil hitung fisik. Setiap selisih terhadap catatan sistem akan
            menerbitkan penyesuaian stok.
          </SheetDescription>
        </SheetHeader>

        {open ? (
          <OpnameForm
            key="form"
            locations={locations}
            runningTrips={runningTrips}
            onSaved={onSaved}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function OpnameForm({
  locations,
  runningTrips,
  onSaved,
}: {
  locations: StockLocation[];
  runningTrips: Trip[];
  onSaved: () => void;
}) {
  const [values, setValues] = useState<OpnameFormValues>(emptyOpnameForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, startLoading] = useTransition();
  const [pending, startSubmit] = useTransition();

  const location = locations.find((l) => l.id === values.locationId);
  const isVan = location?.type === "VAN";
  const tripsForVan = runningTrips.filter((trip) => trip.vanLocationId === values.locationId);
  const summary = summarize(values.rows);

  const patch = (next: Partial<OpnameFormValues>) =>
    setValues((prev) => ({ ...prev, ...next }));

  function chooseLocation(locationId: string) {
    setErrors({});
    setFormError(null);
    setLoadFailed(false);
    // `tripId` ikut dikosongkan: trip milik van SEBELUMNYA tidak berlaku untuk lokasi baru,
    // dan nilai yang tertinggal akan menautkan opname gudang ke trip yang tak terkait.
    patch({ locationId, rows: [], tripId: "" });

    startLoading(async () => {
      const result = await loadLocationRowsAction(locationId);
      if (!result) {
        setLoadFailed(true);
        return;
      }
      setValues((prev) => (prev.locationId === locationId ? { ...prev, rows: result.rows } : prev));
    });
  }

  function setCount(rowId: string, raw: string) {
    setValues((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => (row.rowId === rowId ? { ...row, actualQty: raw } : row)),
    }));
    setErrors((prev) => {
      if (!prev[rowId]) return prev;
      const { [rowId]: _cleared, ...rest } = prev;
      return rest;
    });
  }

  function addRow(productId: string, productName: string, condition: StockCondition) {
    const row = manualRow(productId, productName, condition);
    setValues((prev) =>
      prev.rows.some((r) => r.rowId === row.rowId) ? prev : { ...prev, rows: [...prev.rows, row] },
    );
  }

  const removeRow = (rowId: string) =>
    setValues((prev) => ({ ...prev, rows: prev.rows.filter((r) => r.rowId !== rowId) }));

  function submit() {
    const found = validateOpnameForm(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      if (found.rows) setFormError(found.rows);
      return;
    }

    startSubmit(async () => {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const result = await createOpnameAction(values, timeZone);
      if (result.ok) {
        onSaved();
        return;
      }
      setFormError(result.error);
      if (result.fieldErrors) setErrors(result.fieldErrors);
    });
  }

  const belumDihitung = summary.total - summary.counted;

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

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="locationId">Lokasi</Label>
            <Select value={values.locationId} onValueChange={chooseLocation}>
              <SelectTrigger id="locationId" className="w-full">
                <SelectValue placeholder="Pilih lokasi" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.locationId ? (
              <p className="text-xs text-danger-strong">{errors.locationId}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="opnameDate">Tanggal opname</Label>
            {/* `clearable={false}`: tanggal opname WAJIB, dan bakunya hari ini. Tombol
                hapus di sini hanya menawarkan jalan menuju form yang pasti ditolak. */}
            <DatePicker
              id="opnameDate"
              value={values.opnameDate}
              clearable={false}
              onChange={(next) => patch({ opnameDate: next })}
              ariaInvalid={Boolean(errors.opnameDate)}
            />
            {errors.opnameDate ? (
              <p className="text-xs text-danger-strong">{errors.opnameDate}</p>
            ) : null}
          </div>
        </div>

        {/* Isian trip HANYA untuk lokasi van — opname gudang tidak pernah milik trip
            mana pun, dan menawarkannya di sana mengundang tautan yang keliru.

            Disaring lagi ke trip yang memakai VAN INI (`vanLocationId`): menawarkan
            seluruh trip berjalan berarti menawarkan tautan yang pasti salah, sebab satu
            van hanya dipakai satu trip pada satu waktu. */}
        {isVan ? (
          tripsForVan.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tripId">Trip (opsional)</Label>
              <Select value={values.tripId} onValueChange={(next) => patch({ tripId: next })}>
                <SelectTrigger id="tripId" className="w-full">
                  <SelectValue placeholder="Tautkan ke trip berjalan" />
                </SelectTrigger>
                <SelectContent>
                  {tripsForVan.map((trip) => (
                    <SelectItem key={trip.id} value={trip.id}>
                      {trip.routeName ?? "Rute tidak dikenal"}
                      {trip.salesUserName ? ` · ${trip.salesUserName}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-hint">
                Opname akhir trip. Van harus kosong sebelum trip bisa ditutup.
              </p>
            </div>
          ) : (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Tidak ada trip berjalan yang memakai van ini. Opname tetap bisa disimpan —
              tautan trip memang opsional.
            </p>
          )
        ) : null}

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Memuat saldo lokasi…
          </p>
        ) : null}

        {loadFailed ? (
          <p
            role="alert"
            className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger-strong"
          >
            Saldo lokasi ini tidak bisa dimuat. Jangan lanjutkan — tanpa catatan sistem,
            hitungan fisik akan dibandingkan terhadap nol dan seluruh stoknya dianggap
            temuan baru.
          </p>
        ) : null}

        {values.locationId && !loading && !loadFailed ? (
          <CountTable
            rows={values.rows}
            errors={errors}
            onCount={setCount}
            onRemove={removeRow}
            onAdd={addRow}
          />
        ) : null}

        {values.locationId ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">Keterangan</Label>
            <Textarea
              id="notes"
              rows={2}
              value={values.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              placeholder="Mis. opname akhir trip, dihitung bersama sales"
            />
          </div>
        ) : null}
      </div>

      {/* Bar aksi LENGKET yang menyebut konsekuensi sebelum dikirim (pola owner/pricing,
          van-loadings, dan dialog tutup trip). */}
      <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="tabular text-muted-foreground">
            {formatNumber(summary.counted)} dari {formatNumber(summary.total)} baris dihitung
          </span>
          {summary.adjustments > 0 ? (
            <span className="tabular flex items-center gap-1 font-medium text-warning-strong">
              <TriangleAlert className="size-3.5" />
              {formatNumber(summary.adjustments)} baris berselisih
              {summary.surplus > 0 ? ` · lebih ${formatNumber(summary.surplus)}` : ""}
              {summary.shortage > 0 ? ` · kurang ${formatNumber(summary.shortage)}` : ""}
            </span>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-hint">
            {belumDihitung > 0
              ? `${formatNumber(belumDihitung)} baris belum diisi.`
              : "Selisih akan menerbitkan penyesuaian stok."}
          </p>
          <Button
            size="sm"
            onClick={submit}
            disabled={pending || loading || values.rows.length === 0 || belumDihitung > 0}
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            Simpan opname
          </Button>
        </div>
      </div>
    </div>
  );
}

function CountTable({
  rows,
  errors,
  onCount,
  onRemove,
  onAdd,
}: {
  rows: OpnameDraftRow[];
  errors: Record<string, string>;
  onCount: (rowId: string, raw: string) => void;
  onRemove: (rowId: string) => void;
  onAdd: (productId: string, productName: string, condition: StockCondition) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Hitung fisik</h3>
        <span className="text-xs text-hint">Sistem → Fisik → Selisih</span>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
          Lokasi ini tidak punya saldo tercatat. Tambahkan produk di bawah bila fisiknya
          ternyata ada.
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-md border border-border">
          {rows.map((row) => (
            <CountRow
              key={row.rowId}
              row={row}
              error={errors[row.rowId]}
              onCount={onCount}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}

      <AddRow onAdd={onAdd} />
    </div>
  );
}

function CountRow({
  row,
  error,
  onCount,
  onRemove,
}: {
  row: OpnameDraftRow;
  error?: string;
  onCount: (rowId: string, raw: string) => void;
  onRemove: (rowId: string) => void;
}) {
  const counted = parseCount(row.actualQty);
  const discrepancy = counted === null ? null : counted - row.systemQty;

  return (
    <li className="flex items-center gap-2 border-b border-muted px-3 py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.8rem] font-medium">{row.productName}</p>
        <p className="tabular text-[0.7rem] text-hint">
          {CONDITION_LABEL[row.condition]} · sistem {formatNumber(row.systemQty)}
        </p>
      </div>

      <NumericInput
        mode="integer"
        aria-label={`Hitungan fisik ${row.productName} ${CONDITION_LABEL[row.condition]}`}
        className="h-8 w-20 text-right"
        value={row.actualQty}
        onValueChange={(next) => onCount(row.rowId, next)}
        aria-invalid={Boolean(error)}
      />

      <span
        className={cn(
          "tabular w-14 shrink-0 text-right text-xs font-medium",
          discrepancy === null && "text-hint",
          discrepancy !== null && discrepancy > 0 && "text-success-strong",
          discrepancy !== null && discrepancy < 0 && "text-danger-strong",
        )}
      >
        {discrepancy === null
          ? "—"
          : discrepancy === 0
            ? "0"
            : `${discrepancy > 0 ? "+" : "−"}${formatNumber(Math.abs(discrepancy))}`}
      </span>

      {/* Hanya baris TAMBAHAN yang bisa dibuang. Baris dari saldo sistem tidak boleh
          dihilangkan: membuangnya berarti melewatkannya dari hitungan tanpa jejak,
          dan itu persis kesalahan yang paling mahal di layar ini. */}
      {row.addedManually ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          aria-label={`Hapus baris ${row.productName}`}
          onClick={() => onRemove(row.rowId)}
        >
          <Trash2 className="size-3.5" />
        </Button>
      ) : (
        <span className="w-7 shrink-0" />
      )}
    </li>
  );
}

/**
 * Menambahkan barang yang ADA FISIKNYA tapi tidak tercatat sistem.
 *
 * Tanpa jalur ini opname hanya bisa melaporkan barang hilang, tak pernah barang
 * ditemukan — padahal keduanya sama-sama temuan yang harus masuk pembukuan.
 */
function AddRow({
  onAdd,
}: {
  onAdd: (productId: string, productName: string, condition: StockCondition) => void;
}) {
  const [product, setProduct] = useState<{ id: string; name: string } | null>(null);
  const [condition, setCondition] = useState<StockCondition>("GOOD");

  return (
    <div className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-border p-2">
      <div className="min-w-[10rem] flex-1">
        <Combobox
          value={product?.id ?? ""}
          selected={product ? { value: product.id, label: product.name } : undefined}
          fetcher={searchProductsAction}
          onChange={(option) =>
            setProduct(option ? { id: option.value, name: option.label } : null)
          }
          placeholder="Tambah produk"
          searchPlaceholder="Cari nama atau SKU…"
        />
      </div>
      <Select value={condition} onValueChange={(next) => setCondition(next as StockCondition)}>
        {/* Lebih lebar dari sebelumnya: "Lewat best-before" terpotong di `w-28`, dan
            kondisi yang terbaca separuh adalah kondisi yang salah dipilih. */}
        <SelectTrigger size="sm" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CONDITIONS.map((c) => (
            <SelectItem key={c} value={c}>
              {CONDITION_LABEL[c]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!product}
        onClick={() => {
          if (!product) return;
          onAdd(product.id, product.name, condition);
          setProduct(null);
        }}
      >
        <Plus className="size-4" />
        Tambah
      </Button>
    </div>
  );
}
