import Link from "next/link";
import { ChevronRight, Route } from "lucide-react";
import type { Activity } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { cn } from "@/shared/lib/cn";
import {
  ACTIVITY_SERVICE_LABEL,
  ACTIVITY_STATUS_LABEL,
  activityDurationMinutes,
  sortActivitiesByOldest,
  summarizeActivities,
} from "../../selectors";

/**
 * Halaman DAFTAR kunjungan satu trip — UC-O-18(a).
 *
 * Baris ADALAH tautan ke detailnya (pola `owner/pricing` & `owner/routes`, berbeda dari
 * `owner/outlets` yang detailnya cuma panel yang sama diperbesar): detail kunjungan punya
 * isi sendiri — dokumen yang lahir darinya, foto, catatan — bukan pengulangan baris ini.
 *
 * Urutan TERLAMA dulu, sama dengan kartu di halaman trip: yang dibaca adalah PERJALANAN.
 */
export function ActivityListView({
  activities,
  tripId,
}: {
  activities: Activity[];
  tripId: string;
}) {
  const summary = summarizeActivities(activities);

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Outlet dilayani" value={summary.outletsServed} />
        <SummaryCard label="Outlet tutup" value={summary.outletsClosed} />
        <SummaryCard label="Walk-in" value={summary.walkIns} />
        <SummaryCard label="Dibatalkan" value={summary.canceled} />
      </dl>

      {activities.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
          <Route aria-hidden className="size-8 text-muted-foreground" />
          <div>
            <p className="font-medium">Belum ada kunjungan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Kunjungan lahir saat sales melakukan check-in dari aplikasi lapangan.
            </p>
          </div>
        </div>
      ) : (
        <ol className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
          {sortActivitiesByOldest(activities).map((activity, index) => (
            <ActivityListRow
              key={activity.id}
              activity={activity}
              order={index + 1}
              tripId={tripId}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <dt className="text-[0.7rem] text-hint">{label}</dt>
      <dd className="tabular mt-0.5 text-xl font-medium leading-tight">
        {formatNumber(value)}
      </dd>
    </div>
  );
}

function ActivityListRow({
  activity,
  order,
  tripId,
}: {
  activity: Activity;
  order: number;
  tripId: string;
}) {
  const walkIn = activity.kind === "WALK_IN";
  const canceled = activity.status === "CANCELED";
  const closed = activity.serviceType === "CLOSED";
  const duration = activityDurationMinutes(activity);

  return (
    <li className="border-b border-muted last:border-b-0">
      <Link
        href={`/owner/trips/${tripId}/activities/${activity.id}`}
        className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
      >
        <span
          className={cn(
            "tabular grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
            canceled && "bg-muted text-muted-foreground line-through",
            !canceled && closed && "bg-warning-soft text-warning-strong",
            !canceled && !closed && walkIn && "bg-info-soft text-info-strong",
            !canceled && !closed && !walkIn && "bg-primary-soft text-primary-strong",
          )}
        >
          {order}
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2 text-[0.9rem] font-medium">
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
          <p className="tabular mt-0.5 truncate text-xs text-muted-foreground">
            {formatDateTime(activity.checkInAt, activity.createdTz)}
            {duration !== null ? ` · ${formatNumber(duration)} menit` : ""}
            {activity.salesUserName ? ` · ${activity.salesUserName}` : ""}
          </p>
        </div>

        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
