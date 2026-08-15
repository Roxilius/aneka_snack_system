import { Info } from "lucide-react";
import type { TripSummary } from "@anekasnack/types";
import { formatCurrency } from "@anekasnack/format";
import { salesNotRecordedYet } from "../../selectors";

/**
 * Deret KPI trip: penjualan · kas · piutang · biaya.
 *
 * **Empat angka pertama akan Rp 0 sampai sisi tulis modul penjualan mendarat**
 * (TECH_DEBT T-2), dan kartu ini WAJIB menjelaskan sebabnya. Rp 0 telanjang terbaca
 * sebagai kerusakan, dan owner yang menyimpulkan "trip ini tidak menjual apa pun" akan
 * salah mengambil keputusan atas dasar itu.
 *
 * Keterangannya menghilang SENDIRI begitu salah satu angka terisi — `salesNotRecordedYet`
 * memeriksa keempatnya, bukan hanya `totalSales`, sebab trip yang seluruh transaksinya
 * piutang punya penjualan besar dengan kas nol.
 */
export function TripKpiRow({ summary }: { summary: TripSummary }) {
  const belumTercatat = salesNotRecordedYet(summary);

  return (
    <section aria-label="Ringkasan trip" className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Penjualan" value={summary.totalSales} muted={belumTercatat} />
        <KpiCard label="Kas terkumpul" value={summary.totalCashCollected} muted={belumTercatat} />
        <KpiCard
          label="Piutang berjalan"
          value={summary.totalOutstandingReceivable}
          muted={belumTercatat}
        />
        {/* Biaya SUDAH hidup sejak sekarang — sengaja tidak ikut diredam. */}
        <KpiCard label="Biaya trip" value={summary.totalExpense} />
      </div>

      {belumTercatat ? (
        <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            Angka penjualan, kas, dan piutang masih Rp 0 karena{" "}
            <strong className="font-medium text-foreground">
              pencatatan penjualan belum tersedia
            </strong>{" "}
            di sistem ini — bukan karena trip ini tidak menjual apa pun. Biaya trip di
            sebelahnya sudah dihitung sungguhan.
          </span>
        </p>
      ) : null}
    </section>
  );
}

function KpiCard({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: number;
  muted?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={`tabular mt-2 text-lg font-semibold ${muted ? "text-muted-foreground" : ""}`}
      >
        {formatCurrency(value)}
      </p>
    </div>
  );
}
