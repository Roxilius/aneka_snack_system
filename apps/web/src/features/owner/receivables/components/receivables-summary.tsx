import { Building2, Wallet } from "lucide-react";
import { formatCurrency, formatCurrencyCompact, formatNumber } from "@anekasnack/format";
import { KpiCard } from "@/shared/ui/kpi-card";
import { cn } from "@/shared/lib/cn";
import type { ReceivablesSummaryView } from "../types";

/**
 * Rekap sebaran umur piutang se-perusahaan.
 *
 * **Angkanya datang utuh dari `summary` backend.** Tidak ada satu pun penjumlahan di
 * sini, dan itu bukan kerapian melainkan syarat kebenaran: `content` yang tampil hanya 20
 * baris, jadi kartu yang menjumlahkan halaman berjalan akan menampilkan total yang lebih
 * kecil daripada yang sebenarnya — tanpa ada yang terlihat rusak.
 *
 * Nada bucket sengaja MENANJAK (netral → peringatan → bahaya): umur piutang adalah satu
 * sumbu, dan mewarnai keempatnya sama membuat kolom "> 90 hari" — satu-satunya yang benar
 * menuntut tindakan — hilang di antara tiga kolom lain yang terlihat sama pentingnya.
 */
export function ReceivablesSummary({ summary }: { summary: ReceivablesSummaryView }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {/* `KpiCard` dari `shared/ui` — bukan kartu buatan sendiri yang mirip: dashboard
            owner & gudang sudah memakainya, dan salinan lokal berarti tiga kartu yang
            perlahan berbeda tinggi, jarak, dan ukuran angkanya. */}
        <KpiCard
          label="Total piutang beredar"
          value={formatCurrency(summary.totalOutstanding)}
          hint="Sisa tagihan seluruh invoice yang belum lunas."
          icon={Wallet}
        />
        <KpiCard
          label="Outlet berpiutang"
          value={formatNumber(summary.outletCount)}
          unit="outlet"
          hint="Outlet yang sudah lunas tidak ikut dihitung."
          icon={Building2}
          tone="info"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summary.buckets.map((bucket, index) => (
          <div
            key={bucket.bucket}
            className="flex flex-col rounded-lg border border-border bg-card p-3"
          >
            <span className={cn("text-xs font-medium", BUCKET_TONE[index] ?? "text-hint")}>
              {bucket.label}
            </span>
            {/* Kompak: empat angka Rupiah penuh berdampingan di 390px terpotong di
                tengah digit, dan angka uang yang terpotong lebih buruk daripada angka
                yang dibulatkan. Nilai penuhnya tetap terbaca lewat `title`. */}
            <span
              className="tabular mt-1.5 text-lg font-medium tracking-tight"
              title={formatCurrency(bucket.amount)}
            >
              {formatCurrencyCompact(bucket.amount)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Nada per posisi bucket, bukan per nilai enum: urutannya sudah dijamin
 * `RECEIVABLE_AGING_BUCKETS`, dan memetakannya per nama enum berarti bucket kelima kelak
 * ditambahkan tanpa nada sama sekali.
 */
const BUCKET_TONE = [
  "text-muted-foreground",
  "text-muted-foreground",
  "text-warning-strong",
  "text-danger-strong",
];
