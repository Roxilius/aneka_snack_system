import type { LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/cn";

type Tone = "primary" | "warning" | "info";

const TONE: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary-strong",
  warning: "bg-warning-soft text-warning-strong",
  info: "bg-info-soft text-info-strong",
};

/**
 * Kartu KPI. `value` sudah diformat (@anekasnack/format) — komponen tidak menghitung
 * uang. `hint` menjelaskan angkanya, mis. bahwa piutang & kas adalah posisi saat ini
 * dan tidak mengikuti pemilih periode.
 *
 * Ada di `shared/ui`, bukan di `features/owner/dashboard`, sejak dashboard GUDANG
 * (§14.2) memakainya juga — `features/*` dilarang saling impor, dan menyalinnya berarti
 * dua dashboard yang perlahan berbeda tinggi, jarak, dan ukuran angkanya.
 *
 * Catatan: `features/owner/trips` punya `KpiCard` LOKAL bernama sama tapi berbeda
 * kontrak (label + nilai Rupiah + keadaan `muted`). Ia sengaja tidak digabung ke sini:
 * yang sama hanya namanya.
 */
export function KpiCard({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  tone = "primary",
  children,
}: {
  label: string;
  value: string;
  /** Satuan setelah angka, mis. "perjalanan". Ditulis kecil supaya angkanya tetap dominan. */
  unit?: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[0.8rem] font-medium text-muted-foreground">{label}</span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", TONE[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-2.5 flex items-baseline gap-1.5 leading-tight">
        <span className="tabular text-2xl font-medium tracking-tight">{value}</span>
        {unit ? <span className="text-xs text-hint">{unit}</span> : null}
      </p>
      {hint ? <p className="mt-1.5 text-[0.7rem] text-hint">{hint}</p> : null}
      {children}
    </div>
  );
}
