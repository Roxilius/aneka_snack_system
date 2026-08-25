import { Camera, MapPin, Store } from "lucide-react";
import type { Activity } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/shared/lib/cn";
import {
  ACTIVITY_SERVICE_LABEL,
  ACTIVITY_STATUS_LABEL,
  activityDurationMinutes,
} from "../../selectors";

/**
 * Halaman DETAIL satu kunjungan — UC-O-18(a).
 *
 * Menjawab "kunjungan ini menghasilkan apa": identitas & waktu, catatan sales, bukti
 * foto, lalu **empat kartu berurutan mengikuti alur dokumennya** — serah-terima barang
 * (quotation) → tagihan (invoice) → pembayaran diterima (kuitansi) → barang gratis
 * (FOC). Urutan itu adalah urutan kejadiannya, sehingga membaca kartunya dari atas ke
 * bawah sama dengan menelusuri riwayat kunjungan.
 *
 * **Keempatnya SLOT, bukan prop data.** Masing-masing punya endpoint sendiri dan
 * Suspense sendiri di lapisan `app`: satu kartu yang lambat tidak menahan yang lain,
 * dan satu kartu yang mati berhenti di dirinya sendiri. Berkas ini karena itu tidak
 * tahu apa pun tentang uang — ia hanya menyusun urutannya.
 *
 * **Kuitansi kini ADA di sini** (14 Agu 2026). Sebelumnya berkas ini menyatakan
 * sebaliknya, dan alasannya benar pada zamannya: `sales.receipts` tak punya satu pun
 * endpoint baca. Sejak `GET /receipts` dibuka, pernyataan itu berubah dari catatan
 * menjadi kekeliruan yang menyesatkan pembaca berikutnya. Yang TIDAK berubah: receipt
 * tetap tak punya `activity_id` (§8.5), jadi kartunya dirakit lewat rantai
 * `activity → quotation → invoice → allocations → receipt`, dan perakitan itu ada di
 * halaman — bukan di komponen ini.
 */
export function ActivityDetailView({
  activity,
  quotationSlot,
  balanceSlot,
  invoiceSlot,
  receiptSlot,
  focSlot,
}: {
  activity: Activity;
  /**
   * Tiga kartu dokumen penjualan. `undefined` = pengguna tak berhak melihat nilai
   * uangnya (`invoice:read`), dan kartunya DIHILANGKAN — bukan dirender kosong. Kartu
   * permanen kosong terbaca rusak sekaligus mengiklankan angka yang bukan haknya
   * (pola `owner/outlets/[id]`).
   */
  quotationSlot?: React.ReactNode;
  /**
   * Retur barang — berdiri TEPAT di antara serah-terima dan tagihan (25 Agu 2026).
   *
   * Urutannya mengikuti kejadiannya: barang keluar, sisanya dihitung dan pulang, lalu yang
   * laku ditagihkan. Ditaruh sesudah tagihan, kartu ini akan terbaca sebagai koreksi atas
   * tagihan yang sudah terbit — padahal justru ia yang MENENTUKAN besarnya.
   */
  balanceSlot?: React.ReactNode;
  invoiceSlot?: React.ReactNode;
  receiptSlot?: React.ReactNode;
  /** Kartu barang gratis — dilayani `activity:read`, izin yang sama dengan halaman. */
  focSlot?: React.ReactNode;
}) {
  const walkIn = activity.kind === "WALK_IN";
  const canceled = activity.status === "CANCELED";
  const closed = activity.serviceType === "CLOSED";
  const duration = activityDurationMinutes(activity);

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-medium">
              <Store aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              {walkIn ? "Penjualan walk-in" : (activity.outletName ?? "Outlet tidak dikenal")}
            </h2>
            <p className="tabular mt-1 text-sm text-muted-foreground">
              {formatDateTime(activity.checkInAt, activity.createdTz)}
              {duration !== null ? ` · ${formatNumber(duration)} menit` : ""}
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "shrink-0 font-medium",
              canceled
                ? "border-danger/30 bg-danger-soft text-danger-strong"
                : closed
                  ? "border-warning-strong/20 bg-warning-soft text-warning-strong"
                  : "border-success-strong/20 bg-success-soft text-success-strong",
            )}
          >
            {canceled
              ? ACTIVITY_STATUS_LABEL.CANCELED
              : activity.status === "STARTED"
                ? ACTIVITY_STATUS_LABEL.STARTED
                : ACTIVITY_SERVICE_LABEL[activity.serviceType]}
          </Badge>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          <Row label="Sales" value={activity.salesUserName ?? "Tidak diketahui"} />
          <Row
            label="Selesai"
            value={
              activity.completedAt
                ? formatDateTime(activity.completedAt, activity.createdTz)
                : "—"
            }
          />
          {activity.checkInLat != null && activity.checkInLng != null ? (
            <Row
              label="Koordinat check-in"
              value={`${activity.checkInLat}, ${activity.checkInLng}`}
              icon={MapPin}
            />
          ) : null}
          <Row label="Foto bukti" value={`${formatNumber(activity.photos?.length ?? 0)} foto`} icon={Camera} />
        </dl>

        {activity.notes?.trim() ? (
          <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
            {activity.notes}
          </p>
        ) : null}

        {canceled && activity.cancelReason ? (
          <p className="mt-3 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger-strong">
            Dibatalkan: {activity.cancelReason}
          </p>
        ) : null}

        {/* Foto DICACAH, tidak dirender: backend belum punya penyimpanan berkas sama
            sekali (T-13), sehingga `photoUrl` menunjuk host yang tak pernah ada.
            Memasangnya sebagai <img> menghasilkan gambar rusak — lebih buruk daripada
            menyebut jumlahnya dengan jujur. */}
        {(activity.photos?.length ?? 0) > 0 ? (
          <p className="mt-2 text-xs text-hint">
            Foto belum bisa ditampilkan — penyimpanan berkas belum tersedia di server.
          </p>
        ) : null}
      </section>

      {quotationSlot}
      {balanceSlot}
      {invoiceSlot}
      {receiptSlot}
      {focSlot}
    </div>
  );
}

function Row({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon?: typeof MapPin;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-muted py-1.5 last:border-b-0 sm:border-b-0">
      <dt className="flex items-center gap-1 text-xs text-hint">
        {Icon ? <Icon aria-hidden className="size-3 shrink-0" /> : null}
        {label}
      </dt>
      <dd className="tabular text-sm">{value}</dd>
    </div>
  );
}
