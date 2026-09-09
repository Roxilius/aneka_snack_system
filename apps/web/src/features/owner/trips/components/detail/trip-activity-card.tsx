import Link from "next/link";
import {
  Camera,
  ChevronRight,
  CircleDot,
  MapPin,
  Route,
  ShoppingBag,
  Store,
  XCircle,
} from "lucide-react";
import type { Activity } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { cn } from "@/shared/lib/cn";
import {
  ACTIVITY_SERVICE_LABEL,
  activityDurationMinutes,
  ACTIVITY_STATUS_LABEL,
  activitiesNewestFirst,
  summarizeActivities,
} from "../../selectors";

/**
 * Baris yang ditampilkan di KARTU. Sisanya ada di halaman daftarnya.
 *
 * Lima, bukan semua: satu trip 14 hari menyusuri belasan outlet, dan kartu setinggi itu
 * mendorong biaya, titipan, dan cargo keluar dari layar pertama — sekaligus mengulang
 * halaman daftar yang isinya persis sama.
 */
const CARD_ROW_LIMIT = 5;

/**
 * Lini masa KUNJUNGAN satu trip — UC-O-18(a). Baca-saja.
 *
 * Menjawab "sales sudah sampai mana" tanpa menelepon. Ini SEPARUH dari UC-O-18: bagian
 * yang butuh posisi GPS di peta dan penyegaran berkala menunggu
 * `GET /trips/{id}/live-monitor` yang belum ada (TECH_DEBT T-12). Memisahkannya
 * disengaja — menahan bagian yang sudah siap demi bagian yang belum punya endpoint
 * berarti owner tetap tidak punya apa-apa.
 *
 * **Urutan TERLAMA dulu**, berbeda dari kartu biaya & mutasi. Yang dibaca di sini adalah
 * perjalanan: outlet mana lebih dulu, mana yang belum tersentuh. Terbaru-dulu membuat
 * rutenya terbaca mundur.
 *
 * Koordinat check-in DIPAJANG sebagai angka, bukan peta: peta menuntut pustaka dan kunci
 * layanan yang belum ada di proyek ini, sedangkan angkanya sudah cukup untuk dicocokkan
 * ke alamat outlet bila ada yang meragukan. Baris tanpa koordinat tidak menampilkan apa
 * pun — kunjungan lama memang bisa tak ber-GPS.
 */
