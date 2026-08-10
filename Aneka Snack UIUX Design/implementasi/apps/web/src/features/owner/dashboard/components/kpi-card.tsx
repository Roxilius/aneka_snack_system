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
 */
export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "primary",
  children,
}: {
  label: string;
  value: string;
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
      <p className="tabular mt-2.5 text-2xl leading-tight font-medium tracking-tight">{value}</p>
      {hint ? <p className="mt-1.5 text-[0.7rem] text-hint">{hint}</p> : null}
      {children}
    </div>
  );
}
