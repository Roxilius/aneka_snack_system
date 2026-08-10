import type { ApiFailure } from "@/server/server-client";

/**
 * Tampilan gagal-muat untuk Server Component (UI netral).
 *
 * Menerima `ApiFailure` apa adanya supaya pesan yang muncul adalah pesan yang sudah
 * dipetakan dari `errors.code` (§16.2) — bukan "gagal memuat" generik yang ditulis ulang
 * di tiap layar. `code` ditampilkan kecil sebagai pegangan saat pelaporan masalah.
 */
export function LoadError({ failure }: { failure: ApiFailure }) {
  return (
    <div
      role="alert"
      className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
    >
      {failure.message}
      {failure.code && <span className="ml-2 text-xs text-hint">({failure.code})</span>}
    </div>
  );
}
