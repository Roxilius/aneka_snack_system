import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  ActivityListView,
  TripCardSkeleton,
  listTripActivitiesView,
} from "@/features/owner/trips";
import { requirePermissionPage } from "@/features/auth";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";

/**
 * Daftar kunjungan satu trip — UC-O-18(a).
 *
 * Rute BERSARANG di bawah trip (`/owner/trips/[id]/activities`), bukan `/owner/activities`
 * berdiri sendiri: kunjungan selalu milik satu trip, dan endpoint yang melayaninya pun
 * menuntut lingkup (`?tripId=` atau `?outletId=`). Daftar tanpa lingkup akan menjanjikan
 * "seluruh kunjungan" yang tak ada endpointnya — kelas kesalahan yang sama dengan
 * `/owner/invoices` (TECH_DEBT T-4).
 *
 * Dijaga `activity:read` — keluarga tersendiri (V003 §9.10), bukan `dashboard:view_owner`.
 * Rute non-menu, jadi izinnya didaftarkan di `UNLISTED_ROUTE_PERMISSIONS`.
 */
export default async function TripActivitiesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermissionPage(PERMISSIONS.ACTIVITY_READ);
  const { id } = await params;

  return (
    <>
      <PageHeader title="Kunjungan Trip" subtitle="Lini masa kunjungan sales pada trip ini" />
      <div className="flex flex-col gap-4 p-4 lg:p-6">
        <Link
          href={`/owner/trips/${id}`}
          className="flex w-fit items-center gap-1 text-sm font-medium text-primary-strong hover:underline"
        >
          <ChevronLeft className="size-4" />
          Kembali ke detail trip
        </Link>

        <Suspense fallback={<TripCardSkeleton lines={5} />}>
          <ActivitiesData tripId={id} />
        </Suspense>
      </div>
    </>
  );
}

async function ActivitiesData({ tripId }: { tripId: string }) {
  const res = await listTripActivitiesView(tripId);
  if (!res.ok) return <LoadError failure={res} />;
  return <ActivityListView activities={res.data.content} tripId={tripId} />;
}
