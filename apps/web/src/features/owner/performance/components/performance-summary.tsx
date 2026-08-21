import { Banknote, HandCoins, Receipt, Store, Wallet } from "lucide-react";
import { formatCurrency, formatCurrencyDelta, formatDate, formatNumber } from "@anekasnack/format";
import type { SalesPerformanceSummary } from "@anekasnack/types";
import { KpiCard } from "@/shared/ui/kpi-card";
import { needsExpenseNotice, needsSalesNotice } from "../selectors";

/**
 * Rekap seluruh sales pada periode terpilih.
 *
 * Setiap angka datang APA ADANYA dari `summary` server (§14.5) — layar ini tidak
 * menjumlahkan `content`. Rekap yang dihitung dari baris yang tampil akan selalu cocok
 * dengan yang terlihat, dan karena itu tidak pernah terbaca salah.
 *
 * `outletVisited` di sini adalah outlet unik SE-PERUSAHAAN, bukan penjumlahan kolom per
 * baris: outlet yang dilayani dua sales tetap satu outlet. `hint`-nya mengatakan itu,
 * sebab pembaca yang menjumlahkan kolomnya sendiri akan mendapat angka yang lebih besar
 * dan mengira kartunya salah.
 */
export function PerformanceSummary({ summary }: { summary: SalesPerformanceSummary }) {
  const showExpenseNotice = needsExpenseNotice(summary);
  const showSalesNotice = needsSalesNotice(summary);

  return (
    <section aria-label="Ringkasan periode" className="flex flex-col gap-3">
      <p className="text-xs text-hint">
        Periode {formatDate(summary.periodFrom)} – {formatDate(summary.periodTo)} ·{" "}
        {formatNumber(summary.salesCount)} sales aktif
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Penjualan"
          value={formatCurrency(summary.totalSales)}
          icon={Banknote}
          hint={
            showSalesNotice
              ? "Rp 0 karena pencatatan penjualan belum ada — bukan karena tidak ada yang terjual"
              : `${formatNumber(summary.invoiceCount)} invoice`
          }
        />
        <KpiCard
          label="Outlet Dilayani"
          value={formatNumber(summary.outletVisited)}
          unit="outlet"
          icon={Store}
          tone="info"
          hint="Outlet unik se-perusahaan — outlet yang dilayani dua sales dihitung sekali"
        />
        <KpiCard
          label="Biaya Perjalanan"
          value={formatCurrency(summary.expenseTotal)}
          icon={Wallet}
          tone="warning"
          hint={
            showExpenseNotice
              ? "Rp 0 karena pencatatan biaya perjalanan belum ada"
              : `Margin ${formatCurrencyDelta(summary.marginTrip)}`
          }
        />
        <KpiCard
          label="Piutang Beredar"
          value={formatCurrency(summary.outstandingReceivable)}
          icon={HandCoins}
          tone="warning"
          hint="Saldo sampai hari ini — tidak mengikuti pemilih periode"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <KpiCard
          label="Nilai FOC"
          value={formatCurrency(summary.focValue)}
          icon={Receipt}
          tone="info"
          hint="Barang yang diberikan cuma-cuma — bukan pendapatan"
        />
        <KpiCard
          label="Margin Trip"
          value={formatCurrencyDelta(summary.marginTrip)}
          icon={Banknote}
          hint="Penjualan dikurangi biaya perjalanan · boleh negatif"
        />
      </div>
    </section>
  );
}
