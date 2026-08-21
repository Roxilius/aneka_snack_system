import type { SalesPerformanceList } from "@anekasnack/types";
import type { PerformanceQuery } from "../params";
import { isSortedByTotalSales, topSalesBars } from "../selectors";
import { PerformanceToolbar } from "./performance-toolbar";
import { PerformanceSummary } from "./performance-summary";
import { PerformanceTable } from "./performance-table";
import { TopSalesChart } from "./top-sales-chart";

/**
 * Susunan layar Performance: pemilih periode → rekap → grafik lima teratas → peringkat.
 *
 * Grafiknya hanya dirender saat tabel sedang diurut menurut penjualan menurun. Pada
 * urutan lain, "lima teratas" akan menunjuk lima orang yang BERBEDA dari lima baris
 * pertama tabel di bawahnya — dua jawaban untuk satu pertanyaan di satu layar.
 */
export function PerformanceView({
  data,
  query,
}: {
  data: SalesPerformanceList;
  query: PerformanceQuery;
}) {
  const bars = topSalesBars(data.content);
  const showChart = isSortedByTotalSales(query.sortBy, query.order) && bars.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <PerformanceToolbar query={query} />

      <PerformanceSummary summary={data.summary} />

      {showChart ? <TopSalesChart bars={bars} /> : null}

      {data.content.length === 0 ? <NoSalesStaff /> : (
        <PerformanceTable rows={data.content} query={query} />
      )}
    </div>
  );
}

/**
 * Keadaan kosong yang SEBENARNYA, dan sengaja berbunyi berbeda dari "tidak ada
 * penjualan": daftar ini memuat setiap sales aktif termasuk yang seluruh angkanya nol
 * (§14.5), jadi daftar yang benar-benar kosong hanya bisa berarti tak ada satu pun akun
 * sales aktif. Kalimat "belum ada penjualan" di sini akan mengirim owner memeriksa
 * transaksi, padahal yang kurang adalah akunnya.
 */
function NoSalesStaff() {
  return (
    <div className="rounded-lg border border-dashed border-border p-8 text-center">
      <p className="text-sm font-medium">Belum ada akun sales yang aktif</p>
      <p className="mt-1 text-xs text-hint">
        Peringkat ini menampilkan seluruh sales aktif, termasuk yang belum punya trip.
        Tambahkan atau aktifkan akun sales di halaman Pengguna.
      </p>
    </div>
  );
}
