"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { AlertCircle, Loader2, TrendingDown, TrendingUp } from "lucide-react";
import type { PriceCode, Product } from "@anekasnack/types";
import { formatCurrency, groupDigits } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/shared/lib/cn";
import { savePriceCodeItemsAction } from "../../actions";
import { countChanges, initialDraft, toItemsPayload, toPriceRows } from "../../selectors";
import type { PriceDraft, PriceRowView } from "../../types";

/**
 * Penyunting harga satu price code: SELURUH produk aktif + kolom harga.
 *
 * Tiga keputusan yang menentukan bentuknya:
 *
 * 1. Seluruh produk ditampilkan, bukan hanya yang berharga khusus. Menyembunyikan
 *    sisanya membuat owner mengira produk itu tidak terjual di outlet tersebut,
 *    padahal ia terjual di harga dasar.
 * 2. Isian KOSONG = pakai harga dasar, dan itemnya benar-benar dihapus saat Simpan.
 *    Itu satu-satunya cara membatalkan harga khusus, jadi disebut sebagai petunjuk —
 *    bukan dibiarkan ditebak.
 * 3. Perubahan tertahan sebagai DRAF; satu tombol mengirim `PUT /items` sekali.
 *    Menyimpan per baris berarti puluhan permintaan yang bisa gagal separuh jalan,
 *    dan meninggalkan daftar harga yang setengah lama setengah baru.
 */
export function PriceEditor({
  priceCode,
  products,
  canUpdate,
}: {
  priceCode: PriceCode;
  products: Product[];
  canUpdate: boolean;
}) {
  const saved = useMemo(
    () => initialDraft(products, priceCode.items ?? []),
    [products, priceCode.items],
  );

  const [draft, setDraft] = useState<PriceDraft>(saved);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Setelah Simpan berhasil, RSC memuat ulang price code — draf ikut disetel ke keadaan
  // tersimpan yang baru, sehingga bar aksi menghilang alih-alih terus menyatakan
  // "2 perubahan belum disimpan" untuk perubahan yang sudah tersimpan.
  useEffect(() => setDraft(saved), [saved]);

  const rows = toPriceRows(products, draft);
  const changes = countChanges(draft, saved);

  /**
   * Peringatan saat menavigasi keluar dengan draf tersisa. `beforeunload` hanya
   * menangkap tutup-tab/refresh — navigasi di dalam aplikasi ditangani konfirmasi pada
   * tautan kembali di header. Keduanya perlu; yang ini menutup jalur yang paling mudah
   * membuat pekerjaan setengah jam hilang tanpa sepatah kata.
   */
  useEffect(() => {
    if (changes === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes]);

  const setPrice = (productId: string, raw: string) => {
    // Topeng ribuan saat mengetik — sama seperti isian `basePrice` di `product-form.tsx`;
    // konversi ke integer terjadi di `toItemsPayload`.
    setDraft((prev) => ({ ...prev, [productId]: groupDigits(raw) }));
  };

  const reset = () => {
    setError(null);
    setDraft(saved);
  };

  const save = () => {
    setError(null);
    startTransition(async () => {
      const result = await savePriceCodeItemsAction(priceCode.id, toItemsPayload(draft));
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* ≥1024px — tabel penuh, kolom harga rata kanan. */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Produk</TableHead>
              <TableHead className="w-40 text-right">Harga dasar</TableHead>
              <TableHead className="w-44 text-right">Harga code</TableHead>
              <TableHead className="w-40 text-right">Selisih</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.productId}>
                <TableCell>
                  <p className="truncate font-medium">{row.name}</p>
                  <p className="tabular truncate text-xs text-muted-foreground">{row.sku}</p>
                </TableCell>
                <TableCell className="tabular text-right text-sm text-muted-foreground">
                  {formatCurrency(row.basePrice)}
                </TableCell>
                <TableCell className="text-right">
                  <PriceInput
                    row={row}
                    value={draft[row.productId] ?? ""}
                    disabled={!canUpdate || pending}
                    onChange={setPrice}
                  />
                </TableCell>
                <TableCell className="text-right">
                  <DeltaLabel row={row} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu per produk, BUKAN tabel yang digulir menyamping: tabel bergulir
          menyamar sebagai daftar yang terpotong, dan kolom harga tak pernah terlihat. */}
      <ul className="flex flex-col gap-2 lg:hidden">
        {rows.map((row) => (
          <li key={row.productId} className="rounded-lg border border-border bg-card p-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{row.name}</p>
              <p className="tabular truncate text-xs text-muted-foreground">
                {row.sku} · dasar {formatCurrency(row.basePrice)}
              </p>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <PriceInput
                row={row}
                value={draft[row.productId] ?? ""}
                disabled={!canUpdate || pending}
                onChange={setPrice}
                className="flex-1"
              />
              <DeltaLabel row={row} />
            </div>
          </li>
        ))}
      </ul>

      <p className="text-xs text-hint">
        Kosongkan isian harga bila produk itu memakai harga dasar — itulah cara
        membatalkan harga khusus.
      </p>

      {canUpdate ? (
        <SaveBar
          changes={changes}
          pending={pending}
          error={error}
          onReset={reset}
          onSave={save}
        />
      ) : null}
    </div>
  );
}

function PriceInput({
  row,
  value,
  disabled,
  onChange,
  className,
}: {
  row: PriceRowView;
  value: string;
  disabled: boolean;
  onChange: (productId: string, raw: string) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border border-border pl-3 focus-within:ring-2 focus-within:ring-ring",
        disabled && "opacity-60",
        className,
      )}
    >
      <span className="text-sm text-muted-foreground">Rp</span>
      <Input
        inputMode="numeric"
        autoComplete="off"
        value={value}
        disabled={disabled}
        // Placeholder MENYEBUTKAN harga dasar: isian kosong bukan "belum diisi"
        // melainkan "pakai angka ini", dan itu harus terbaca tanpa membaca petunjuk.
        placeholder={groupDigits(row.basePrice)}
        aria-label={`Harga ${row.name}`}
        onChange={(e) => onChange(row.productId, e.target.value)}
        className="border-0 pl-0 text-right tabular focus-visible:ring-0"
      />
    </div>
  );
}

