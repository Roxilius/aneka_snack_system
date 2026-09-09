import { Suspense } from "react";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import {
  AuditLogFilters,
  AuditLogsSkeleton,
  AuditLogsView,
  parseAuditLogQuery,
  type AuditLogQuery,
} from "@/features/owner/audit-logs";
import { listAuditLogsView } from "@/features/owner/audit-logs/api/views";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Audit Log viewer (UC-O-24, FR-AUDIT-02/03).
 *
 * Bar filter berdiri DI LUAR Suspense: ia tidak menunggu data, dan menempatkannya di
 * dalam membuat seluruh saringan berkedip hilang setiap kali salah satunya diubah —
 * termasuk yang baru saja disentuh pengguna.
 */
export default async function OwnerAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePermissionPage(permissionForRoute("/owner/audit-logs"));
  const sp = await searchParams;
  const query = parseAuditLogQuery(sp);

  return (
    <>
      <PageHeader
        title="Audit Log"
        subtitle="Siapa mengubah apa, dan kapan"
        notificationSlot={<NotificationSlot />}
      />

      <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:p-6">
        <AuditLogFilters query={query} />

        {/* Seluruh filter ikut kunci: tanpa itu Next menahan tampilan LAMA saat
            saringan berpindah, dan daftar audit yang basi terbaca sebagai hasil. */}
        <Suspense
          key={`${query.entityType}|${query.action}|${query.userId}|${query.dateFrom}|${query.dateTo}|${query.page}`}
          fallback={<AuditLogsSkeleton />}
        >
          <AuditLogsData query={query} />
        </Suspense>
      </div>
    </>
  );
}

async function AuditLogsData({ query }: { query: AuditLogQuery }) {
  const page = await listAuditLogsView(query);
  if (!page.ok) return <LoadError failure={page} />;
  return <AuditLogsView page={page.data} query={query} />;
}
