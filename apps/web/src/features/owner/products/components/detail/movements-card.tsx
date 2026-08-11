import Link from "next/link";
import type { MovementRefType, StockLocation, StockMovement } from "@anekasnack/types";
import { formatDate, formatNumber } from "@anekasnack/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/shared/lib/cn";

/**
 * Riwayat pergerakan stok — kolom "kenapa stoknya begitu".
 *
 * Tabel berkolom di ≥768px karena keempat kolomnya dibaca sebagai satu kesatuan (tanggal
 * → dokumen → sebab → lokasi → jumlah); di bawah itu jadi kartu bertumpuk, bukan tabel
 * yang digulir menyamping — kolom QTY yang berada paling kanan justru yang paling dicari,
 * dan pada tabel bergulir ia yang pertama menghilang.
 */
export function ProductMovementsCard({
  movements,
  locations,
}: {
  movements: StockMovement[];
  locations: StockLocation[];
}) {
  const nameOf = (id?: string | null) =>
    id ? (locations.find((l) => l.id === id)?.name ?? "Lokasi lain") : null;

  const rows = movements.map((m) => {
    const from = nameOf(m.fromLocationId);
    const to = nameOf(m.toLocationId);
    return {
      movement: m,
      /**
       * Arah dibaca dari PASANGAN lokasi, bukan dari `movementType`: backend menyimpan
       * qty selalu positif, dan `ADJUSTMENT` bisa menambah maupun mengurangi — hanya
       * ada/tidaknya lokasi asal & tujuan yang membedakannya.
       */
      direction: from && to ? ("move" as const) : to ? ("in" as const) : ("out" as const),
      place: from && to ? `${from} → ${to}` : (to ?? from ?? "—"),
    };
  });

  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Pergerakan Stok Terakhir</CardTitle>
        <Link
          href="/warehouse/stock/movements"
          className="shrink-0 text-xs font-medium text-primary-strong underline-offset-4 hover:underline"
        >
          Semua pergerakan
        </Link>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Belum ada pergerakan stok untuk produk ini.
          </p>
        ) : (
          <>
            {/* ≥768px — tabel berkolom */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-24">Tanggal</TableHead>
                    <TableHead className="w-40">Dokumen</TableHead>
                    <TableHead>Keterangan</TableHead>
                    <TableHead className="w-48">Lokasi</TableHead>
                    <TableHead className="w-20 text-right">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ movement: m, direction, place }) => (
                    <TableRow key={m.id}>
                      <TableCell className="tabular whitespace-nowrap text-xs text-muted-foreground">
                        {formatDate(m.createdAt, m.createdTz)}
                      </TableCell>
                      <TableCell>
                        <DocumentRef movement={m} />
                      </TableCell>
                      <TableCell className="text-sm">
                        {m.notes?.trim() || REF_TYPE_LABEL[m.refType]}
                      </TableCell>
                      <TableCell className="truncate text-xs text-muted-foreground">
                        {place}
                      </TableCell>
                      <TableCell className="text-right">
                        <Qty qty={m.qty} direction={direction} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* <768px — kartu bertumpuk */}
            <ul className="divide-y divide-border md:hidden">
              {rows.map(({ movement: m, direction, place }) => (
                <li key={m.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {m.notes?.trim() || REF_TYPE_LABEL[m.refType]}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <span className="tabular">{formatDate(m.createdAt, m.createdTz)}</span> · {place}
                    </p>
                    <div className="mt-1">
                      <DocumentRef movement={m} />
                    </div>
                  </div>
                  <Qty qty={m.qty} direction={direction} />
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Nomor dokumen penyebab. `docNo` BELUM dikirim `StockMovementResponse` backend (hanya
 * `refType` + `refId`), jadi tanpa itu kolom ini jatuh ke label jenis dokumen — masih
 * berguna, tapi tidak bisa ditelusuri. Diminta di DEV_TASKS (modul stock).
 */
function DocumentRef({ movement }: { movement: StockMovement }) {
  if (!movement.docNo) {
    return <span className="text-xs text-muted-foreground">{REF_TYPE_LABEL[movement.refType]}</span>;
  }
  return <span className="tabular text-xs text-primary-strong">{movement.docNo}</span>;
}

function Qty({ qty, direction }: { qty: number; direction: "in" | "out" | "move" }) {
  return (
    <span
      className={cn(
        "tabular shrink-0 text-sm font-medium",
        direction === "in" && "text-success-strong",
        direction === "out" && "text-danger-strong",
      )}
    >
      {direction === "in" ? "+" : direction === "out" ? "−" : ""}
      {formatNumber(qty)}
    </span>
  );
}

const REF_TYPE_LABEL: Record<MovementRefType, string> = {
  PRODUCTION: "Batch produksi",
  VAN_LOADING: "Muat van",
  CARGO_SHIPMENT: "Kiriman cargo",
  CARGO_PICKUP: "Ambil cargo",
  CARGO_TITIP: "Titip barang",
  QUOTATION: "Penjualan",
  RETURN: "Retur outlet",
  OPNAME_ADJUSTMENT: "Opname",
  FOC: "Barang gratis (FOC)",
  SWAP: "Tukar barang",
  MANUAL: "Penyesuaian manual",
};
