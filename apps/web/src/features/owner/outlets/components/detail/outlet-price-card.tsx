import Link from "next/link";
import { Info, Tags } from "lucide-react";
import type { Outlet, PriceCode } from "@anekasnack/types";
import { formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Harga yang berlaku di outlet ini.
 *
 * SENGAJA tidak lagi bernama "Harga Khusus". Sejak §4.6 harga tidak lagi milik outlet:
 * outlet menunjuk sebuah PRICE CODE, dan angka-angka itu dipakai bersama semua outlet
 * lain yang menunjuk code yang sama. Kartu ini harus mengatakannya — kalau tidak, owner
 * membuka "Atur harga" sambil mengira ia mengubah satu toko, lalu mengubah harga jual
 * di belasan toko sekaligus.
 *
 * Karena itu pula kartunya menampilkan RINGKASAN + tautan, bukan tabel harga yang bisa
 * disunting: penyuntingannya milik `/owner/pricing/{id}`, satu tempat saja.
 */
export function OutletPriceCard({
  outlet,
  priceCode,
  totalProducts,
}: {
  outlet: Outlet;
  /** `undefined` = outlet tanpa price code, ATAU isinya gagal dimuat. */
  priceCode?: PriceCode;
  /** Penyebut "3 dari 9"; `undefined` bila jumlah produk gagal dibaca. */
  totalProducts?: number;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Harga di Outlet Ini</CardTitle>
        <Link
          href={priceCode ? `/owner/pricing/${priceCode.id}` : "/owner/pricing"}
          className="text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
        >
          {priceCode ? "Atur harga" : "Lihat price code"}
        </Link>
      </CardHeader>

      <CardContent className="space-y-3">
        {!outlet.priceCodeId ? (
          <EmptyState />
        ) : (
          <>
            <div className="flex items-center gap-2">
              {priceCode ? (
                <Badge variant="secondary" className="tabular">
                  {priceCode.code}
                </Badge>
              ) : null}
              <p className="truncate font-medium">
                {priceCode?.name ?? outlet.priceCodeName ?? "Price code terpilih"}
              </p>
            </div>

            {priceCode ? (
              <dl className="divide-y divide-border">
                <Row label="Produk berharga khusus">
                  <span className="tabular">
                    {formatNumber(priceCode.itemCount)}
                    {totalProducts !== undefined ? ` dari ${formatNumber(totalProducts)}` : ""}
                  </span>
                </Row>
                <Row label="Dipakai bersama">
                  {/* Angka inilah yang membuat owner sadar cakupan suntingannya. */}
                  <span className="tabular">{formatNumber(priceCode.outletCount)} outlet</span>
                </Row>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">
                Isi price code-nya belum bisa dibaca di sini.
              </p>
            )}

            <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
              <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Harga ini milik price code, bukan outlet ini saja — mengubahnya ikut
                mengubah harga di semua outlet yang memakainya. Produk yang tidak
                terdaftar di dalamnya dijual dengan harga dasar.
              </span>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Tanpa price code BUKAN keadaan rusak: seluruh produk dijual di harga dasar, dan
 * outlet buatan sales memang lahir begitu. Kalimatnya menyebutkan itu, lalu menunjukkan
 * cara menetapkannya — yang letaknya di panel Ubah, bukan di layar Pricing.
 */
function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 py-4 text-center">
      <Tags aria-hidden className="size-7 text-muted-foreground" />
      <p className="text-sm font-medium">Memakai harga dasar</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Outlet ini belum diberi price code, jadi seluruh produk dijual dengan harga dasar
        produknya. Tetapkan lewat <span className="font-medium">Ubah data</span>.
      </p>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="shrink-0 text-sm font-medium">{children}</dd>
    </div>
  );
}
