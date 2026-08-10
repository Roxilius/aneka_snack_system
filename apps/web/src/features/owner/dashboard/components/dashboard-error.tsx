"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import type { ApiFailure } from "@/server/server-client";

/**
 * State gagal muat (web). Yang gagal hanya SATU permintaan angka, bukan seluruh
 * halaman — jadi jangan ambil alih layar: banner tipis + KPI tetap di tempatnya
 * dengan strip "—", sehingga jelas angkanya yang belum ada dan navigasi masih hidup.
 *
 * Pesan & kode diambil dari `ApiFailure` apa adanya (sudah dipetakan `messageForCode`),
 * bukan kalimat generik: "sesi habis", "server rusak", dan "respons melanggar kontrak"
 * butuh tindakan yang berbeda dan tidak boleh berbunyi sama.
 *
 * Web tidak menyimpan cache dashboard; pola "data tersimpan/basi" khusus mobile
 * (keputusan offline-A). Karena itu tidak ada angka lama yang ditampilkan di sini.
 */
export function DashboardError({ failure }: { failure: ApiFailure }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-4">
      <div
        role="alert"
        className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-danger/25 bg-danger-soft px-4 py-3"
      >
        <WifiOff className="size-4 shrink-0 text-danger" />
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[0.8rem] font-semibold text-danger-strong">
            Angka dashboard gagal dimuat
          </span>
          <span className="text-xs text-danger-strong/80">{failure.message}</span>
        </div>
        {failure.code ? (
          <span className="tabular text-[0.65rem] text-danger-strong/70">({failure.code})</span>
        ) : null}
        <button
          type="button"
          onClick={() => startTransition(() => router.refresh())}
          disabled={pending}
          className="ml-auto flex min-h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-70"
        >
          <RefreshCw className={pending ? "size-3.5 animate-spin" : "size-3.5"} />
          {pending ? "Mencoba…" : "Coba lagi"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {["Total Penjualan", "Total Piutang", "Kas Belum Disetor", "Trip Aktif"].map((label) => (
          <div key={label} className="flex flex-col rounded-lg border border-border bg-card p-4">
            <span className="text-[0.8rem] font-medium text-muted-foreground">{label}</span>
            <p className="tabular mt-2.5 text-2xl leading-tight font-medium text-border">—</p>
            <p className="mt-1.5 text-[0.7rem] text-hint">belum ada data</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="flex flex-col rounded-lg border border-border bg-card p-4 sm:p-5">
          <h2 className="font-display text-sm font-semibold">Tren Penjualan</h2>
          <p className="mt-0.5 text-xs text-hint">30 hari terakhir</p>
          <p className="mt-4 grid h-44 place-items-center rounded-md border border-dashed border-border px-4 text-center text-xs text-hint">
            Grafik muncul setelah data berhasil dimuat
          </p>
        </section>
        <EmptyPanel title="Produk Terlaris" subtitle="Berdasarkan nilai penjualan" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.55fr]">
        <EmptyPanel title="Stok Menipis" />
        <EmptyPanel title="Transaksi Terbaru" />
      </div>
    </div>
  );
}

function EmptyPanel({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <section className="flex flex-col rounded-lg border border-border bg-card p-4 sm:p-5">
      <h2 className="font-display text-sm font-semibold">{title}</h2>
      {subtitle ? <p className="mt-0.5 text-xs text-hint">{subtitle}</p> : null}
      <p className="grid flex-1 place-items-center py-10 text-xs text-hint">Tidak ada data</p>
    </section>
  );
}
