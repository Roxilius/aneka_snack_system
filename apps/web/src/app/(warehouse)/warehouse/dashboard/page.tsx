import { Suspense } from "react";
import type { User } from "@anekasnack/types";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  WarehouseDashboardSkeleton,
  WarehouseDashboardView,
  WarehouseQueueBanner,
  getWarehouseDashboardView,
  type QueueCount,
} from "@/features/warehouse/dashboard";
import { countPendingTopupsView } from "@/features/warehouse/topup";
import { countTripsToLoadView } from "@/features/warehouse/trips";
import { getSessionUser } from "@/features/auth";
import type { ApiResult } from "@/server/server-client";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";

/**
 * Dashboard gudang (§14.2).
 *
 * **Tanpa guard per-halaman**: izinnya (`dashboard:view_warehouse`) sudah dijaga layout
 * `(warehouse)`, jadi memanggilnya lagi hanya mengulang. `getSessionUser()` dipakai
 * bukan untuk menjaga, melainkan untuk memutuskan baris antrean mana yang boleh
 * DIMINTA — meminta data yang pasti ditolak 403 hanya menghasilkan banner gagal-muat
 * atas pekerjaan yang memang bukan urusan pengguna itu.
 *
 * **Tiga fitur dirakit DI SINI**, bukan saling impor: `features/*` dilarang mengimpor
 * `features/*` (ditegakkan `apps/web/eslint.config.mjs`), jadi lapisan `app` yang
 * menyatukan dashboard, kotak masuk top-up, dan daftar trip — pola yang sama dengan
 * `AppShell logoutSlot` dan `NotificationSlot`.
 *
 * **Dua Suspense terpisah** supaya keduanya tidak saling menahan: banner antrean memanggil
 * dua endpoint yang sama sekali berbeda dari ringkasan stok, dan yang satu lambat tidak
 * boleh menunda yang lain. Kegagalannya pun tidak menular — banner yang gagal tidak
 * menjatuhkan dashboard.
 *
 * **Tanpa route mock** (keputusan 13 Agu 2026): dengan `API_BASE_URL` kosong layar ini
 * merender keadaan gagal-muat, sebab tidak ada `src/app/api/dashboard/warehouse`.
 */
export default async function WarehouseDashboardPage() {
  const user = await getSessionUser();

  return (
    <>
      <PageHeader title="Dashboard Gudang" subtitle="Keadaan stok dan pekerjaan hari ini" />

      <div className="flex flex-col gap-4 p-4 lg:p-6">
        <Suspense fallback={null}>
          <QueueData user={user} />
        </Suspense>

        <Suspense fallback={<WarehouseDashboardSkeleton />}>
          <DashboardData />
        </Suspense>
      </div>
    </>
  );
}

async function DashboardData() {
  const result = await getWarehouseDashboardView();
  return result.ok ? (
    <WarehouseDashboardView data={result.data} />
  ) : (
    <LoadError failure={result} />
  );
}

/**
 * Antrean pekerjaan. Dua permintaan dijalankan BERSAMAAN — keduanya tidak saling
 * bergantung, dan menunggu berurutan menggandakan waktu tampil banner tanpa alasan.
 *
 * Pemetaan hasilnya sengaja tiga keadaan (lihat `QueueCount`): `undefined` bila tidak
 * berhak (baris dihilangkan), `null` bila gagal dimuat (baris tetap tampil dan MENGAKU
 * tidak tahu), angka bila berhasil.
 *
 * Skeleton-nya `null`, bukan balok: banner ini sering memang tidak muncul sama sekali
 * (tidak ada pekerjaan), jadi balok yang berkedip lalu hilang justru memberi kesan ada
 * sesuatu yang gagal dimuat.
 */
async function QueueData({ user }: { user: User | null }) {
  const [topups, trips] = await Promise.all([
    hasPermission(user, PERMISSIONS.TOPUP_READ) ? countPendingTopupsView() : null,
    hasPermission(user, PERMISSIONS.TRIP_READ) ? countTripsToLoadView() : null,
  ]);

  return (
    <WarehouseQueueBanner
      pendingTopups={asQueueCount(topups)}
      tripsToLoad={asQueueCount(trips)}
    />
  );
}

/** Masukan `null` = tidak berhak → `undefined`; permintaan gagal → `null`. */
function asQueueCount(result: ApiResult<number> | null): QueueCount {
  if (result === null) return undefined;
  return result.ok ? result.data : null;
}
