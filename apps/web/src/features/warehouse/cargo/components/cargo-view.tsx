"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronRight, Plus, Send } from "lucide-react";
import type {
  CargoShipment,
  PageMetadata,
  StockLocation,
  TopupRequest,
  Trip,
} from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";
import {
  buildCargoDetailHref,
  buildCargoHref,
  buildCargoPanelHref,
  type CargoQuery,
} from "../params";
import { STATUS_LABEL, summarizeReceipt, type CargoReceiptSummary } from "../selectors";
import { CargoFilters } from "./cargo-filters";
import { CargoPanel } from "./cargo-panel";

/**
 * Layar Cargo gudang (§6.2).
 *
 * Hanya DUA status yang mungkin: `IN_TRANSIT` → `PICKED_UP`. **Tidak ada `ARRIVED`**
 * (dibuang 19 Jul 2026) — gudang tak punya cara mengetahui kapan barang tiba di loket,
 * jadi status itu akan selalu diisi tebakan.
 *
 * Tidak ada aksi pengambilan di sini: `cargo:pickup` milik SALES, dan pengambilannya
 * terjadi di loket kota tujuan lewat aplikasi lapangan.
 *
 * **Penanda selisih ada di DAFTAR, rinciannya di `/warehouse/cargo/[id]`.** Sengaja BUKAN banner antrean di
 * atas daftar (pola `warehouse/dashboard`): selisih terima bukan pekerjaan yang menunggu
 * dikerjakan gudang — ia catatan yang dibaca saat opname. Banner mendatangkan pekerjaan
 * yang harus diselesaikan, dan yang tak bisa diselesaikan akan menetap di sana selamanya.
 */
const STATUS_TONE: Record<CargoShipment["status"], string> = {
  IN_TRANSIT: "border-warning-strong/20 bg-warning-soft text-warning-strong",
  PICKED_UP: "border-success-strong/20 bg-success-soft text-success-strong",
  CANCELED: "border-border bg-muted text-muted-foreground",
};

export function CargoView({
  shipments,
  metadata,
  query,
  panelOpen,
  trips,
  warehouses,
  topupRequest,
  canCreate,
}: {
  shipments: CargoShipment[];
  metadata: PageMetadata;
  query: CargoQuery;
  panelOpen: boolean;
  trips: Trip[];
  warehouses: StockLocation[];
  /** Permintaan top-up yang sedang dipenuhi; `null` = kiriman tanpa diminta. */
  topupRequest: TopupRequest | null;
  canCreate: boolean;
}) {
  const router = useRouter();
  const listHref = buildCargoHref(query, { page: query.page });
  // Menutup panel mengembalikan ke daftar dengan penyaringan & halaman yang SAMA —
  // kembali ke halaman 1 setelah menutupnya membuat gudang kehilangan tempatnya.
  const closePanel = () => router.push(listHref, { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <span className="tabular font-medium text-foreground">
            {formatNumber(metadata.totalElements)}
          </span>{" "}
          kiriman
        </p>
        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={buildCargoPanelHref(query)} scroll={false}>
              <Plus className="size-4" />
              Buat<span className="hidden sm:inline"> cargo</span>
            </Link>
          </Button>
        ) : null}
      </div>

      <CargoFilters query={query} />

      {shipments.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Send aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">
              {query.status ? "Tidak ada kiriman berstatus itu" : "Belum ada kiriman cargo"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Cargo menyusulkan stok ke sales yang sedang di jalan, lewat ekspedisi.
            </p>
          </div>
        </div>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {/* Rincian = RUTE tersendiri, bukan `?shipment=` di halaman ini: sebagai
              parameter ia hanya bisa menampilkan kiriman yang kebetulan ikut di halaman
              daftar yang sedang dimuat, dan membukanya memuat ulang seluruh daftar untuk
              sesuatu yang sekadar dibaca. */}
          {shipments.map((cargo) => (
            <CargoCard
              key={cargo.id}
              cargo={cargo}
              detailHref={buildCargoDetailHref(cargo.id, query)}
            />
          ))}
        </ul>
      )}

      <Pagination query={query} metadata={metadata} />

      <CargoPanel
        open={panelOpen}
        trips={trips}
        warehouses={warehouses}
        topupRequest={topupRequest}
        onClose={closePanel}
        onSaved={closePanel}
      />
    </div>
  );
}

