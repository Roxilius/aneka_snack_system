import type { ProductionBatch } from "@anekasnack/types";
import { formatDate, formatNumber } from "@anekasnack/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Batch produksi terakhir. Dikerjakan gudang — di sini ia riwayat, bukan tombol; itulah
 * sebabnya keterangan kanan atas berbunyi "dikerjakan gudang" alih-alih tautan aksi.
 */
export function ProductBatchesCard({
  batches,
  unit,
}: {
  batches: ProductionBatch[];
  unit: string;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Batch Produksi Terakhir</CardTitle>
        <span className="shrink-0 text-xs text-muted-foreground">dikerjakan gudang</span>
      </CardHeader>
      <CardContent>
        {batches.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Belum ada batch produksi tercatat untuk produk ini.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {batches.map((b) => (
              <li
                key={b.id}
                className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="tabular shrink-0 text-sm text-primary-strong sm:w-40">
                  {b.docNo}
                </span>
                <span className="flex-1 text-sm text-muted-foreground">
                  {b.productionDate
                    ? `Produksi ${formatDate(b.productionDate)}`
                    : "Tanggal produksi tak tercatat"}
                  {b.expiryDate ? ` · kedaluwarsa ${formatDate(b.expiryDate)}` : ""}
                </span>
                <span className="tabular shrink-0 text-sm font-medium sm:text-right">
                  {formatNumber(b.qty)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">{unit}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
