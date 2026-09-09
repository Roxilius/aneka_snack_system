import Link from "next/link";
import { ArrowLeft, MapPin, Navigation, NavigationOff, User } from "lucide-react";
import type { TripMonitor } from "@anekasnack/types";
import { formatDateTime } from "@anekasnack/format";
import { AutoRefresh } from "@/shared/ui/auto-refresh";
import { TripStatusBadge } from "@/shared/ui/trip-status-badge";
import { dataAgeSeconds, formatDataAge } from "@/shared/lib/auto-refresh";
import {
  monitorMapPoints,
  monitorPositionState,
  salesMapPoint,
  unmappedOutletCount,
} from "../../selectors";
import { MonitorMapLoader } from "./monitor-map-loader";
import { MonitorActivityFeed } from "./monitor-activity-feed";
import { MonitorDocumentFeed } from "./monitor-document-feed";
import { MonitorKpiRow } from "./monitor-kpi-row";
import { MonitorNote, MonitorNotStarted } from "./monitor-empty";
import { MonitorProgressCard } from "./monitor-progress-card";

/**
 * Pemantauan satu trip (UC-O-18b) — komposer SERVER. Seluruh datanya datang dari satu
 * bundel `getTripMonitorView`, jadi peta, rekap, dan lini masa selalu berasal dari
 * potret waktu yang SAMA.
 *
 * Empat keadaan dibedakan, dan pembedaannya adalah inti use case-nya:
 *
 * 1. **`PLANNED`** — trip belum berangkat: layar MENJELASKAN itu alih-alih memajang peta
 *    kosong (Exception E1), dan penyegaran otomatis dimatikan. Peta kosong yang menyegar
 *    dirinya tiap 30 detik menjanjikan titik yang belum bisa ada.
 * 2. **Berjalan tanpa titik** — peta dibingkai ke outlet rute dan layar MENGAKU posisi
 *    sales belum diketahui.
 * 3. **Titik yang sudah didahului kunjungan lebih baru** — titiknya tetap dipajang, tapi
 *    berlabel bahwa ia BUKAN posisi terkini. Memajangnya sebagai posisi sekarang adalah
 *    persis kegagalan yang UC-O-18 Alt-A larang: pengamat menelepon sales ke outlet yang
 *    sudah lama ditinggalkannya.
 * 4. **`CLOSED`** — mode ringkasan: penyegaran berhenti sendiri dan menyebut sebabnya.
 *
 * Umur data SELALU dihitung terhadap `serverTime` dari respons (`dataAgeSeconds`), tak
 * pernah `Date.now()`. Sales bekerja di daerah tanpa sinyal, jadi yang terlihat di peta
 * memang selalu berumur — dan yang berhak menyatakan berapa umurnya adalah server.
 */
