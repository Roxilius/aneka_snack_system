import { AlertTriangle, PackageCheck } from "lucide-react";
import type { CargoShipment } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/shared/lib/cn";
import { labelProduk } from "@/shared/lib/product-label";
import { CONDITION_LABEL } from "@/shared/lib/stock-labels";
import {
  STATUS_LABEL,
  sortReceivedForDisplay,
  summarizeReceipt,
} from "../selectors";

/**
 * RINCIAN satu kiriman — baca-saja, isi halaman `/warehouse/cargo/[id]`.
 *
 * Tidak ada aksi apa pun di sini, dan itu disengaja: `cargo:pickup` milik SALES dan
 * terjadi di loket kota tujuan lewat aplikasi lapangan. Gudang datang ke halaman ini untuk
 * SATU hal — melihat berapa yang benar-benar diterima per produk — sebab angka itulah
 * yang dipakainya saat opname.
 *
 * Server Component: tak satu pun bagiannya interaktif. Sebelumnya ia panel geser
 * `"use client"` ber-`?shipment=`, dan datanya menumpang respons DAFTAR yang kebetulan
 * sudah dimuat — bentuk yang memuat ulang seluruh daftar untuk aksi yang sekadar "lihat
 * saja", sekaligus membuat kiriman di luar halaman yang sedang dibuka mustahil
 * ditampilkan. Sejak `GET /cargo/shipments/{id}` (§6.2) ada, ia dibaca sendiri.
 *
 * STATUS_TONE sengaja tidak diimpor dari `cargo-view`: ia milik kartu daftar yang
 * `"use client"`, dan mengimpornya menarik seluruh berkas itu ke sini.
 */
const STATUS_TONE: Record<CargoShipment["status"], string> = {
  IN_TRANSIT: "border-warning-strong/20 bg-warning-soft text-warning-strong",
  PICKED_UP: "border-success-strong/20 bg-success-soft text-success-strong",
  CANCELED: "border-border bg-muted text-muted-foreground",
};

