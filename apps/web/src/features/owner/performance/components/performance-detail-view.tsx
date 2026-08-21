import Link from "next/link";
import { ArrowLeft, Banknote, Clock, HandCoins, Receipt, Store, Truck, Wallet } from "lucide-react";
import {
  formatCurrency,
  formatCurrencyDelta,
  formatDate,
  formatDateTime,
  formatNumber,
} from "@anekasnack/format";
import type {
  PerformanceExpense,
  PerformanceFoc,
  PerformanceInvoice,
  PerformanceTrip,
  SalesPerformanceDetail,
} from "@anekasnack/types";
import { KpiCard } from "@/shared/ui/kpi-card";
import { cn } from "@/shared/lib/cn";
import { TRIP_STATUS_LABEL } from "@/shared/lib/trip-params";
import { FOC_REASON_LABEL } from "@/shared/lib/foc-labels";
import { buildPerformanceHref, type PerformanceQuery } from "../params";
import {
  EMPTY_DURATION_HINT,
  EXPENSE_CATEGORY_LABEL,
  INVOICE_STATUS_LABEL,
  PERFORMANCE_DOCUMENT_LIMIT,
  durationLabel,
} from "../selectors";

/**
 * Rincian satu sales (§14.6 / FR-PERF-03).
 *
 * **Tanpa foto outlet, dan halaman ini mengatakannya.** Backend belum punya satu pun
 * jalur penyimpanan berkas (TECH_DEBT T-13), jadi galeri di sini akan dijamin kosong —
 * dan bagian yang permanen kosong terbaca sebagai gagal muat, bukan sebagai fitur yang
 * belum ada. Keputusan yang sama dengan layar biaya di mobile (T-17).
 */
export function PerformanceDetailView({
  detail,
  query,
}: {
  detail: SalesPerformanceDetail;
  query: PerformanceQuery;
}) {
  const { kpi } = detail;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link
          href={buildPerformanceHref(query)}
          className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-primary-strong"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Kembali ke peringkat
        </Link>
        <p className="text-xs text-hint">
          Periode {formatDate(detail.periodFrom)} – {formatDate(detail.periodTo)}
        </p>
      </div>

      <section aria-label="KPI sales" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Penjualan" value={formatCurrency(kpi.totalSales)} icon={Banknote} />
        <KpiCard
          label="Invoice"
          value={formatNumber(kpi.invoiceCount)}
          unit="dokumen"
          icon={Receipt}
          tone="info"
        />
        <KpiCard
          label="Outlet Dikunjungi"
          value={formatNumber(kpi.outletVisited)}
          unit="outlet"
          icon={Store}
          tone="info"
          hint="Outlet unik dengan kunjungan yang selesai"
        />
        <KpiCard label="Trip" value={formatNumber(kpi.tripCount)} unit="perjalanan" icon={Truck} />
        <KpiCard label="Nilai FOC" value={formatCurrency(kpi.focValue)} icon={Receipt} tone="info" />
        <KpiCard
          label="Biaya Perjalanan"
          value={formatCurrency(kpi.expenseTotal)}
          icon={Wallet}
          tone="warning"
          hint={kpi.expenseTotal === 0 ? "Rp 0 karena pencatatan biaya belum ada" : undefined}
        />
        <KpiCard
          label="Margin Trip"
          value={formatCurrencyDelta(kpi.marginTrip)}
          icon={Banknote}
          hint="Penjualan dikurangi biaya · boleh negatif"
        />
        <KpiCard
          label="Rata-rata Kunjungan"
          value={durationLabel(kpi.avgActivityDurationMinutes)}
          icon={Clock}
          tone="info"
          hint={kpi.avgActivityDurationMinutes === null ? EMPTY_DURATION_HINT : undefined}
        />
        <KpiCard
          label="Piutang Beredar"
          value={formatCurrency(kpi.outstandingReceivable)}
          icon={HandCoins}
          tone="warning"
          hint="Saldo sampai hari ini — tidak mengikuti periode di atas"
        />
      </section>

      <TripsCard trips={detail.trips} />

      <InvoicesCard rows={detail.invoices} />
      <FocCard rows={detail.focTransactions} />
      <ExpensesCard rows={detail.expenses} />

      <p className="text-[0.7rem] text-hint">
        Foto kunjungan dan foto bukti biaya belum tersedia: penyimpanan berkas belum ada di
        backend, sehingga tidak ada foto yang pernah tersimpan untuk ditampilkan di sini.
      </p>
    </div>
  );
}

