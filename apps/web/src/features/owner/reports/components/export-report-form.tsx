"use client";

import { useState, useTransition } from "react";
import { FileDown, Loader2 } from "lucide-react";
import type { ReportFormat, ReportType } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { DatePicker } from "@/shared/ui/date-picker";
import { cn } from "@/shared/lib/cn";
import {
  createReportExportAction,
  searchLocationsAction,
  searchOutletsAction,
  searchProductsAction,
  searchSalesUsersAction,
} from "../actions";
import {
  EXPORT_FORMAT_OPTIONS,
  EXPORT_REPORT_TYPE_OPTIONS,
  FOC_REASON_OPTIONS,
  INVOICE_STATUS_OPTIONS,
  MOVEMENT_TYPE_OPTIONS,
  defaultExportValues,
  filtersFor,
  isSingleDate,
  optionOf,
  type ExportFormValues,
} from "../form";

/**
 * Form pembuat job ekspor (UC-O-26 §19).
 *
 * Empat hal yang membentuknya:
 *
 * (a) **Saringan yang tak relevan HILANG, bukan dimatikan.** Isian mati tetap menempati
 *     ruang dan tetap mengundang pertanyaan "kenapa saya tak boleh mengisinya"; yang
 *     dibutuhkan owner adalah tahu saringan apa yang BERLAKU untuk laporan yang
 *     dipilihnya. Daftarnya datang dari `filtersFor()` — satu tempat yang bisa
 *     dicocokkan dengan builder di backend.
 *
 * (b) **Laporan SALDO hanya menampilkan SATU pemilih tanggal.** Umur piutang adalah saldo:
 *     ia punya POSISI, bukan rentang. Tanggalnya boleh lampau — server merekonstruksinya
 *     dari alokasi kuitansi sampai tanggal itu — tapi tanggal MULAI tak punya arti, dan
 *     pemilih kedua hanya menawarkan nilai yang diabaikan server: owner yang menggesernya
 *     lalu melihat angka yang sama akan menyimpulkan layarnya rusak.
 *
 * (c) **Hasilnya dilaporkan INLINE di bawah tombol**, bukan lewat toast: belum ada satu
 *     pun toast di repo ini, dan menambahkannya untuk satu layar melahirkan dua cara
 *     melaporkan hasil di aplikasi yang sama.
 *
 * (d) **Tombolnya tidak dimatikan oleh isian yang belum lengkap.** Ia tetap hidup dan
 *     SEBABNYA dikatakan saat ditekan — pola yang sama dengan layar Titipan di mobile.
 *     Tombol mati tanpa keterangan memaksa owner menebak isian mana yang kurang.
 */
