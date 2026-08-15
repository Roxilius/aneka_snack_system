import { CalendarClock, FileText, Wallet, type LucideIcon } from "lucide-react";
import type { Receivable } from "@anekasnack/types";
import { formatCurrency, formatDate, formatNumber } from "@anekasnack/format";
import { ReceivableStatusBadge } from "./receivables-table";

/**
 * Ringkasan piutang SATU outlet (`GET /receivables?outletId=`) — kepala halaman detail.
 *
 * `receivable` boleh `undefined` dan itu berarti SATU hal saja: permintaannya gagal.
 * Endpoint ini selalu membalas objek, bahkan untuk outlet yang belum pernah bertransaksi
 * (nol ber-`status: "PAID"`), jadi tidak ada keadaan "tidak ditemukan" yang perlu
 * dibedakan di sini.
 *
 * Kartu yang gagal TETAP dirender, dengan "—" di tiap angkanya, dan tidak menjatuhkan
 * halaman — daftar invoice di bawahnya berdiri di atas permintaan yang lain dan tetap
 * berguna sendirian (pola `/owner/outlets/[id]`). Yang dihindari kebalikannya: angka nol
 * di tempat angka yang gagal dibaca, sebab "Rp 0" pada layar piutang berbunyi persis
 * seperti kabar baik.
 */
export function OutletReceivableCard({ receivable }: { receivable?: Receivable }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Piutang outlet</p>
          {/*
            `outletName` kosong → "—". Sejak `DELETE /outlets/{id}` menolak selama outlet
            masih punya invoice `UNPAID`/`PARTIAL` (E3), keadaan ini nyaris tak terjangkau
            — jalur null-nya tetap ditangani karena kontraknya membolehkannya, bukan karena
            ia perlu dijelaskan kepada pengguna.
          */}
          <h1 className="font-display truncate text-xl font-semibold">
            {receivable?.outletName ?? "—"}
          </h1>
        </div>

        {receivable ? <ReceivableStatusBadge status={receivable.status} /> : null}
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <Fact
          icon={Wallet}
          label="Nilai beredar"
          value={receivable ? formatCurrency(receivable.outstandingAmount) : "—"}
          strong
        />
        <Fact
          icon={FileText}
          label="Invoice beredar"
          value={receivable ? formatNumber(receivable.outstandingInvoiceCount) : "—"}
        />
        <Fact
          icon={CalendarClock}
          label="Jatuh tempo terlama"
          /*
            `formatDate` TANPA argumen zona: `oldestDueDate` adalah tanggal tempo
            (`LocalDate` di backend, tanpa jam), bukan kejadian ber-jam-dinding —
            memberinya zona akan menggesernya sehari di wilayah tertentu.
          */
          value={receivable?.oldestDueDate ? formatDate(receivable.oldestDueDate) : "—"}
        />
      </dl>

      {receivable ? null : (
        <p className="mt-3 text-xs text-hint">
          Ringkasan piutang outlet ini gagal dimuat. Daftar invoice di bawah tidak ikut
          terpengaruh.
        </p>
      )}
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  strong = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className={strong ? "tabular text-lg font-medium tracking-tight" : "tabular text-sm"}>
          {value}
        </dd>
      </div>
    </div>
  );
}
