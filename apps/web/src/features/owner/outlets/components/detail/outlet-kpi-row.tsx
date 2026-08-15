import type { Receivable, Route, SalesSummary, Activity } from "@anekasnack/types";
import { formatCurrencyCompact, formatDate, formatNumber } from "@anekasnack/format";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/shared/lib/cn";

/**
 * Empat KPI teratas halaman detail outlet.
 *
 * Dua keadaan yang SENGAJA dibedakan, dan bedanya penting:
 *
 * 1. **Gagal dimuat** (`undefined`) → kartu tetap dirender dengan "—". Tata letak tidak
 *    boleh bergeser antar outlet, karena owner membandingkan beberapa outlet berturut-turut
 *    (konvensi `product-kpi-row.tsx`).
 * 2. **Tak berhak melihat** (`show*` = false) → kartunya TIDAK dirender sama sekali.
 *    Kartu yang permanen berisi "—" terbaca sebagai rusak, sekaligus mengiklankan angka
 *    yang memang bukan hak pengguna itu. Gudang tak perlu tahu outlet ini punya piutang.
 *
 * Grid 2×2 di ponsel: empat kolom di 390px memotong "Rp 1,2 jt" di tengah angka.
 */
export function OutletKpiRow({
  outletId,
  showMoney,
  showActivity,
  showRoutes,
  salesSummary,
  receivable,
  lastActivity,
  routes,
}: {
  outletId: string;
  /** `invoice:read` — penjualan & piutang. */
  showMoney: boolean;
  /** `activity:read` — kunjungan terakhir. */
  showActivity: boolean;
  /** `route:read` — rute yang memuat outlet ini. */
  showRoutes: boolean;
  salesSummary?: SalesSummary;
  receivable?: Receivable;
  /** Kunjungan TERAKHIR (daftar sudah diurut terbaru dulu). */
  lastActivity?: Activity;
  routes?: Route[];
}) {
  // Pengguna tanpa satu pun izin di atas tidak melihat baris KPI sama sekali.
  if (!showMoney && !showActivity && !showRoutes) return null;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {showMoney ? (
        <>
      <Kpi
        label={salesSummary ? `Penjualan ${salesSummary.days} hari` : "Penjualan 30 hari"}
        value={salesSummary ? formatCurrencyCompact(salesSummary.totalAmount) : "—"}
        note={
          salesSummary
            ? `${formatNumber(salesSummary.invoiceCount)} invoice`
            : "belum bisa dihitung"
        }
      />

      <Kpi
        label="Piutang berjalan"
        value={receivable ? formatCurrencyCompact(receivable.outstandingAmount) : "—"}
        note={receivableNote(receivable)}
        // Hanya OVERDUE yang diwarnai: menyorot setiap tagihan berjalan membuat warna
        // merah berhenti berarti apa-apa.
        tone={receivable?.status === "OVERDUE" ? "danger" : "default"}
      />
        </>
      ) : null}

      {showActivity ? (
      <Kpi
        label="Kunjungan terakhir"
        value={lastActivity ? formatDate(lastActivity.checkInAt) : "—"}
        note={
          lastActivity
            ? lastActivity.salesUserName
              ? `oleh ${lastActivity.salesUserName}`
              : "sales tak dikenali"
            : "belum pernah dikunjungi"
        }
      />
      ) : null}

      {showRoutes ? <RouteKpi routes={routes} outletId={outletId} /> : null}
    </div>
  );
}

/**
 * Piutang butuh dua angka untuk bisa dibaca: berapa tagihan berjalan, dan seberapa
 * terlambat yang tertua. "Rp 401.000" saja tidak memberi tahu apakah itu urusan
 * minggu depan atau tunggakan dua bulan.
 */
function receivableNote(receivable?: Receivable): string {
  if (!receivable) return "belum bisa dihitung";
  if (receivable.outstandingInvoiceCount === 0) return "tidak ada tagihan berjalan";
  const jumlah = `${formatNumber(receivable.outstandingInvoiceCount)} tagihan`;
  if (receivable.status === "OVERDUE" && receivable.oldestDueDate) {
    return `${jumlah} · lewat tempo ${formatDate(receivable.oldestDueDate)}`;
  }
  return receivable.oldestDueDate
    ? `${jumlah} · jatuh tempo ${formatDate(receivable.oldestDueDate)}`
    : jumlah;
}

/**
 * Outlet boleh berada di lebih dari satu rute. Yang ditampilkan rute PERTAMA beserta
 * posisi kunjungannya; sisanya disebut jumlahnya — bukan dipotong diam-diam.
 *
 * "urutan ke-3 dari 9" jauh lebih berguna daripada nama rute saja: itulah yang
 * memberi tahu owner kapan kira-kira outlet ini disinggahi dalam satu perjalanan.
 */
function RouteKpi({ routes, outletId }: { routes?: Route[]; outletId: string }) {
  if (!routes) return <Kpi label="Masuk rute" value="—" note="belum bisa dibaca" />;
  if (routes.length === 0) {
    return <Kpi label="Masuk rute" value="—" note="belum masuk rute mana pun" />;
  }

  const route = routes[0];
  const posisi = route.outlets.find((o) => o.outletId === outletId)?.sequenceOrder;
  const urutanNote =
    posisi === undefined
      ? `${formatNumber(route.outlets.length)} outlet dalam rute`
      : `urutan ke-${formatNumber(posisi)} dari ${formatNumber(route.outlets.length)}`;

  return (
    <Kpi
      label="Masuk rute"
      value={route.name}
      note={routes.length > 1 ? `${urutanNote} · +${routes.length - 1} rute lain` : urutanNote}
      compactValue
    />
  );
}

function Kpi({
  label,
  value,
  note,
  tone = "default",
  compactValue = false,
}: {
  label: string;
  value: string;
  note: string;
  tone?: "default" | "danger";
  /** Nilai berupa TEKS (nama rute), bukan angka — jangan pakai `tabular`, boleh terpotong. */
  compactValue?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-3 sm:p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className={cn(
            "mt-1 text-lg font-semibold sm:text-xl",
            compactValue ? "truncate text-base sm:text-lg" : "tabular",
            tone === "danger" && "text-danger-strong",
          )}
        >
          {value}
        </p>
        <p
          className={cn(
            "mt-0.5 truncate text-xs",
            tone === "danger" ? "text-danger-strong/80" : "text-muted-foreground",
          )}
        >
          {note}
        </p>
      </CardContent>
    </Card>
  );
}
