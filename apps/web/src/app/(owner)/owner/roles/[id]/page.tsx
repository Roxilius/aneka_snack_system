import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PERMISSIONS } from "@anekasnack/constants";
import type { User } from "@anekasnack/types";
import {
  RoleDetailSkeleton,
  RolePermissionEditor,
  listPermissionsView,
  listRolesView,
  roleLabel,
} from "@/features/owner/roles";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { hasPermission } from "@/shared/lib/rbac";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Matriks izin satu peran (UC-O-14) — pola draf yang sama dengan `/owner/pricing/[id]`:
 * seluruh katalog ditampilkan, perubahan tertahan, lalu dikirim SEKALI lewat endpoint
 * replace-penuh.
 */
export default async function OwnerRoleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermissionPage(permissionForRoute("/owner/roles/[id]"));
  const { id } = await params;

  const canManage = hasPermission(user, PERMISSIONS.USER_MANAGE);

  return (
    <>
      <PageHeader title="Peran & Izin" notificationSlot={<NotificationSlot />} />
      <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:p-6">
        <Link
          href="/owner/roles"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft aria-hidden className="size-4" />
          Semua peran
        </Link>
        <Suspense fallback={<RoleDetailSkeleton />}>
          <RoleData id={id} canManage={canManage} user={user} />
        </Suspense>
      </div>
    </>
  );
}

async function RoleData({
  id,
  canManage,
  user,
}: {
  id: string;
  canManage: boolean;
  user: User;
}) {
  /**
   * KEDUANYA wajib berhasil, tidak seperti kartu-kartu di detail outlet: `PUT` mengganti
   * SELURUH kumpulan izin, jadi katalog yang termuat separuh membuat Simpan MENCABUT izin
   * yang kebetulan tidak ikut termuat — tanpa satu pun tanda di layar. Lebih baik layar
   * gagal dengan jujur.
   */
  const [roles, permissions] = await Promise.all([listRolesView(), listPermissionsView()]);

  if (!roles.ok) return <LoadError failure={roles} />;
  if (!permissions.ok) return <LoadError failure={permissions} />;

  // Tak ada `GET /roles/{id}` di kontrak; perannya dicari dari daftar yang berisi tiga
  // baris. Menambah endpoint hanya demi menghindari `.find()` bukan pertukaran sepadan.
  const role = roles.data.find((r) => r.id === id);
  if (!role) notFound();

  return (
    <>
      <header className="rounded-lg border border-border bg-card p-4">
        <h1 className="text-lg font-semibold">{roleLabel(role.name)}</h1>
        <p className="tabular text-xs text-muted-foreground">{role.name}</p>
        {role.description ? (
          <p className="mt-1 text-sm text-muted-foreground">{role.description}</p>
        ) : null}
      </header>

      <RolePermissionEditor
        role={role}
        permissions={permissions.data}
        canManage={canManage}
        /**
         * Dicocokkan lewat NAMA, bukan id: `/auth/me` memakai `roleSchema` yang `id`-nya
         * opsional (§2.3), sementara nama peran unik di DDL. Membandingkan id yang bisa
         * `undefined` akan membuat pagar penguncian-diri diam-diam tidak pernah aktif.
         */
        isOwnRole={user.role.name === role.name}
      />
    </>
  );
}