function CargoCard({ cargo, detailHref }: { cargo: CargoShipment; detailHref: string }) {
  const receipt = summarizeReceipt(cargo);

  return (
    <li className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{cargo.destinationCity ?? "Tujuan tidak dicatat"}</p>
          <p className="tabular mt-0.5 truncate text-xs text-muted-foreground">
            {cargo.docNo}
            {cargo.expedition ? ` · ${cargo.expedition}` : ""}
            {cargo.trackingNo ? ` · ${cargo.trackingNo}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          <Badge variant="outline" className={cn("font-medium", STATUS_TONE[cargo.status])}>
            {STATUS_LABEL[cargo.status]}
          </Badge>
          <ReceiptBadge receipt={receipt} />
        </div>
      </div>

      <p className="tabular mt-2 text-xs text-muted-foreground">
        {cargo.shippedAt ? formatDateTime(cargo.shippedAt, cargo.createdTz) : "—"}
        {" · "}
        {formatNumber(cargo.items.reduce((sum, i) => sum + i.qty, 0))} pcs
        {cargo.totalWeightKg ? ` · ${cargo.totalWeightKg} kg` : ""}
      </p>

      <ReceiptLine receipt={receipt} />

      {cargo.topupRequestId ? (
        <p className="mt-2 rounded bg-muted px-2 py-1 text-xs text-muted-foreground">
          Memenuhi permintaan top-up.
        </p>
      ) : null}

      {/* Tanpa `scroll={false}`: ini pindah HALAMAN, bukan membuka panel di halaman yang
          sama, dan mempertahankan posisi gulir membuat rincian terbuka di tengah-tengah. */}
      <Link
        href={detailHref}
        className="mt-2 flex items-center gap-0.5 text-xs font-medium text-primary-strong hover:underline"
      >
        Rincian
        <ChevronRight className="size-3.5" />
      </Link>
    </li>
  );
}

/**
 * PENANDA di daftar — satu-satunya cara gudang menemukan kiriman berselisih tanpa
 * membuka satu per satu.
 *
 * Empat keadaan dibedakan, dan tiga di antaranya paling mudah tertukar:
 * belum diambil → tak ada lencana sama sekali (tak ada yang bisa dikatakan);
 * diambil tanpa catatan terima → lencana ABU yang MENGAKU tidak tahu;
 * diambil dan cocok → lencana hijau "Terima cocok";
 * diambil dan berselisih → lencana merah bersegitiga + jumlah barisnya.
 *
 * Lencana abu tidak boleh digabung dengan hijau: keduanya berarti "tak ada selisih yang
 * terlihat", tetapi yang satu karena sudah dihitung dan yang satu karena tak pernah
 * dihitung — dan gudang yang mencari barang hilang butuh persis pembedaan itu.
 */
function ReceiptBadge({ receipt }: { receipt: CargoReceiptSummary }) {
  if (receipt.state === "not-picked") return null;

  if (receipt.state === "varied") {
    return (
      <Badge
        variant="outline"
        className="border-danger-strong/20 bg-danger-soft font-medium text-danger-strong"
      >
        <AlertTriangle className="size-3.5" aria-hidden />
        {formatNumber(receipt.variedRows)} selisih
      </Badge>
    );
  }

  if (receipt.state === "matched") {
    return (
      <Badge
        variant="outline"
        className="border-success-strong/20 bg-success-soft font-medium text-success-strong"
      >
        Terima cocok
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="border-border bg-muted font-medium text-muted-foreground">
      Terima tak tercatat
    </Badge>
  );
}

/**
 * Pcs lebih & pcs kurang, DIPISAH — tak pernah dijumlahkan menjadi satu angka bersih.
 * +10 pada satu produk dan −10 pada produk lain akan menjadi 0, dan baris yang berbunyi
 * "0" pada kiriman yang punya dua kesalahan hitung menyembunyikan persis apa yang dicari.
 */
function ReceiptLine({ receipt }: { receipt: CargoReceiptSummary }) {
  if (receipt.state !== "varied") return null;

  return (
    <p className="tabular mt-1 text-xs text-danger-strong">
      {receipt.shortage > 0 ? `kurang ${formatNumber(receipt.shortage)} pcs` : ""}
      {receipt.shortage > 0 && receipt.surplus > 0 ? " · " : ""}
      {receipt.surplus > 0 ? `lebih ${formatNumber(receipt.surplus)} pcs` : ""}
      {" dari surat jalan"}
    </p>
  );
}

/**
 * Paginasi. `metadata.totalPages` dari backend — bukan dihitung dari panjang `content`,
 * yang hanya tahu satu halaman.
 */
function Pagination({ query, metadata }: { query: CargoQuery; metadata: PageMetadata }) {
  if (metadata.totalPages <= 1) return null;
  const current = query.page;

  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="outline" size="sm" asChild={current > 0} disabled={current === 0}>
        {current > 0 ? (
          <Link href={buildCargoHref(query, { page: current - 1 })} scroll={false}>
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
          <Link href={buildCargoHref(query, { page: current + 1 })} scroll={false}>
            Berikutnya
          </Link>
        ) : (
          <span>Berikutnya</span>
        )}
      </Button>
    </div>
  );
}
