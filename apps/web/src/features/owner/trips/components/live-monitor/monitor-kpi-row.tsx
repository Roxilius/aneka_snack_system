import type { TripMonitorSummary } from "@anekasnack/types";
import { formatCurrency } from "@anekasnack/format";

/**
 * Deret uang trip berjalan: nilai serah-terima · ditagihkan · diterima · sisa tagihan ·
 * biaya.
 *
 * Kelimanya datang dari `summary` backend, dihitung atas SELURUH trip. Layar dilarang
 * menjumlahkan `documents` sendiri: muatan itu adalah daftar dokumen untuk DIBACA, dan
 * angka yang dijumlahkan darinya akan diam-diam berhenti benar begitu daftarnya dipotong
 * — tanpa satu pun bagian layar terlihat rusak.
 *
 * "Sisa tagihan" sengaja TIDAK disebut selisih dari dua kolom di sebelahnya meski
 * angkanya kerap cocok: ia saldo yang dihitung server atas tagihan trip ini, dan
 * menuliskannya sebagai pengurangan mengundang pembaca mengoreksinya sendiri saat ada
 * tagihan yang di-VOID.
 */
export function MonitorKpiRow({ summary }: { summary: TripMonitorSummary }) {
  return (
    <section aria-label="Ringkasan uang trip" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <MoneyCard
        label="Nilai barang diserahkan"
        value={summary.quotationValue}
        note="Subtotal seluruh slip serah-terima, termasuk yang belum ditagih."
      />
      <MoneyCard
        label="Ditagihkan"
        value={summary.invoicedAmount}
        note="Total tagihan yang sudah terbit pada trip ini."
      />
      <MoneyCard
        label="Uang diterima"
        value={summary.collectedAmount}
        note="Kas dan transfer yang sudah berkuitansi."
      />
      <MoneyCard
        label="Sisa tagihan"
        value={summary.outstandingAmount}
        note="Tagihan trip ini yang belum lunas."
      />
      <MoneyCard
        label="Biaya trip"
        value={summary.expenseTotal}
        note="Pengeluaran lapangan yang dicatat sales."
      />
    </section>
  );
}

function MoneyCard({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="tabular mt-2 text-lg font-semibold">{formatCurrency(value)}</p>
      <p className="mt-1 text-[0.7rem] leading-snug text-hint">{note}</p>
    </div>
  );
}
