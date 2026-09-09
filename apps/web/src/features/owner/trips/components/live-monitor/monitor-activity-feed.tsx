import Link from "next/link";
import { Camera, ChevronRight, MapPin, Navigation, NavigationOff } from "lucide-react";
import type { MonitorActivity } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { cn } from "@/shared/lib/cn";
import { dataAgeSeconds, formatDataAge } from "@/shared/lib/auto-refresh";
import {
  ACTIVITY_SERVICE_LABEL,
  ACTIVITY_STATUS_LABEL,
  sortMonitorActivitiesByNewest,
} from "../../selectors";

/**
 * Baris yang dipajang di layar pemantauan. Sisanya ada di daftar kunjungan.
 *
 * Dua belas: cukup untuk menutupi sehari penuh kerja lapangan, tapi tidak sepanjang trip
 * 14 hari yang akan mendorong peta dan rekap uang keluar dari layar pertama pada halaman
 * yang menyegar dirinya tiap 30 detik.
 */
const FEED_ROW_LIMIT = 12;

/**
 * Lini masa kunjungan pada layar pemantauan — TERBARU dulu.
 *
 * Arah yang SAMA dengan kartu & daftar kunjungan di halaman detail sejak 2 Sep 2026 —
 * yang dicari di layar ini adalah "sales barusan di mana", dan jawabannya tak boleh
 * berada di dasar daftar yang harus digulir ulang setiap kali halaman menyegar dirinya.
 *
 * Bedanya dengan halaman detail hanya penomoran: di sana tiap baris membawa nomor
 * perhentian KRONOLOGIS (`activitiesNewestFirst`), di sini tidak — "sudah sampai mana"
 * sudah dijawab pecahan outlet di kartu progres, dan nomor kedua yang mengukur hal yang
 * sama hanya bisa berselisih dengannya.
 *
 * Umur tiap baris dihitung terhadap `serverTime` DARI RESPONS, bukan `Date.now()`: jam
 * browser bisa meleset berjam-jam, dan yang dilaporkannya bukan "jam saya salah"
 * melainkan "sales baru saja check-in" pada trip yang diam sejak pagi.
 */
export function MonitorActivityFeed({
  activities,
  serverTime,
  activitiesHref,
}: {
  activities: MonitorActivity[];
  serverTime: string;
  /** Tautan ke daftar kunjungan penuh. `null` bila pengguna tak punya `activity:read` —
   *  tautan yang pasti berakhir di `/403` bukan tautan yang layak ditawarkan. */
  activitiesHref: string | null;
}) {
  const sorted = sortMonitorActivitiesByNewest(activities);
  const shown = sorted.slice(0, FEED_ROW_LIMIT);
  const hidden = sorted.length - shown.length;

  return (
    <section className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="font-medium">Kunjungan terbaru</h2>
        <span className="tabular text-sm text-muted-foreground">
          {formatNumber(activities.length)} tercatat
        </span>
      </header>

      {shown.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Sales belum melakukan check-in di satu outlet pun sejak trip ini berjalan.
          Kunjungan muncul di sini begitu perangkat lapangan tersinkron.
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-muted">
          {shown.map((activity) => (
            <FeedRow key={activity.id} activity={activity} serverTime={serverTime} />
          ))}
        </ol>
      )}

      {/* Pemotongan TIDAK dilakukan diam-diam: jumlah yang disembunyikan disebut, sebab
          daftar yang berhenti di baris kedua belas terbaca sebagai trip yang hanya
          mengunjungi dua belas outlet. */}
      {hidden > 0 ? (
        activitiesHref ? (
          <Link
            href={activitiesHref}
            className="flex items-center justify-center gap-1 border-t border-muted px-4 py-2.5 text-xs font-medium text-primary-strong hover:underline"
          >
            Lihat {formatNumber(hidden)} kunjungan lainnya
            <ChevronRight className="size-3.5" />
          </Link>
        ) : (
          <p className="border-t border-muted px-4 py-2.5 text-center text-xs text-hint">
            {formatNumber(hidden)} kunjungan lainnya tidak ditampilkan di sini.
          </p>
        )
      ) : null}
    </section>
  );
}

function FeedRow({ activity, serverTime }: { activity: MonitorActivity; serverTime: string }) {
  const walkIn = activity.kind === "WALK_IN";
  const canceled = activity.status === "CANCELED";
  const closed = activity.serviceType === "CLOSED";
  const running = activity.status === "STARTED";
  const hasPosition = activity.latitude !== null && activity.longitude !== null;
  const age = dataAgeSeconds(serverTime, activity.checkInAt);

  return (
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[0.85rem] font-medium">
          {/* Walk-in memang tak menunjuk outlet mana pun — dilabeli apa adanya, bukan
              dipajang sebagai nama kosong yang terbaca seperti data hilang. */}
          {walkIn ? "Penjualan walk-in" : (activity.outletName ?? "Outlet tidak dikenal")}
          <span
            className={cn(
              "text-[0.7rem] font-normal",
              canceled
                ? "text-danger-strong"
                : running
                  ? "text-primary-strong"
                  : closed
                    ? "text-warning-strong"
                    : "text-hint",
            )}
          >
            {canceled
              ? ACTIVITY_STATUS_LABEL.CANCELED
              : running
                ? ACTIVITY_STATUS_LABEL.STARTED
                : ACTIVITY_SERVICE_LABEL[activity.serviceType]}
          </span>
        </p>

        <p className="tabular mt-0.5 text-xs text-muted-foreground">
          {formatDateTime(activity.checkInAt, activity.createdTz)} · {formatDataAge(age)}
        </p>

        {/* Foto DICACAH, tidak dirender — batas yang ditetapkan spek (E2), dan DTO-nya
            memang tak membawa satu pun URL. Nol TIDAK dirender sama sekali: penanda
            "0 foto" di setiap baris hanya menambah derau pada daftar yang digulir tiap
            30 detik, dan yang dicari pengamat justru baris yang PUNYA bukti. Aturan yang
            sama dipakai kartu kunjungan di halaman detail. */}
        {activity.photoCount > 0 ? (
          <p className="tabular mt-0.5 flex items-center gap-1 text-[0.7rem] text-hint">
            <Camera aria-hidden className="size-3 shrink-0" />
            {formatNumber(activity.photoCount)} foto bukti
          </p>
        ) : null}

        <p className="mt-0.5 flex items-center gap-1 text-[0.7rem] text-hint">
          {hasPosition ? (
            <>
              <MapPin aria-hidden className="size-3 shrink-0" />
              <span className="tabular">
                {activity.latitude}, {activity.longitude}
              </span>
            </>
          ) : (
            <>
              {/* SATU sebab, dan bukan walk-in: perangkat boleh gagal mengunci GPS dalam
                  10 detik yang disediakan (R-06), dan kunjungannya tetap sah dicatat.
                  Penjualan walk-in TETAP membawa koordinat seperti kunjungan lain. */}
              <NavigationOff aria-hidden className="size-3 shrink-0" />
              Titik GPS tidak terkunci saat check-in — kunjungannya tetap tercatat
            </>
          )}
        </p>
      </div>

      {running ? (
        <span className="flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[0.7rem] font-medium text-primary-strong">
          <Navigation aria-hidden className="size-3" />
          Sedang di lokasi
        </span>
      ) : null}
    </li>
  );
}
