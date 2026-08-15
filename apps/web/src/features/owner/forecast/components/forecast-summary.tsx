import { Factory, HelpCircle, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import type { ForecastPeriod } from "../params";
import type { ForecastSummary } from "../types";

/**
 * Dua kartu ringkasan di atas tabel. Angkanya datang dari `summarize` — TIDAK dihitung
 * ulang di JSX, sebab angka yang dirakit di tengah markup tidak bisa diuji, dan justru
 * dua angka inilah yang paling mungkin dibaca sekilas lalu dipercaya.
 *
 * Keduanya menghitung dari daftar PENUH, bukan hasil filter: ringkasan yang ikut menyusut
 * saat tab diganti berhenti menjadi ringkasan.
 */
export function ForecastSummaryCards({
  summary,
  period,
}: {
  summary: ForecastSummary;
  period: ForecastPeriod;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <SummaryCard
          label="Perlu diproduksi"
          value={summary.needProduction}
          unit={`dari ${summary.total} produk`}
          hint="Stok sudah di bawah ambang yang ditetapkan di master produk."
          icon={Factory}
          tone="warning"
        />
        <SummaryCard
          label="Belum bisa dihitung"
          value={summary.unmeasurable}
          unit={`dari ${summary.total} produk`}
          hint={`Belum ada penjualan tercatat dalam ${period} hari terakhir.`}
          icon={HelpCircle}
          tone="info"
        />
      </div>

      {/*
        Batas ketelitian disebutkan, bukan disembunyikan. Selama modul penjualan belum
        ada, backend mengukur "terjual" dari stok yang KELUAR ke outlet — konsinyasi yang
        belum laku ikut terhitung dan retur belum mengurangi, sehingga sarannya condong
        BERLEBIH (alasan lengkap di `ForecastServiceImpl`). Owner yang memproduksi
        berdasarkan angka ini berhak tahu bahwa angkanya cenderung ketinggian.
      */}
      <p className="text-xs text-hint">
        Angka penjualan masih dihitung dari stok yang keluar ke outlet, bukan dari invoice —
        titipan yang belum laku ikut terhitung, jadi saran produksinya cenderung berlebih.
      </p>
    </div>
  );
}

type Tone = "warning" | "info";

const TONE: Record<Tone, string> = {
  warning: "bg-warning-soft text-warning-strong",
  info: "bg-info-soft text-info-strong",
};

function SummaryCard({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  unit: string;
  hint: string;
  icon: LucideIcon;
  tone: Tone;
}) {
  return (
    <div className="flex flex-col rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[0.8rem] font-medium text-muted-foreground">{label}</span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", TONE[tone])}>
          <Icon aria-hidden className="size-4" />
        </span>
      </div>
      <p className="mt-2.5 flex items-baseline gap-1.5 leading-tight">
        <span className="tabular text-2xl font-medium tracking-tight">{value}</span>
        <span className="text-xs text-hint">{unit}</span>
      </p>
      <p className="mt-1.5 text-[0.7rem] text-hint">{hint}</p>
    </div>
  );
}