/**
 * Tiga keadaan yang berbeda maknanya: lebih mahal, lebih murah, sama persis, dan
 * "pakai dasar". Yang terakhir BUKAN selisih nol — nol berarti owner sengaja menyamakan
 * harganya, sedangkan kosong berarti harga itu akan ikut bila harga dasar naik.
 */
function DeltaLabel({ row }: { row: PriceRowView }) {
  if (row.delta === null) {
    return <span className="text-xs text-muted-foreground">pakai dasar</span>;
  }
  if (row.delta === 0) {
    return <span className="text-xs text-muted-foreground">sama</span>;
  }
  const naik = row.delta > 0;
  const Icon = naik ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-1 text-xs font-medium",
        naik ? "text-success-strong" : "text-danger-strong",
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {naik ? "+" : "−"}
      {formatCurrency(Math.abs(row.delta))}
    </span>
  );
}

/**
 * Bar aksi menempel di BAWAH layar (`sticky`) dan menyebut BERAPA perubahan.
 * "Ada perubahan" saja tidak memberi tahu owner apakah ia menyunting satu baris atau
 * tak sengaja mengosongkan sepuluh.
 */
function SaveBar({
  changes,
  pending,
  error,
  onReset,
  onSave,
}: {
  changes: number;
  pending: boolean;
  error: string | null;
  onReset: () => void;
  onSave: () => void;
}) {
  const dirty = changes > 0;

  return (
    <div
      className={cn(
        "sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-border bg-card/95 px-4 py-3 backdrop-blur",
        "lg:-mx-6 lg:flex-row lg:items-center lg:justify-between lg:px-6",
      )}
    >
      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 text-sm text-danger-strong lg:items-center"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 lg:mt-0" />
          {error}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {dirty ? (
            <>
              <span className="tabular font-medium text-foreground">{changes}</span> perubahan
              belum disimpan
            </>
          ) : (
            "Semua perubahan tersimpan"
          )}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1 lg:flex-none"
          onClick={onReset}
          disabled={!dirty || pending}
        >
          Batalkan
        </Button>
        <Button
          type="button"
          className="flex-1 lg:flex-none"
          onClick={onSave}
          disabled={!dirty || pending}
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Menyimpan…
            </>
          ) : (
            "Simpan perubahan"
          )}
        </Button>
      </div>
    </div>
  );
}
