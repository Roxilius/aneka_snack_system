import type { TripStatus } from "@anekasnack/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/shared/lib/cn";
import { TRIP_STATUS_LABEL } from "@/shared/lib/trip-params";

/**
 * Badge status trip — dipakai daftar owner, daftar gudang, dan header detail.
 *
 * Warnanya BUKAN dekorasi: `IN_PROGRESS` memakai warna aksi karena itulah satu-satunya
 * status yang menuntut sesuatu dari owner (menutup trip), sedangkan `CLOSED` diredam
 * agar deretan trip lama tidak menarik perhatian dari yang sedang berjalan.
 *
 * Ditaruh di `shared/ui` karena DUA layar memakainya (daftar owner & daftar gudang),
 * dan `features/*` dilarang saling impor. Ia hanya bergantung pada tipe BASE
 * `@anekasnack/types` — tidak ada pengetahuan tentang fitur mana pun.
 *
 * Server Component — tidak ada state, jadi tak perlu ikut ke bundel klien.
 */
const TONE: Record<TripStatus, string> = {
  PLANNED: "border-border bg-muted text-muted-foreground",
  IN_PROGRESS: "border-primary/20 bg-primary-soft text-primary-strong",
  CLOSED: "border-border bg-card text-muted-foreground",
};

export function TripStatusBadge({ status, className }: { status: TripStatus; className?: string }) {
  return (
    <Badge variant="outline" className={cn("font-medium", TONE[status], className)}>
      {TRIP_STATUS_LABEL[status]}
    </Badge>
  );
}
