"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, AlertTriangle, Loader2, Plus, Trash2 } from "lucide-react";
import type { PackageType, StockLocation, TripDetail } from "@anekasnack/types";
import { formatNumber } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox } from "@/shared/ui/combobox";
import { NumericInput } from "@/shared/ui/numeric-input";
import { cn } from "@/shared/lib/cn";
import { createVanLoadingAction, searchProductsAction } from "../actions";
import {
  exceedingProducts,
  labelPrefixFor,
  nextPackageLabel,
  packingTotals,
  validatePackingDraft,
} from "../packing";
import type { PackingDraftRow } from "../types";
import { labelProduk } from "@/shared/lib/product-label";

const PACKAGE_TYPES: { value: PackageType; label: string }[] = [
  { value: "KARDUS", label: "Kardus" },
  { value: "PLASTIK", label: "Plastik" },
  { value: "LOOSE", label: "Satuan" },
];

/**
 * Penyusun packing list muat van — ber-DRAF.
 *
 * Polanya `owner/pricing/[id]`: perubahan tertahan di klien, dikirim SEKALI lewat satu
 * permintaan, dan bar aksi lengket menyebut BERAPA baris yang belum tersimpan. Alasannya
 * sama: dokumen muat van adalah satu kesatuan, dan mengirim per baris membuat kegagalan
 * di tengah meninggalkan van terisi separuh tanpa dokumen yang menjelaskannya.
 *
 * Beberapa baris untuk PRODUK YANG SAMA adalah bentuk yang benar (dua kardus sanjai),
 * dan barisnya sengaja tidak digabung: yang diagregasi per (produk, kondisi) adalah
 * MOVEMENT-nya di backend, bukan tampilannya di sini. Menggabungkan di layar akan
 * menghapus label kardus yang justru jadi alasan packing list ada.
 *
 * Hanya kondisi `GOOD` — barang rusak atau mendekati kedaluwarsa tidak dijual keliling,
 * dan backend menolaknya. Karena itu tak ada pemilih kondisi sama sekali.
 */
