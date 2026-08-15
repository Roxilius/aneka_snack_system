import Link from "next/link";
import { Camera, Gift, Hash, Store, Tags, User } from "lucide-react";
import type { FocListPage, FocTransaction, PageMetadata } from "@anekasnack/types";
import { formatCurrency, formatDate, formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/shared/ui/kpi-card";
import { FOC_NOT_REVENUE_NOTE, FOC_REASON_LABEL } from "@/shared/lib/foc-labels";
import { buildReportsHref, type FocQuery } from "../params";
import { reasonBreakdown } from "../selectors";
import { FocFilters } from "./foc-filters";

/**
 * Laporan barang gratis (FOC) — UC-O-22.
 *
 * Menjawab "berapa banyak barang keluar cuma-cuma pada periode ini, dan untuk apa".
 * Bukan Server Component berpenanda `"use client"`: hanya bar filternya yang butuh
 * router, dan menjadikan seluruh daftar komponen klien berarti mengirim setiap baris
 * transaksi dua kali (HTML + payload) tanpa satu pun interaksi yang membutuhkannya.
 */
export function FocReportView({
  page,
  query,
}: {
  page: FocListPage;
  query: FocQuery;
}) {
  const rows = page.content.content;
  /**
   * SELURUH angka besar di layar ini berasal dari `page.summary`, yang dihitung backend
   * atas seluruh hasil filter. Menjumlahkan `rows` akan melaporkan 20 baris pertama
   * sebagai total periode — angka yang salah tanpa satu pun tanda bahwa ia salah, sebab
   * bentuknya sama persis dengan angka yang benar.
   */
  const summary = page.summary;
  const breakdown = reasonBreakdown(summary);
  const top = breakdown[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="Nilai barang gratis"
          value={formatCurrency(summary.totalValue)}
          icon={Gift}
          tone="warning"
          // Keterangan ini bukan hiasan: angkanya berbentuk persis sama dengan angka
          // penjualan di dashboard, dan tanpa kalimat ini ia terbaca sebagai pemasukan.
          hint={FOC_NOT_REVENUE_NOTE}
        />
        <KpiCard
          label="Jumlah pemberian"
          value={formatNumber(summary.totalTransactions)}
          unit="transaksi"
          icon={Hash}
          tone="info"
          hint={rangeHint(query)}
        />
        <KpiCard
          label="Alasan terbesar"
          value={top ? formatCurrency(top.value) : "—"}
          unit={top ? top.label : undefined}
          icon={Tags}
          hint={top ? undefined : "Tidak ada pemberian pada periode ini."}
        >
          {/* Angkanya RUPIAH per alasan, bukan cacah transaksi (§10.A.2) — cacahnya
              hanya ada sebagai TOTAL di KPI sebelah. Alasan yang TIDAK muncul di
              `byReason` sengaja tidak dirender sebagai Rp 0: backend hanya mengirim
              alasan yang benar-benar terpakai, dan baris "Kompensasi keluhan · Rp 0"
              memberi kesan pernah ada keluhan yang dikompensasi padahal tak ada satu
              pun. */}
          {breakdown.length > 1 ? (
            <ul className="mt-2 flex flex-col gap-0.5 border-t border-muted pt-2">
              {breakdown.slice(1).map((row) => (
                <li
                  key={row.reason}
                  className="flex items-baseline justify-between gap-2 text-[0.7rem] text-muted-foreground"
                >
                  <span className="truncate">{row.label}</span>
                  <span className="tabular shrink-0">{formatCurrency(row.value)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </KpiCard>
      </div>

      <FocFilters query={query} />

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Gift aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Tidak ada pemberian barang gratis</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Sampel, promo, bonus pembelian, dan kompensasi keluhan yang dicatat sales di
              lapangan muncul di sini — coba lebarkan periodenya.
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
          {rows.map((foc) => (
            <FocReportRow key={foc.id} foc={foc} />
          ))}
        </ul>
      )}

      <Pagination query={query} metadata={page.content.metadata} />
    </div>
  );
}

/** Keterangan periode di kartu cacah — supaya angkanya tidak terbaca sebagai sepanjang masa. */
function rangeHint(query: FocQuery): string {
  if (query.dateFrom && query.dateTo) {
    return `${formatDate(query.dateFrom)} – ${formatDate(query.dateTo)}`;
  }
  if (query.dateFrom) return `Sejak ${formatDate(query.dateFrom)}`;
  if (query.dateTo) return `Sampai ${formatDate(query.dateTo)}`;
  return "Seluruh periode";
}

function FocReportRow({ foc }: { foc: FocTransaction }) {
  const photoCount = foc.photos?.length ?? 0;
  /**
   * Tautan ke kunjungan asalnya hanya ditawarkan bila `activityId` ada. Baris warisan
   * memang bisa lahir di luar kunjungan mana pun (`activityId` null), dan tautan ke
   * halaman yang pasti 404 lebih buruk daripada tidak ada tautan.
   */
  const activityHref = foc.activityId
    ? `/owner/trips/${foc.tripId}/activities/${foc.activityId}`
    : null;

  return (
    <li className="border-b border-muted px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="tabular text-[0.85rem] font-medium">
          {activityHref ? (
            <Link href={activityHref} className="text-primary-strong hover:underline">
              {foc.docNo}
            </Link>
          ) : (
            foc.docNo
          )}
        </p>
        <p className="tabular text-sm font-medium">{formatCurrency(foc.totalValue)}</p>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge variant="outline" className="shrink-0 text-[0.65rem] font-normal">
          {FOC_REASON_LABEL[foc.reason]}
        </Badge>
        <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
          <Store aria-hidden className="size-3 shrink-0" />
          {/* Walk-in memang TIDAK punya outlet (`outlet_id` null dipaksa DDL), jadi
              "Walk-in" adalah keterangan yang benar — bukan nama yang hilang. */}
          {foc.isWalkIn ? "Walk-in" : (foc.outletName ?? "Outlet tidak dikenal")}
        </span>
        <span className="tabular text-xs text-muted-foreground">
          {formatDateTime(foc.givenAt, foc.createdTz)}
        </span>
        {foc.recipientName?.trim() ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <User aria-hidden className="size-3 shrink-0" />
            {foc.recipientName}
          </span>
        ) : null}
        {photoCount > 0 ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            {/* Foto DICACAH, tidak dirender: penyimpanan berkas belum ada di backend
                (T-13), sehingga `photoUrl` menunjuk host yang tak pernah ada dan
                <img> menghasilkan gambar rusak di setiap baris. */}
            <Camera aria-hidden className="size-3 shrink-0" />
            {formatNumber(photoCount)} foto
          </span>
        ) : null}
      </div>

      <p className="tabular mt-1 truncate text-xs text-hint">
        {foc.items
          .map((item) => `${formatNumber(item.qty)} × ${item.productName ?? "Produk dihapus"}`)
          .join(" · ")}
        {foc.givenByUserName ? ` — ${foc.givenByUserName}` : ""}
      </p>

      {foc.notes?.trim() ? (
        <p className="mt-1.5 rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
          {foc.notes}
        </p>
      ) : null}
    </li>
  );
}

/**
 * Paginasi. `metadata.totalPages` dari backend — bukan dihitung dari panjang `content`,
 * yang hanya tahu satu halaman.
 */
function Pagination({ query, metadata }: { query: FocQuery; metadata: PageMetadata }) {
  if (metadata.totalPages <= 1) return null;
  const current = query.page;

  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="outline" size="sm" asChild={current > 0} disabled={current === 0}>
        {current > 0 ? (
          <Link href={buildReportsHref(query, { page: current - 1 })} scroll={false}>
            Sebelumnya
          </Link>
        ) : (
          <span>Sebelumnya</span>
        )}
      </Button>
      <span className="tabular text-xs text-muted-foreground">
        Halaman {current + 1} dari {metadata.totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        asChild={current + 1 < metadata.totalPages}
        disabled={current + 1 >= metadata.totalPages}
      >
        {current + 1 < metadata.totalPages ? (
          <Link href={buildReportsHref(query, { page: current + 1 })} scroll={false}>
            Berikutnya
          </Link>
        ) : (
          <span>Berikutnya</span>
        )}
      </Button>
    </div>
  );
}
