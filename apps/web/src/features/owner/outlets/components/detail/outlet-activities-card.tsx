import { Camera } from "lucide-react";
import type { Activity, ActivityStatus, PageMetadata } from "@anekasnack/types";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Riwayat kunjungan sales ke outlet ini.
 *
 * Kunjungan DIBATALKAN ikut ditampilkan — sales datang tapi toko tutup adalah kejadian
 * lapangan yang justru perlu dilihat owner, bukan baris rusak yang pantas disembunyikan.
 * Yang membedakannya cukup badge + alasannya.
 *
 * Foto diringkas jadi hitungan, bukan digelar sebagai galeri: kartunya ringkasan, dan
 * memuat gambar penuh di sini menahan seluruh halaman demi bukti yang jarang dibuka.
 */
export function OutletActivitiesCard({
  activities,
  metadata,
}: {
  activities: Activity[];
  metadata: PageMetadata;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between gap-2">
        <CardTitle>Riwayat Kunjungan</CardTitle>
        <span className="text-xs text-hint">dari aktivitas sales</span>
      </CardHeader>

      <CardContent className="space-y-3">
        {activities.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Outlet ini belum pernah dikunjungi.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {activities.map((activity) => {
                const fotoCount = activity.photos?.length ?? 0;
                return (
                  <li
                    key={activity.id}
                    className="flex items-start justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="tabular truncate text-sm">
                        {formatDateTime(activity.checkInAt, activity.createdTz)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {activity.salesUserName ?? "Sales tak dikenali"}
                        {activity.notes?.trim() ? ` · ${activity.notes}` : ""}
                        {activity.status === "CANCELED" && activity.cancelReason?.trim()
                          ? ` · ${activity.cancelReason}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {fotoCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Camera aria-hidden className="size-3.5" />
                          <span className="tabular">{formatNumber(fotoCount)}</span>
                        </span>
                      ) : null}
                      <StatusBadge status={activity.status} />
                    </div>
                  </li>
                );
              })}
            </ul>

            {metadata.totalElements > activities.length ? (
              <p className="text-xs text-hint">
                Menampilkan {formatNumber(activities.length)} dari{" "}
                <span className="tabular">{formatNumber(metadata.totalElements)}</span> kunjungan.
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}

const STATUS_LABEL: Record<ActivityStatus, string> = {
  STARTED: "Berlangsung",
  COMPLETED: "Selesai",
  CANCELED: "Dibatalkan",
};

const STATUS_VARIANT = {
  STARTED: "warning",
  COMPLETED: "success",
  CANCELED: "muted",
} as const;

function StatusBadge({ status }: { status: ActivityStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}