export function LiveMonitorView({
  monitor,
  canReadMoney,
  activitiesHref,
}: {
  monitor: TripMonitor;
  /** `invoice:read` — nilai uang digating TERPISAH dari `trip:read`, sama seperti di
   *  halaman detail trip. Bagian uangnya DIHILANGKAN, bukan dikosongkan: kartu permanen
   *  kosong sekaligus mengiklankan angka yang bukan hak pengguna itu. */
  canReadMoney: boolean;
  /** `null` bila pengguna tak punya `activity:read`. */
  activitiesHref: string | null;
}) {
  const running = monitor.status === "IN_PROGRESS";
  const position = monitorPositionState(monitor);
  const outletPoints = monitorMapPoints(monitor.outlets);
  const salesPoint = salesMapPoint(monitor.lastCheckIn);
  const unmapped = unmappedOutletCount(monitor.outlets);
  const checkInAge = monitor.lastCheckIn
    ? dataAgeSeconds(monitor.serverTime, monitor.lastCheckIn.checkInAt)
    : null;
  // Umur kunjungan terakhir diukur terhadap jam SERVER juga — dua umur di kalimat yang
  // sama harus punya acuan yang sama, kalau tidak selisih keduanya berbohong.
  const lastActivityAge = monitor.summary.lastActivityAt
    ? dataAgeSeconds(monitor.serverTime, monitor.summary.lastActivityAt)
    : null;

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`/owner/trips/${monitor.tripId}`}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Kembali ke detail trip
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-card p-4">
        <div>
          {/*
            Nama yang hilang MENGAKU hilang, bukan dibiarkan kosong. Backend mengirim
            `null` saat akun sales atau rutenya sudah dihapus — trip yang pernah berjalan
            tetap harus bisa dibuka, dan judul kosong di sini terbaca sebagai halaman yang
            gagal dimuat sebagian, padahal seluruh angkanya sah.
          */}
          <h2 className="font-display text-lg font-semibold">
            {monitor.routeName ?? "Rute sudah dihapus"}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <User aria-hidden className="size-4" />
            {monitor.salesName ?? "Akun sales sudah dihapus"}
          </p>
          <p className="tabular mt-1 text-xs text-hint">
            {monitor.actualStartAt
              ? `Berangkat ${formatDateTime(monitor.actualStartAt)}`
              : "Belum berangkat"}
            {monitor.actualEndAt ? ` · Ditutup ${formatDateTime(monitor.actualEndAt)}` : ""}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <TripStatusBadge status={monitor.status} />
          {/* `enabled` dimiliki pemanggil: trip yang belum berangkat maupun yang sudah
              ditutup tak akan berubah, dan penyegaran di atasnya menjanjikan perubahan
              yang mustahil ada. */}
          <AutoRefresh
            enabled={running}
            disabledNote={
              monitor.status === "CLOSED"
                ? "Trip sudah ditutup — data di halaman ini tidak berubah lagi."
                : "Pemantauan otomatis menyala setelah trip berangkat."
            }
          />
        </div>
      </header>

      {monitor.status === "PLANNED" ? (
        <MonitorNotStarted routeOutletCount={monitor.summary.routeOutletCount} />
      ) : (
        <>
          <section aria-label="Peta pemantauan" className="flex flex-col gap-2">
            <PositionNote
              state={position}
              closed={monitor.status === "CLOSED"}
              salesLabel={salesPoint?.label ?? null}
              ageText={formatDataAge(checkInAge)}
              lastActivityAt={monitor.summary.lastActivityAt}
              lastActivityTz={monitor.summary.lastActivityTz}
              lastActivityAgeText={formatDataAge(lastActivityAge)}
              checkInAt={monitor.lastCheckIn?.checkInAt ?? null}
              createdTz={monitor.lastCheckIn?.createdTz ?? null}
            />
            {/* Tinggi WAJIB ada di className: leaflet mengukur wadahnya, dan peta tanpa
                tinggi eksplisit runtuh jadi 0px tanpa satu pun pesan galat. */}
            <MonitorMapLoader
              outlets={outletPoints}
              salesPosition={salesPoint}
              className="h-[28rem] w-full"
            />
            {unmapped > 0 ? (
              <p className="text-[0.7rem] text-hint">
                {unmapped} outlet rute belum punya koordinat, jadi tidak muncul di peta.
                Kunjungannya tetap terhitung pada kemajuan rute di bawah.
              </p>
            ) : null}
          </section>

          <MonitorProgressCard summary={monitor.summary} />

          {canReadMoney ? <MonitorKpiRow summary={monitor.summary} /> : null}

          <div className="grid gap-4 xl:grid-cols-2">
            <MonitorActivityFeed
              activities={monitor.activities}
              serverTime={monitor.serverTime}
              activitiesHref={activitiesHref}
            />
            {canReadMoney ? <MonitorDocumentFeed documents={monitor.documents} /> : null}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Kalimat yang menerangkan APA yang sedang dipajang peta.
 *
 * Ia dirender di ATAS peta, bukan di bawahnya: keterangan yang menyusul gambar dibaca
 * sesudah pembacanya terlanjur menyimpulkan sesuatu dari titik yang dilihatnya.
 */
function PositionNote({
  state,
  closed,
  salesLabel,
  ageText,
  lastActivityAt,
  lastActivityTz,
  lastActivityAgeText,
  checkInAt,
  createdTz,
}: {
  state: ReturnType<typeof monitorPositionState>;
  closed: boolean;
  salesLabel: string | null;
  ageText: string;
  lastActivityAt: string | null;
  lastActivityTz: string | null;
  lastActivityAgeText: string;
  checkInAt: string | null;
  createdTz: string | null;
}) {
  if (state === "unknown") {
    return (
      <MonitorNote>
        <strong className="font-medium text-foreground">Posisi sales belum diketahui.</strong>{" "}
        Belum ada satu pun check-in berkoordinat pada trip ini — perangkat lapangan
        mungkin belum tersinkron, atau GPS-nya gagal terkunci. Peta di bawah dibingkai ke
        outlet rute, bukan ke posisi sales.
      </MonitorNote>
    );
  }

  if (state === "outdated") {
    return (
      <MonitorNote>
        <strong className="font-medium text-foreground">
          Titik di peta bukan posisi terbaru sales.
        </strong>{" "}
        Kunjungan terakhir tercatat{" "}
        {/* Zona waktunya MILIK kunjungan itu sendiri (`summary.lastActivityTz`), bukan
            pinjaman dari `lastCheckIn.createdTz`: satu trip bisa menyeberang pulau, dan
            meminjam zona yang bukan miliknya persis kekeliruan yang field ini ada untuk
            mencegahnya. Keduanya hidup-mati bersama di kontrak; penjagaan gabungan di
            sini hanya untuk menyempitkan tipe, tanpa `!`. */}
        {lastActivityAt && lastActivityTz ? (
          <>
            {formatDateTime(lastActivityAt, lastActivityTz)} ({lastActivityAgeText})
          </>
        ) : (
          "lebih baru"
        )}
        , tapi tanpa koordinat — perangkat kemungkinan gagal mengunci GPS di sana
        (kunjungannya tetap sah). Titik yang dipajang berasal dari check-in{" "}
        {checkInAt && createdTz ? formatDateTime(checkInAt, createdTz) : "sebelumnya"} (
        {ageText}) di {salesLabel ?? "lokasi tak bernama"}, dan sales sudah berpindah
        sesudah itu.
      </MonitorNote>
    );
  }

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      {closed ? (
        <NavigationOff aria-hidden className="size-3.5 shrink-0" />
      ) : (
        <Navigation aria-hidden className="size-3.5 shrink-0 text-primary" />
      )}
      <span>
        {closed ? "Titik terakhir sebelum trip ditutup" : "Posisi terakhir yang diketahui"}:
      </span>
      <span className="inline-flex items-center gap-1 font-medium text-foreground">
        <MapPin aria-hidden className="size-3.5" />
        {salesLabel}
      </span>
      <span className="tabular text-hint">
        · direkam {checkInAt && createdTz ? formatDateTime(checkInAt, createdTz) : "—"} ({ageText})
      </span>
    </p>
  );
}