export function TripActivityCard({
  activities,
  tripId,
}: {
  activities: Activity[] | null;
  tripId: string;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Route aria-hidden className="size-4 text-muted-foreground" />
          Lini masa kunjungan
        </h2>
        <div className="flex items-center gap-3">
          <span className="tabular text-sm text-muted-foreground">
            {activities ? `${formatNumber(activities.length)} kunjungan` : "—"}
          </span>
          {/* Kartu ini RINGKASAN; dokumen yang lahir tiap kunjungan ada di halamannya
              sendiri. Menaruh quotation & invoice di sini berarti satu permintaan per
              baris pada halaman yang sudah merakit enam sumber. */}
          <Link
            href={`/owner/trips/${tripId}/activities`}
            className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
          >
            Buka daftar
            <ChevronRight className="size-3.5" />
          </Link>
        </div>
      </header>

      {!activities ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Lini masa kunjungan gagal dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      ) : activities.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Belum ada kunjungan tercatat pada trip ini. Kunjungan lahir saat sales melakukan
          check-in dari aplikasi lapangan.
        </p>
      ) : (
        <>
          <ActivitySummaryRow activities={activities} />
          <ol className="flex flex-col">
            {/* Lima yang TERBARU, bukan lima yang pertama: kartu ringkas ini menjawab
                "sampai mana trip ini sekarang", dan sejak urutannya terbaru-dulu
                pemotongannya ikut memilih ujung yang benar dengan sendirinya. */}
            {activitiesNewestFirst(activities)
              .slice(0, CARD_ROW_LIMIT)
              .map(({ activity, order }, index, shown) => (
                <ActivityRow
                  key={activity.id}
                  activity={activity}
                  order={order}
                  last={index === shown.length - 1}
                />
              ))}
          </ol>
          {/* Sisanya TIDAK dipotong diam-diam: jumlahnya disebut, dan tautannya menunjuk
              ke halaman yang memuat semuanya. Kartu yang berhenti di baris kelima tanpa
              keterangan terbaca sebagai "trip ini hanya mengunjungi lima outlet". */}
          {activities.length > CARD_ROW_LIMIT ? (
            <Link
              href={`/owner/trips/${tripId}/activities`}
              className="flex items-center justify-center gap-1 border-t border-muted px-4 py-2.5 text-xs font-medium text-primary-strong hover:underline"
            >
              Lihat {formatNumber(activities.length - CARD_ROW_LIMIT)} kunjungan lainnya
              <ChevronRight className="size-3.5" />
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

/**
 * Ringkasan di atas daftar.
 *
 * **"Outlet dilayani" dihitung DISTINCT**, bukan mencacah baris: satu outlet boleh punya
 * beberapa kunjungan dalam satu trip (tutup saat pergi, buka saat pulang), sehingga
 * mencacah baris melaporkan lebih banyak outlet daripada yang benar-benar dilayani.
 */
function ActivitySummaryRow({ activities }: { activities: Activity[] }) {
  const summary = summarizeActivities(activities);

  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-muted px-4 py-3 sm:grid-cols-4">
      <Stat label="Outlet dilayani" value={summary.outletsServed} icon={Store} />
      <Stat label="Outlet tutup" value={summary.outletsClosed} icon={XCircle} />
      <Stat label="Walk-in" value={summary.walkIns} icon={ShoppingBag} />
      <Stat
        label={summary.inProgress > 0 ? "Sedang dikunjungi" : "Dibatalkan"}
        value={summary.inProgress > 0 ? summary.inProgress : summary.canceled}
        icon={CircleDot}
      />
    </dl>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Store;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="flex items-center gap-1 text-[0.7rem] text-hint">
        <Icon aria-hidden className="size-3 shrink-0" />
        {label}
      </dt>
      <dd className="tabular text-lg font-medium leading-tight">{formatNumber(value)}</dd>
    </div>
  );
}

function ActivityRow({
  activity,
  order,
  last,
}: {
  activity: Activity;
  order: number;
  last: boolean;
}) {
  const walkIn = activity.kind === "WALK_IN";
  const canceled = activity.status === "CANCELED";
  const closed = activity.serviceType === "CLOSED";
  const duration = activityDurationMinutes(activity);
  const photoCount = activity.photos?.length ?? 0;

  return (
    <li className="flex gap-3 px-4 py-3">
      {/* Rel lini masa: titik + garis penghubung. Garisnya dihilangkan pada baris
          terakhir supaya tidak menggantung ke bawah tanpa tujuan. */}
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "tabular grid size-6 shrink-0 place-items-center rounded-full text-[0.65rem] font-semibold",
            canceled && "bg-muted text-muted-foreground line-through",
            !canceled && closed && "bg-warning-soft text-warning-strong",
            !canceled && !closed && walkIn && "bg-info-soft text-info-strong",
            !canceled && !closed && !walkIn && "bg-primary-soft text-primary-strong",
          )}
        >
          {order}
        </span>
        {!last ? <span className="mt-1 w-px flex-1 bg-border" /> : null}
      </div>

      <div className="min-w-0 flex-1 pb-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[0.85rem] font-medium">
          {/* Walk-in memang tak punya outlet (`outlet_id IS NULL`) — dilabeli, bukan
              ditampilkan sebagai nama kosong. */}
          {walkIn ? "Penjualan walk-in" : (activity.outletName ?? "Outlet tidak dikenal")}
          <span
            className={cn(
              "text-[0.7rem] font-normal",
              canceled ? "text-danger-strong" : closed ? "text-warning-strong" : "text-hint",
            )}
          >
            {canceled
              ? ACTIVITY_STATUS_LABEL.CANCELED
              : activity.status === "STARTED"
                ? ACTIVITY_STATUS_LABEL.STARTED
                : ACTIVITY_SERVICE_LABEL[activity.serviceType]}
          </span>
        </p>

        <p className="tabular mt-0.5 text-xs text-muted-foreground">
          {formatDateTime(activity.checkInAt, activity.createdTz)}
          {duration !== null ? ` · ${formatNumber(duration)} menit` : ""}
          {activity.salesUserName ? ` · ${activity.salesUserName}` : ""}
        </p>

        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.7rem] text-hint">
          {activity.checkInLat != null && activity.checkInLng != null ? (
            <span className="tabular flex items-center gap-1">
              <MapPin aria-hidden className="size-3 shrink-0" />
              {activity.checkInLat}, {activity.checkInLng}
            </span>
          ) : null}
          {/* Foto dicacah, TIDAK dirender. Backend belum punya penyimpanan berkas sama
              sekali (TECH_DEBT T-13), jadi `photoUrl` seed menunjuk host yang tak pernah
              ada — memasangnya sebagai <img> menghasilkan gambar rusak di setiap baris,
              yang lebih buruk daripada menyebut jumlahnya dengan jujur. */}
          {photoCount > 0 ? (
            <span className="tabular flex items-center gap-1">
              <Camera aria-hidden className="size-3 shrink-0" />
              {formatNumber(photoCount)} foto
            </span>
          ) : null}
        </p>

        {/* Catatan sales — satu-satunya keterangan tentang APA yang terjadi di dalam
            outlet. Tanpa modul penjualan (T-2), ia juga satu-satunya petunjuk kunjungan
            itu menghasilkan apa. */}
        {activity.notes?.trim() ? (
          <p className="mt-1 text-xs text-muted-foreground">{activity.notes}</p>
        ) : null}

        {/* Alasan batal wajib diisi saat membatalkan; menampilkannya adalah satu-satunya
            cara owner tahu kenapa kunjungan itu hilang dari hitungan. */}
        {canceled && activity.cancelReason ? (
          <p className="mt-1 rounded bg-muted px-2 py-1 text-[0.7rem] text-muted-foreground">
            {activity.cancelReason}
          </p>
        ) : null}
      </div>
    </li>
  );
}