export function ExportReportForm({
  defaultRange,
}: {
  /** Periode baku dihitung di SERVER lalu dioperkan: `new Date()` di render pertama klien
   *  menghasilkan nilai yang berbeda dari server, dan itu hydration mismatch yang pasti. */
  defaultRange: { dateFrom: string; dateTo: string };
}) {
  const [values, setValues] = useState<ExportFormValues>(() =>
    defaultExportValues(defaultRange),
  );
  // Label pilihan disimpan bersama idnya: `Combobox` menerima `selected` sebagai OPSI
  // utuh, sebab hanya pemanggil yang tahu dari mana labelnya berasal.
  const [outlet, setOutlet] = useState<ComboboxOption | null>(null);
  const [sales, setSales] = useState<ComboboxOption | null>(null);
  const [product, setProduct] = useState<ComboboxOption | null>(null);
  const [location, setLocation] = useState<ComboboxOption | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const option = optionOf(values.reportType);
  const filters = filtersFor(values.reportType);
  const singleDate = isSingleDate(values.reportType);

  const patch = (next: Partial<ExportFormValues>) => {
    setValues((prev) => ({ ...prev, ...next }));
    // Hasil sebelumnya dibuang begitu isiannya disentuh: pesan "berhasil" yang bertahan di
    // bawah form yang sudah diubah terbaca seperti konfirmasi atas isian yang BARU.
    setResult(null);
  };

  const submit = () => {
    startTransition(async () => {
      const res = await createReportExportAction(values);
      setResult(
        res.ok
          ? {
              ok: true,
              message:
                "Ekspor masuk antrean. Berkasnya akan muncul di daftar di bawah dalam beberapa detik.",
            }
          : { ok: false, message: res.error },
      );
    });
  };

  return (
    <section className="rounded-lg border border-border bg-card p-4 lg:p-5">
      <h2 className="text-sm font-medium">Ekspor laporan</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Berkasnya dirakit di latar. Setelah siap, unduh dari daftar di bawah.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="export-type">Jenis laporan</Label>
          <Select
            value={values.reportType}
            onValueChange={(value) => {
              setOutlet(null);
              setSales(null);
              setProduct(null);
              setLocation(null);
              // Saringan lama DIBUANG saat jenis berganti, tidak dibawa diam-diam: nilai
              // yang tertinggal dari jenis sebelumnya tak akan terlihat lagi di layar
              // (isiannya hilang) tapi tetap ikut terkirim — dan `toCreateExportPayload`
              // memang membuangnya, jadi mengosongkannya di sini menjaga keduanya sepakat.
              patch({
                ...defaultExportValues({
                  dateFrom: values.dateFrom,
                  dateTo: values.dateTo,
                }),
                reportType: value as ReportType,
                format: values.format,
              });
            }}
          >
            <SelectTrigger id="export-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPORT_REPORT_TYPE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-hint">{option.hint}</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="export-format">Format berkas</Label>
          <Select
            value={values.format}
            onValueChange={(value) => patch({ format: value as ReportFormat })}
          >
            <SelectTrigger id="export-format">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPORT_FORMAT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-hint">
            {EXPORT_FORMAT_OPTIONS.find((o) => o.value === values.format)?.hint}
          </p>
        </div>

        {singleDate ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-as-of">Posisi per tanggal</Label>
            <DatePicker
              id="export-as-of"
              value={values.dateTo}
              onChange={(value) => patch({ dateTo: value, dateFrom: value })}
              clearable={false}
            />
            <p className="text-xs text-hint">
              Laporan ini adalah SALDO: sisa tagihan dihitung dari pembayaran yang tercatat
              sampai tanggal ini. Tagihan dan pembayaran yang dibatalkan sesudahnya tetap
              dihitung sebagaimana keadaannya saat itu.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="export-from">Tanggal mulai</Label>
              <DatePicker
                id="export-from"
                value={values.dateFrom}
                onChange={(value) => patch({ dateFrom: value })}
                max={values.dateTo || undefined}
                clearable={false}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="export-to">Tanggal akhir</Label>
              <DatePicker
                id="export-to"
                value={values.dateTo}
                onChange={(value) => patch({ dateTo: value })}
                min={values.dateFrom || undefined}
                clearable={false}
              />
            </div>
          </>
        )}

        {filters.includes("outletId") && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-outlet">Outlet</Label>
            <Combobox
              id="export-outlet"
              value={values.outletId}
              selected={outlet ?? undefined}
              fetcher={searchOutletsAction}
              onChange={(option) => {
                setOutlet(option);
                patch({ outletId: option?.value ?? "" });
              }}
              placeholder="Semua outlet"
            />
          </div>
        )}

        {filters.includes("salesUserId") && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-sales">
              {values.reportType === "OPERATIONAL_ACTIVITY" ? "Pengguna" : "Sales"}
            </Label>
            <Combobox
              id="export-sales"
              value={values.salesUserId}
              selected={sales ?? undefined}
              fetcher={searchSalesUsersAction}
              onChange={(option) => {
                setSales(option);
                patch({ salesUserId: option?.value ?? "" });
              }}
              placeholder={
                values.reportType === "OPERATIONAL_ACTIVITY" ? "Pilih pengguna" : "Semua sales"
              }
            />
            {values.reportType === "OPERATIONAL_ACTIVITY" && (
              <p className="text-xs text-hint">
                Wajib dipilih — laporan aktivitas selalu tentang satu orang.
              </p>
            )}
          </div>
        )}

        {filters.includes("productId") && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-product">Produk</Label>
            <Combobox
              id="export-product"
              value={values.productId}
              selected={product ?? undefined}
              fetcher={searchProductsAction}
              onChange={(option) => {
                setProduct(option);
                patch({ productId: option?.value ?? "" });
              }}
              placeholder="Semua produk"
            />
          </div>
        )}

        {filters.includes("locationId") && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-location">Lokasi</Label>
            <Combobox
              id="export-location"
              value={values.locationId}
              selected={location ?? undefined}
              fetcher={searchLocationsAction}
              onChange={(option) => {
                setLocation(option);
                patch({ locationId: option?.value ?? "" });
              }}
              placeholder="Semua lokasi"
            />
          </div>
        )}

        {filters.includes("movementType") && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-movement">Jenis mutasi</Label>
            <Select
              value={values.movementType || "ALL"}
              onValueChange={(value) => patch({ movementType: value === "ALL" ? "" : value })}
            >
              <SelectTrigger id="export-movement">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua jenis</SelectItem>
                {MOVEMENT_TYPE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {filters.includes("focReason") && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="export-reason">Alasan</Label>
            <Select
              value={values.focReason || "ALL"}
              onValueChange={(value) => patch({ focReason: value === "ALL" ? "" : value })}
            >
              <SelectTrigger id="export-reason">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua alasan</SelectItem>
                {FOC_REASON_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {filters.includes("invoiceStatuses") && (
        <fieldset className="mt-4">
          <legend className="text-sm font-medium">Status invoice</legend>
          <p className="mt-1 text-xs text-hint">
            Tanpa pilihan berarti SEMUA status ikut, termasuk yang dibatalkan — laporan
            pajak perlu bisa menjelaskan nomor dokumen yang bolong.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {INVOICE_STATUS_OPTIONS.map((o) => {
              const active = values.invoiceStatuses.includes(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    patch({
                      invoiceStatuses: active
                        ? values.invoiceStatuses.filter((s) => s !== o.value)
                        : [...values.invoiceStatuses, o.value],
                    })
                  }
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:bg-accent",
                  )}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="button" onClick={submit} disabled={isPending}>
          {isPending ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : (
            <FileDown aria-hidden className="size-4" />
          )}
          Buat berkas
        </Button>
        {result && (
          <p
            role="status"
            className={cn(
              "text-sm",
              result.ok ? "text-muted-foreground" : "text-destructive",
            )}
          >
            {result.message}
          </p>
        )}
      </div>
    </section>
  );
}