export function PackingListEditor({
  trip,
  warehouses,
  availableByProduct,
  productNames,
}: {
  trip: TripDetail;
  warehouses: StockLocation[];
  /** Saldo `GOOD` di gudang terpilih, per produk — dasar peringatan "melebihi stok". */
  availableByProduct: Record<string, number>;
  /**
   * Nama produk dari SALDO gudang, untuk melabeli peringatan tanpa memanggil ulang daftar
   * produk. Sengaja tidak cukup sendirian: produk bersaldo NOL tidak punya baris saldo,
   * sehingga namanya tak pernah ada di sini — dan justru produk itulah yang paling sering
   * memicu peringatan "melebihi stok". Nama dari baris draf yang dipakai lebih dulu.
   */
  productNames: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rows, setRows] = useState<PackingDraftRow[]>([]);
  const [sourceLocationId, setSourceLocationId] = useState(warehouses[0]?.id ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  /**
   * Nama yang DIPAJANG untuk sebuah produk pada peringatan stok.
   *
   * Urutannya bukan selera: baris draf lebih dulu, sebab di sanalah nama yang BARU SAJA
   * dilihat pengguna saat memilih dari combobox — dan setiap produk yang muncul di
   * peringatan pasti berasal dari salah satu baris itu. Saldo gudang jadi cadangan kedua,
   * lalu label yang MENGAKU tidak tahu. Yang dihapus dari rantai ini: `row.productId`.
   * Peringatan yang menyebut UUID tidak bisa ditindaklanjuti siapa pun — staf gudang tidak
   * menghafal id, dan pesannya menghentikan pekerjaan alih-alih mengarahkannya.
   */
  const namaProduk = useCallback(
    (productId: string) =>
      labelProduk(
        rows.find((r) => r.productId === productId && r.productName)?.productName ??
          productNames[productId],
      ),
    [rows, productNames],
  );

  const totals = useMemo(() => packingTotals(rows), [rows]);
  const exceeding = useMemo(
    () => exceedingProducts(totals, availableByProduct),
    [totals, availableByProduct],
  );

  /**
   * Memperingatkan saat menutup tab dengan draf tersisa.
   *
   * Hanya `beforeunload` — navigasi DI DALAM aplikasi tidak bisa dicegat App Router
   * tanpa membajak `<Link>`, dan setengah penjagaan yang tampak lengkap justru
   * menyesatkan. Bar aksi lengket yang selalu menyebut jumlah baris belum tersimpan
   * adalah penjagaan yang sebenarnya.
   */
  useEffect(() => {
    if (rows.length === 0) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [rows.length]);

  const addRow = (packageType: PackageType = "KARDUS") => {
    setRows((current) => [
      ...current,
      {
        rowId: crypto.randomUUID(),
        packageLabel: nextPackageLabel(current, labelPrefixFor(packageType)),
        packageType,
        productId: "",
        productName: "",
        qty: "",
        weightKg: "",
      },
    ]);
  };

  const patchRow = (rowId: string, patch: Partial<PackingDraftRow>) => {
    setRows((current) =>
      current.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)),
    );
    // Pesan kesalahan baris ikut hilang begitu barisnya disunting — membiarkannya
    // membuat staf mengira koreksinya belum diterima.
    setErrors((current) => {
      if (!(rowId in current)) return current;
      const { [rowId]: _dibuang, ...sisa } = current;
      return sisa;
    });
  };

  const removeRow = (rowId: string) =>
    setRows((current) => current.filter((row) => row.rowId !== rowId));

  const submit = () => {
    setFormError(null);
    const found = validatePackingDraft(rows);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setFormError(found.form ?? "Periksa kembali baris yang ditandai.");
      return;
    }
    if (!sourceLocationId) {
      setFormError("Pilih gudang asal terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const result = await createVanLoadingAction(
        trip.id,
        sourceLocationId,
        rows,
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      );
      if (result.ok) {
        setRows([]);
        setErrors({});
        // Status trip berubah ke Berjalan sebagai akibat — muat ulang data server
        // alih-alih menambal keadaan di klien.
        router.refresh();
        return;
      }
      setFormError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:max-w-sm">
        <div className="space-y-1.5">
          <Label htmlFor="sourceLocationId">Gudang asal</Label>
          <Select value={sourceLocationId || undefined} onValueChange={setSourceLocationId}>
            <SelectTrigger id="sourceLocationId">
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
          <p className="text-xs text-hint">
            Wajib disebut, tidak ditebak dari &ldquo;gudang satu-satunya&rdquo; — menebaknya
            berarti dokumen ini diam-diam salah lokasi begitu gudang kedua dibuka.
          </p>
        </div>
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

      {exceeding.length > 0 ? (
        <div className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning-strong">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Jumlah melebihi stok gudang</p>
            <ul className="mt-1 space-y-0.5 text-xs">
              {exceeding.map((row) => (
                <li key={row.productId}>
                  {namaProduk(row.productId)}: diminta{" "}
                  <span className="tabular">{formatNumber(row.requested)}</span>, tersedia{" "}
                  <span className="tabular">{formatNumber(row.available)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs">
              Server akan menolaknya. Angka di atas dijumlahkan dari SELURUH baris — dua
              kardus produk sama masing-masing bisa terlihat aman.
            </p>
          </div>
        </div>
      ) : null}

      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li
            key={row.rowId}
            className={cn(
              "rounded-lg border bg-card p-3",
              errors[row.rowId] ? "border-danger-strong/40" : "border-border",
            )}
          >
            <div className="grid gap-2 sm:grid-cols-[7rem_1fr_6rem_6rem_auto] sm:items-end">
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
                  Jumlah (pcs)
                </Label>
                <NumericInput
                  id={`qty-${row.rowId}`}
                  mode="integer"
                  value={row.qty}
                  onValueChange={(qty) => patchRow(row.rowId, { qty })}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor={`weight-${row.rowId}`} className="text-xs">
                  Berat (kg)
                </Label>
                {/* Mode `decimal`: berat memang berpecahan. `currency` di sini akan
                    mengubah "12,5" jadi 125 — sepuluh kali lipat tanpa satu pun tanda. */}
                <NumericInput
                  id={`weight-${row.rowId}`}
                  mode="decimal"
                  placeholder="opsional"
                  value={row.weightKg}
                  onValueChange={(weightKg) => patchRow(row.rowId, { weightKg })}
                />
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Hapus baris ${row.packageLabel || "kemasan"}`}
                onClick={() => removeRow(row.rowId)}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>

            {errors[row.rowId] ? (
              <p role="alert" className="mt-2 text-xs text-danger-strong">
                {errors[row.rowId]}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        {PACKAGE_TYPES.map((type) => (
          <Button
            key={type.value}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addRow(type.value)}
          >
            <Plus className="size-4" />
            {type.label}
          </Button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          Belum ada kemasan. Tambahkan satu baris per kardus atau plastik — produk yang
          sama boleh muncul di beberapa baris.
        </p>
      ) : null}

      {/* Bar aksi LENGKET yang menyebut BERAPA baris belum tersimpan. Inilah penjagaan
          sesungguhnya terhadap draf yang tertinggal — bukan dialog konfirmasi navigasi. */}
      {rows.length > 0 ? (
        <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:-mx-6 lg:px-6">
          <p className="text-sm text-muted-foreground">
            <span className="tabular font-medium text-foreground">{totals.rowCount}</span> kemasan
            {" · "}
            <span className="tabular font-medium text-foreground">
              {formatNumber(totals.totalQty)}
            </span>{" "}
            pcs
            {totals.totalWeightKg !== null ? (
              <>
                {" · "}
                <span className="tabular">{totals.totalWeightKg}</span> kg
              </>
            ) : null}
            <span className="ml-1">belum tersimpan</span>
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRows([])}
              disabled={pending}
            >
              Kosongkan
            </Button>
            <Button type="button" size="sm" onClick={submit} disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                  Menyimpan…
                </>
              ) : (
                "Simpan muat van"
              )}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
