import { ArrowDownToLine, ArrowUpFromLine, Boxes, Scale, Warehouse } from "lucide-react";
import type { WarehouseDashboard } from "@anekasnack/types";
import { formatCurrency, formatNumber } from "@anekasnack/format";
import { KpiCard } from "@/shared/ui/kpi-card";
import { LowStockCard, RecentMovementsCard } from "./warehouse-dashboard-panels";

/**
 * Dashboard gudang (§14.2).
 *
 * Berbeda dari dashboard owner, layar ini **tidak punya pemilih periode**: gudang selalu
 * bercerita tentang keadaan SEKARANG, dan endpoint-nya memang tidak menerima query.
 * Karena itu tidak ada state URL, tidak ada komponen `"use client"`, dan tidak ada satu
 * pun Server Action di fitur ini — ia baca-saja, seperti `/owner/forecast`.
 *
 * Urutannya: dua angka posisi → seberapa sibuk hari ini → dua daftar yang bisa ditindak.
 */
export function WarehouseDashboardView({ data }: { data: WarehouseDashboard }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Produk Aktif"
          value={formatNumber(data.totalProducts)}
          unit="produk"
          hint="Yang berstatus aktif di master data"
          icon={Boxes}
        />
        <KpiCard
          label="Nilai Stok Gudang"
          value={formatCurrency(data.totalStockValue)}
          // Ketiga batasannya disebut karena angka ini paling mudah salah dibaca sebagai
          // "nilai seluruh persediaan perusahaan".
          hint="Barang layak di rak × harga dasar — tidak termasuk isi van & cargo"
          icon={Warehouse}
          tone="info"
        />
        <TodayMovementsCard counts={data.todayMovements} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.55fr]">
        <LowStockCard items={data.lowStockItems} />
        <RecentMovementsCard movements={data.recentMovements} />
      </div>
    </div>
  );
}

/**
 * Mutasi hari ini — **banyaknya KEJADIAN, bukan jumlah barang**. Pertanyaannya seberapa
 * sibuk gudang, dan satu kiriman 500 bungkus bukan 500 kali kerja; itu sebabnya
 * satuannya "kali" dan bukan "pcs".
 *
 * Dua hal yang disebut di layar karena kalau tidak, angkanya salah dibaca:
 * - **Batas harinya WIB**, bukan zona perangkat. Mutasi pukul 06.00 WIB sudah masuk
 *   hitungan hari ini meski di UTC ia masih kemarin.
 * - **Pindah antar lokasi tidak ikut.** `TRANSFER` bukan barang masuk maupun keluar,
 *   jadi muat van yang ramai tidak akan menaikkan satu pun dari ketiga angka ini —
 *   tanpa keterangan itu, gudang yang sibuk memuat van akan membaca "0 · 0 · 0" dan
 *   menyangka kartunya rusak.
 */
function TodayMovementsCard({ counts }: { counts: WarehouseDashboard["todayMovements"] }) {
  return (
    <div className="flex flex-col rounded-lg border border-border bg-card p-4 sm:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[0.8rem] font-medium text-muted-foreground">Mutasi Hari Ini</span>
        <span className="text-[0.7rem] text-hint">WIB</span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-3">
        <CountCell label="Masuk" value={counts.in} icon={ArrowDownToLine} tone="text-success-strong" />
        <CountCell label="Keluar" value={counts.out} icon={ArrowUpFromLine} tone="text-danger-strong" />
        <CountCell label="Penyesuaian" value={counts.adjustment} icon={Scale} tone="text-warning-strong" />
      </div>

      <p className="mt-2.5 text-[0.7rem] text-hint">
        Banyaknya kejadian, bukan jumlah barang. Pindah antar lokasi (mis. muat van) tidak
        dihitung.
      </p>
    </div>
  );
}

function CountCell({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof ArrowDownToLine;
  tone: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1 text-[0.7rem] text-hint">
        <Icon className={`size-3 shrink-0 ${tone}`} />
        {label}
      </span>
      <span className="tabular text-2xl font-medium leading-tight tracking-tight">
        {formatNumber(value)}
      </span>
      <span className="text-[0.65rem] text-hint">kali</span>
    </div>
  );
}
