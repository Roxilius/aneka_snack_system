import Link from "next/link";
import type { PriceCodeItem, Rupiah } from "@anekasnack/types";
import { formatCurrency } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/shared/lib/cn";
import { toPriceCodeViews } from "../../selectors";

/**
 * Harga produk ini di setiap PRICE CODE yang memuatnya, dibandingkan terhadap harga
 * dasar (§4.6).
 *
 * Dulu kartu ini menampilkan harga per OUTLET. Pertanyaannya ikut berubah bersama
 * modelnya: harga ditetapkan per golongan pelanggan, jadi "outlet mana yang punya harga
 * khusus" tidak lagi punya jawaban tunggal — yang punya adalah "daftar harga mana yang
 * memuat produk ini, dan berapa".
 *
 * Selisihnya lewat `deltaRp` di `selectors.ts` (@anekasnack/calc): conventions.md §1
 * melarang aritmetika uang ad-hoc di komponen.
 */
export function ProductPricesCard({
  items,
  basePrice,
}: {
  items: PriceCodeItem[];
  basePrice: Rupiah;
}) {
  const rows = toPriceCodeViews(items, basePrice);

  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Harga per Price Code</CardTitle>
        <Link
          href="/owner/pricing"
          className="text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
        >
          Atur harga
        </Link>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Belum ada price code yang memberi harga khusus. Semua outlet menjual produk
            ini di harga dasar <span className="tabular">{formatCurrency(basePrice)}</span>.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {rows.map((row) => (
                <li
                  key={row.priceCodeId}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant="secondary" className="tabular shrink-0">
                      {row.code}
                    </Badge>
                    <Link
                      href={`/owner/pricing/${row.priceCodeId}`}
                      className="truncate text-sm font-medium underline-offset-4 hover:underline"
                    >
                      {row.name}
                    </Link>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular text-sm font-medium">{formatCurrency(row.price)}</p>
                    {row.delta !== 0 ? (
                      <p
                        className={cn(
                          "tabular text-xs",
                          row.delta > 0 ? "text-success-strong" : "text-danger-strong",
                        )}
                      >
                        {row.delta > 0 ? "+" : "−"}
                        {formatCurrency(Math.abs(row.delta))}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">sama dengan harga dasar</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {/* Menyebut harga dasar sebagai FALLBACK, bukan sekadar angka pembanding:
                price code yang tidak memuat produk ini memakai angka itu, dan tanpa
                kalimatnya daftar di atas terbaca sebagai daftar yang belum lengkap. */}
            <p className="text-xs text-hint">
              {rows.length} price code memberi harga khusus. Price code lain — dan outlet
              tanpa price code — memakai harga dasar{" "}
              <span className="tabular">{formatCurrency(basePrice)}</span>.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