function TripsCard({ trips }: { trips: PerformanceTrip[] }) {
  return (
    <Panel
      title="Trip pada periode ini"
      note="Trip yang beririsan dengan periode — tidak dipotong."
      empty={trips.length === 0 ? "Tidak ada trip yang beririsan dengan periode ini." : null}
    >
      <table className="w-full min-w-[42rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-[0.7rem] text-muted-foreground">
            <th scope="col" className="px-3 py-2">Rute</th>
            <th scope="col" className="px-3 py-2">Status</th>
            <th scope="col" className="px-3 py-2">Rencana berangkat</th>
            <th scope="col" className="px-3 py-2 text-right">Penjualan</th>
            <th scope="col" className="px-3 py-2 text-right">Invoice</th>
            <th scope="col" className="px-3 py-2 text-right">Biaya</th>
            <th scope="col" className="px-3 py-2 text-right">Margin</th>
          </tr>
        </thead>
        <tbody>
          {trips.map((trip) => (
            <tr key={trip.tripId} className="border-b border-border last:border-0">
              <td className="px-3 py-2.5 font-medium">{trip.routeName}</td>
              <td className="px-3 py-2.5 text-muted-foreground">
                {TRIP_STATUS_LABEL[trip.status]}
              </td>
              <td className="px-3 py-2.5 text-muted-foreground">
                {formatDate(trip.plannedStartDate)}
              </td>
              <td className="px-3 py-2.5 text-right tabular">{formatCurrency(trip.totalSales)}</td>
              <td className="px-3 py-2.5 text-right tabular">{formatNumber(trip.invoiceCount)}</td>
              <td className="px-3 py-2.5 text-right tabular">{formatCurrency(trip.expenseTotal)}</td>
              <td
                className={cn(
                  "px-3 py-2.5 text-right tabular",
                  trip.marginTrip < 0 && "text-destructive",
                )}
              >
                {formatCurrencyDelta(trip.marginTrip)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function InvoicesCard({ rows }: { rows: PerformanceInvoice[] }) {
  return (
    <Panel
      title="Invoice"
      note={truncationNote(rows.length)}
      empty={rows.length === 0 ? "Tidak ada invoice pada periode ini." : null}
    >
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-[0.7rem] text-muted-foreground">
            <th scope="col" className="px-3 py-2">No. dokumen</th>
            <th scope="col" className="px-3 py-2">Outlet</th>
            <th scope="col" className="px-3 py-2">Terbit</th>
            <th scope="col" className="px-3 py-2">Status</th>
            <th scope="col" className="px-3 py-2 text-right">Nilai</th>
            <th scope="col" className="px-3 py-2 text-right">Dibayar</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-border last:border-0">
              <td className="px-3 py-2.5 font-medium tabular">{row.docNo}</td>
              {/* `outletName` sudah dilabeli server ("Walk-in" / "—") — jangan menebak lagi di sini. */}
              <td className="px-3 py-2.5">{row.outletName}</td>
              <td className="px-3 py-2.5 text-muted-foreground">
                {formatDateTime(row.issuedAt, row.createdTz)}
              </td>
              <td className="px-3 py-2.5 text-muted-foreground">
                {INVOICE_STATUS_LABEL[row.status]}
              </td>
              <td className="px-3 py-2.5 text-right tabular">{formatCurrency(row.totalAmount)}</td>
              <td className="px-3 py-2.5 text-right tabular">{formatCurrency(row.paidAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function FocCard({ rows }: { rows: PerformanceFoc[] }) {
  return (
    <Panel
      title="FOC diberikan"
      note={truncationNote(rows.length)}
      empty={rows.length === 0 ? "Tidak ada pemberian FOC pada periode ini." : null}
    >
      <table className="w-full min-w-[36rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-[0.7rem] text-muted-foreground">
            <th scope="col" className="px-3 py-2">No. dokumen</th>
            <th scope="col" className="px-3 py-2">Outlet</th>
            <th scope="col" className="px-3 py-2">Alasan</th>
            <th scope="col" className="px-3 py-2">Diberikan</th>
            <th scope="col" className="px-3 py-2 text-right">Nilai</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-border last:border-0">
              <td className="px-3 py-2.5 font-medium tabular">{row.docNo}</td>
              <td className="px-3 py-2.5">{row.outletName}</td>
              <td className="px-3 py-2.5 text-muted-foreground">{FOC_REASON_LABEL[row.reason]}</td>
              <td className="px-3 py-2.5 text-muted-foreground">
                {formatDateTime(row.givenAt, row.createdTz)}
              </td>
              <td className="px-3 py-2.5 text-right tabular">{formatCurrency(row.totalValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function ExpensesCard({ rows }: { rows: PerformanceExpense[] }) {
  return (
    <Panel
      title="Biaya perjalanan"
      note={truncationNote(rows.length)}
      empty={
        rows.length === 0
          ? "Belum ada biaya perjalanan tercatat — pencatatannya belum tersedia di aplikasi."
          : null
      }
    >
      <table className="w-full min-w-[32rem] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-[0.7rem] text-muted-foreground">
            <th scope="col" className="px-3 py-2">No. dokumen</th>
            <th scope="col" className="px-3 py-2">Kategori</th>
            <th scope="col" className="px-3 py-2">Dikeluarkan</th>
            <th scope="col" className="px-3 py-2 text-right">Nilai</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-border last:border-0">
              <td className="px-3 py-2.5 font-medium tabular">{row.docNo}</td>
              <td className="px-3 py-2.5 text-muted-foreground">
                {EXPENSE_CATEGORY_LABEL[row.category]}
              </td>
              <td className="px-3 py-2.5 text-muted-foreground">
                {formatDateTime(row.spentAt, row.createdTz)}
              </td>
              <td className="px-3 py-2.5 text-right tabular">{formatCurrency(row.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

/**
 * Daftar dokumen dipotong 20 terbaru oleh backend (§14.6). Kalimat ini muncul HANYA saat
 * daftarnya benar-benar penuh — daftar yang diam-diam terpotong terbaca sebagai daftar
 * yang lengkap, sedangkan menuliskannya pada daftar berisi tiga baris justru
 * membingungkan.
 */
function truncationNote(count: number): string | undefined {
  return count >= PERFORMANCE_DOCUMENT_LIMIT
    ? `Menampilkan ${PERFORMANCE_DOCUMENT_LIMIT} terbaru pada periode ini.`
    : undefined;
}

function Panel({
  title,
  note,
  empty,
  children,
}: {
  title: string;
  note?: string | null;
  empty: string | null;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {note ? <p className="text-[0.7rem] text-hint">{note}</p> : null}
      </div>
      {empty ? (
        <p className="px-4 py-6 text-center text-xs text-hint">{empty}</p>
      ) : (
        <div className="overflow-x-auto">{children}</div>
      )}
    </section>
  );
}
