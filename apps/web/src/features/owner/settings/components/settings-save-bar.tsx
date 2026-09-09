"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";

/**
 * Bar aksi lengket, bentuk yang sama dengan `price-editor` — menyebut BERAPA perubahan,
 * bukan sekadar "ada perubahan": owner perlu tahu apakah ia menyunting satu isian atau
 * tak sengaja mengubah lima.
 *
 * Pesan gagal dipajang UTUH di sini, bukan disorot per isian. Penolakan bulk datang
 * sebagai satu kalimat yang sudah menyebut setiap kunci bermasalah beserta rentangnya
 * ("default_invoice_due_days harus bilangan bulat 1–180"), dan memecahnya kembali
 * menjadi sorotan per field berarti menebak format kalimat server.
 */
export function SettingsSaveBar({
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
