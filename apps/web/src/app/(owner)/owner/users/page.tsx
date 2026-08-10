import { Suspense } from "react";
import { PERMISSIONS } from "@anekasnack/constants";
import {
  UsersSkeleton,
  UsersView,
  listUsersView,
  parseUserPanel,
  parseUserQuery,
  type UserPanel,
  type UserQuery,
} from "@/features/owner/users";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Daftar pengguna (FR-USERS · §4.1). URL-first: `searchParams` = Promise (Next 16, di-await).
 *
 * Layar ini satu-satunya jalan menambah staf: instalasi baru hanya punya 3 user seed, dan
 * seluruh gating aplikasi bergantung pada `role` milik user. Yang membedakannya dari layar
 * master data lain: sebagian aksinya menyentuh AKUN ORANG — mengganti password memutus
 * sesi yang sedang berjalan, dan menghapus membakar alamat emailnya selamanya. Karena itu
 * ketiganya punya dialog konsekuensi sendiri dan tidak menumpang form Ubah.
 *
 * Tidak ada `/owner/users/[id]`: seluruh data pengguna muat di panel, dan tak ada agregat
 * miliknya yang bisa ditampilkan — invoice & kunjungan tercatat atas nama outlet dan trip.
 */
export default async function OwnerUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  /**
   * Izin diturunkan dari `nav-config`, bukan menyebut `PERMISSIONS.*` literal: dua sumber
   * kebenaran membuat menu & akses bisa menyimpang diam-diam.
   */
  const user = await requirePermissionPage(permissionForRoute("/owner/users"));

  const sp = await searchParams;
  const query = parseUserQuery(sp);
  const panel = parseUserPanel(sp);

  /**
   * `user:manage` adalah SATU izin untuk seluruh §4.1–4.2 (tak ada keluarga
   * create/update/delete terpisah seperti outlet), jadi gerbangnya cuma satu. Ia
   * dihitung ulang di sini — bukan diasumsikan dari guard halaman — supaya delegasi
   * lewat `role_permissions` tetap terbaca apa adanya.
   *
   * Gate ini UX, bukan keamanan: otorisasi tetap di backend.
   */
  const permissions = { canManage: hasPermission(user, PERMISSIONS.USER_MANAGE) };

  return (
    <>
      <PageHeader
        title="Pengguna"
        subtitle="Akun staf, peran, dan aksesnya"
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        {/*
          `key` berisi seluruh query supaya kerangka muncul di SETIAP perubahan filter.
          Keadaan panel sengaja TIDAK ikut: membuka panel tak boleh memuat ulang daftar.
        */}
        <Suspense key={`${query.search}|${query.roleName}|${query.page}`} fallback={<UsersSkeleton />}>
          <UsersData
            query={query}
            panel={panel}
            permissions={permissions}
            currentUserId={user.id}
          />
        </Suspense>
      </div>
    </>
  );
}

async function UsersData({
  query,
  panel,
  permissions,
  currentUserId,
}: {
  query: UserQuery;
  panel: UserPanel;
  permissions: { canManage: boolean };
  currentUserId: string;
}) {
  const users = await listUsersView(query);
  if (!users.ok) return <LoadError failure={users} />;

  return (
    <UsersView
      users={users.data.content}
      metadata={users.data.metadata}
      query={query}
      panel={panel}
      permissions={permissions}
      currentUserId={currentUserId}
    />
  );
}