export function CargoDetail({
  shipment,
  productNames,
}: {
  shipment: CargoShipment;
  /**
   * `productId → nama`, dicarikan di lapisan app untuk kiriman INI saja. Id yang tak
   * ada di peta (produk sudah dihapus, atau pencariannya gagal) jatuh ke `labelProduk`
   * yang MENGAKU tidak tahu — bukan memuntahkan UUID yang tak bisa ditindaklanjuti
   * siapa pun di gudang.
   */
  productNames: Record<string, string>;
}) {
  const receipt = summarizeReceipt(shipment);
  const received = sortReceivedForDisplay(shipment.receivedItems ?? []);

  const nameOf = (productId: string) => labelProduk(productNames[productId]);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-lg font-semibold">
              {shipment.destinationCity ?? "Tujuan tidak dicatat"}
            </h1>
            <p className="tabular mt-0.5 text-sm text-muted-foreground">{shipment.docNo}</p>
          </div>
          <Badge variant="outline" className={cn("font-medium", STATUS_TONE[shipment.status])}>
            {STATUS_LABEL[shipment.status]}
          </Badge>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          <Field label="Loket tujuan" value={shipment.destinationLoket} />
          <Field label="Ekspedisi" value={shipment.expedition} />
          <Field label="Nomor resi" value={shipment.trackingNo} tabular />
          <Field
            label="Dikirim"
            value={
              shipment.shippedAt ? formatDateTime(shipment.shippedAt, shipment.createdTz) : null
            }
            tabular
          />
          <Field
            label="Perkiraan tiba"
            value={
              shipment.estimatedArrivalAt
                ? formatDateTime(shipment.estimatedArrivalAt, shipment.createdTz)
                : null
            }
            tabular
          />
          <Field
            label="Berat total"
            value={shipment.totalWeightKg ? `${shipment.totalWeightKg} kg` : null}
            tabular
          />
        </dl>

        {shipment.topupRequestId ? (
          <p className="mt-3 rounded bg-muted px-2 py-1 text-xs text-muted-foreground">
            Memenuhi permintaan top-up.
          </p>
        ) : null}

        {shipment.notes?.trim() ? (
          <div className="mt-3">
            <Note label="Catatan gudang" body={shipment.notes} />
          </div>
        ) : null}
      </div>

      <section className="space-y-2 rounded-lg border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Jumlah terima</h2>

        {receipt.state === "not-picked" ? (
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            {shipment.status === "CANCELED"
              ? "Kiriman dibatalkan — tidak pernah ada pengambilan."
              : "Belum diambil sales. Jumlah terima baru tercatat setelah kiriman diambil di loket."}
          </p>
        ) : null}

        {receipt.state === "unrecorded" ? (
          /* MENGAKU tidak tahu, bukan menyamakan surat jalan dengan jumlah terima:
             kiriman yang diambil sebelum jumlah terima mulai disimpan tak punya satu pun
             angka penerimaan, dan menampilkan isi surat jalan sebagai "yang diterima"
             adalah angka karangan yang terlihat persis seperti angka hasil hitung. */
          <p className="rounded-md bg-warning-soft px-3 py-2 text-xs text-warning-strong">
            {received.length === 0
              ? "Jumlah terima kiriman ini tidak tercatat — yang tersedia hanya surat jalan di bawah, bukan yang benar-benar diterima sales."
              : "Sebagian baris belum punya angka pembanding dari surat jalan, jadi selisihnya belum bisa dipastikan."}
          </p>
        ) : null}

        {receipt.state === "matched" ? (
          <p className="flex items-start gap-2 rounded-md bg-success-soft px-3 py-2 text-xs text-success-strong">
            <PackageCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Seluruh {formatNumber(receipt.totalRows)} baris diterima persis seperti surat jalan.
          </p>
        ) : null}

        {receipt.state === "varied" ? (
          <p className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-xs text-danger-strong">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              {formatNumber(receipt.variedRows)} dari {formatNumber(receipt.totalRows)} baris
              berselisih
              {receipt.shortage > 0 ? ` · kurang ${formatNumber(receipt.shortage)} pcs` : ""}
              {receipt.surplus > 0 ? ` · lebih ${formatNumber(receipt.surplus)} pcs` : ""}. Selisih
              ini sudah diposting sebagai penyesuaian stok — cocokkan dengan riwayat mutasi saat
              opname.
            </span>
          </p>
        ) : null}

        {shipment.pickedAt ? (
          <p className="tabular text-xs text-muted-foreground">
            Diambil {formatDateTime(shipment.pickedAt, shipment.createdTz)}
          </p>
        ) : null}

        {received.length > 0 ? (
          <ul className="flex flex-col overflow-hidden rounded-lg border border-border">
            {received.map((item) => (
              <ReceivedRow
                key={`${item.productId}:${item.condition}`}
                name={nameOf(item.productId)}
                condition={CONDITION_LABEL[item.condition]}
                shippedQty={item.shippedQty}
                qty={item.qty}
                variance={item.variance}
              />
            ))}
          </ul>
        ) : null}

        {shipment.pickupNotes?.trim() ? (
          /* Berlabel "Catatan sales" karena ia berdampingan dengan catatan GUDANG di
             halaman yang sama — dua kalimat bebas bertumpuk tanpa keterangan membuat
             catatan sales terbaca sebagai instruksi gudang. */
          <Note label="Catatan sales" body={shipment.pickupNotes} />
        ) : null}
      </section>

      <section className="space-y-2 rounded-lg border border-border bg-card p-4">
        <h2 className="text-sm font-medium">
          Surat jalan{" "}
          <span className="tabular text-xs font-normal text-muted-foreground">
            {formatNumber(shipment.items.length)} kemasan ·{" "}
            {formatNumber(shipment.items.reduce((sum, item) => sum + item.qty, 0))} pcs
          </span>
        </h2>

        {/* Per KEMASAN, tidak digabung per produk: label kardus justru alasan packing
            list ada, dan menggabungkannya membuang satu-satunya keterangan yang bisa
            dicocokkan dengan fisik di loket. */}
        <ul className="flex flex-col overflow-hidden rounded-lg border border-border">
          {shipment.items.map((item, index) => (
            <li
              key={item.id ?? `${item.productId}:${index}`}
              className="flex items-start justify-between gap-3 border-b border-muted px-3 py-2 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="truncate text-[0.8rem] font-medium">{nameOf(item.productId)}</p>
                <p className="tabular mt-0.5 truncate text-[0.7rem] text-hint">
                  {item.packageLabel?.trim() || "Tanpa label"}
                  {item.condition !== "GOOD" ? ` · ${CONDITION_LABEL[item.condition]}` : ""}
                  {item.weightKg ? ` · ${item.weightKg} kg` : ""}
                </p>
              </div>
              <span className="tabular shrink-0 text-[0.8rem] font-medium">
                {formatNumber(item.qty)} pcs
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ReceivedRow({
  name,
  condition,
  shippedQty,
  qty,
  variance,
}: {
  name: string;
  condition: string;
  /** Milik server; baris tanpa lawannya ditulis "—", tidak dianggap nol. */
  shippedQty?: number | null;
  qty: number;
  variance?: number | null;
}) {
  const known = typeof variance === "number";

  return (
    <li className="flex items-start justify-between gap-3 border-b border-muted px-3 py-2 last:border-b-0">
      <div className="min-w-0">
        <p className="truncate text-[0.8rem] font-medium">{name}</p>
        <p className="tabular mt-0.5 truncate text-[0.7rem] text-hint">
          {condition} · surat jalan{" "}
          {typeof shippedQty === "number" ? formatNumber(shippedQty) : "—"} → diterima{" "}
          {formatNumber(qty)}
        </p>
      </div>

      {known && variance !== 0 ? (
        <Badge
          variant="outline"
          className={cn(
            "tabular shrink-0 font-medium",
            // Kurang = danger, lebih = warning. Keduanya human error gudang; tak satu pun
            // "bagus", jadi tak ada yang diberi nada hijau seperti di kartu opname.
            variance > 0
              ? "border-warning-strong/20 bg-warning-soft text-warning-strong"
              : "border-danger-strong/20 bg-danger-soft text-danger-strong",
          )}
        >
          {variance > 0 ? "+" : "−"}
          {formatNumber(Math.abs(variance))}
        </Badge>
      ) : (
        <span className="tabular shrink-0 text-[0.8rem] text-muted-foreground">
          {known ? "cocok" : "—"}
        </span>
      )}
    </li>
  );
}

function Field({
  label,
  value,
  tabular = false,
}: {
  label: string;
  value?: string | null;
  tabular?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("truncate", tabular && "tabular", !value && "text-muted-foreground")}>
        {value?.trim() || "—"}
      </dd>
    </div>
  );
}

function Note({ label, body }: { label: string; body: string }) {
  return (
    <div className="rounded-md border border-border bg-muted/40 px-3 py-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm whitespace-pre-line">{body}</p>
    </div>
  );
}
