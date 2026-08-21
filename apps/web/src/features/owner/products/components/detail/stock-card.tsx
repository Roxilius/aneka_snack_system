import type { StockBalance, StockSummary } from "@anekasnack/types";
import { formatNumber } from "@anekasnack/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/shared/lib/cn";
import { CONDITION_HINT, CONDITION_LABEL } from "@/shared/lib/stock-labels";
import { isSellable, sortBalancesForDisplay } from "../../selectors";

/**
 * Sebaran stok per lokasi & kondisi.
 *
 * Baris `SPOILED` diredupkan dan diberi keterangan — bukan disembunyikan: barang rusak
 * yang menumpuk di gudang adalah informasi yang perlu dilihat owner, ia hanya tidak
 * boleh ikut terhitung sebagai barang yang bisa dijual.
 */
export function ProductStockCard({
  balances,
  summary,
}: {
  balances: StockBalance[];
  /** Total dari backend (§5.3 summary) — TIDAK dijumlahkan ulang di layar. */
  summary?: StockSummary;
}) {
  const rows = sortBalancesForDisplay(balances);

  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Sebaran Stok</CardTitle>
        <span className="text-xs text-muted-foreground">per lokasi &amp; kondisi</span>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Belum ada catatan stok untuk produk ini.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {rows.map((b, i) => {
                const sellable = isSellable(b.condition);
                return (
                  <li
                    key={`${b.locationId}-${b.condition}-${i}`}
                    className={cn(
                      "flex items-center justify-between gap-3 py-2.5",
                      !sellable && "opacity-60",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{b.locationName ?? "Lokasi lain"}</p>
                      <p className="text-xs text-muted-foreground">
                        {/* Keterangannya ikut dipajang, bukan hanya labelnya: kartu ini
                            berakhir pada "Total layak jual", dan tanpa "masih layak jual"
                            baris OBBF terbaca sebagai barang rusak yang seharusnya tidak
                            ikut terhitung — lalu owner memproduksi ulang barang yang
                            sebenarnya masih ada. */}
                        {CONDITION_LABEL[b.condition]} · {CONDITION_HINT[b.condition]}
                        {/* Stok di van sedang ikut trip — bukan barang yang bisa diambil
                            dari gudang hari ini, jadi konteksnya perlu disebut. */}
                        {sellable && b.locationType === "VAN" ? " · trip berjalan" : ""}
                        {sellable ? "" : " · tidak dihitung sebagai stok"}
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-sm font-medium">
                      {formatNumber(b.qty)}
                    </span>
                  </li>
                );
              })}
            </ul>

            {/* Angka ini datang dari GET /stock/balances/summary, bukan dijumlahkan di
                layar (conventions.md §1). Bila ringkasannya gagal dimuat, yang tampil
                strip — bukan total yang dihitung diam-diam dengan aturan berbeda. */}
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <span className="text-sm font-semibold">Total layak jual</span>
              <span className="tabular text-base font-semibold">
                {summary ? formatNumber(summary.sellableQty) : "—"}
              </span>
            </div>

            <p className="text-xs text-hint">
              Stok yang sudah di tangan outlet tidak terlacak di sini — konsinyasi yang belum laku
              terbaca dari quotation berstatus PENDING.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
