import { Suspense } from "react";
import { RolesList, RolesSkeleton, listRolesView, toRoleList } from "@/features/owner/roles";
import { requirePermissionPage } from "@/features/auth";
import { NotificationSlot } from "@/app/_slots/notification-slot";
import { PageHeader } from "@/shared/ui/page-header";
import { LoadError } from "@/shared/ui/load-error";
import { permissionForRoute } from "@/shared/nav/route-permissions";

/**
 * Daftar peran (UC-O-14, §4.2).
 *
 * Sengaja layar TERSENDIRI, bukan bagian `/owner/users`: yang disunting di sini adalah
 * 70-an izin per peran sebagai satu draf, dan menaruhnya di panel geser daftar pengguna
 * berarti menyunting matriks izin lewat lubang selebar 440px.
 *
 * Tak ada tombol Tambah/Hapus peran — `POST /roles` dan `DELETE /roles/{id}` memang tidak
 * ada di kontrak. Peran lahir dari seed (FR-RBAC-01); yang bisa diubah adalah izinnya.
 */
export default async function OwnerRolesPage() {
  // Izin diturunkan dari `nav-config`, bukan menyebut `PERMISSIONS.*` literal: dua
  // sumber kebenaran membuat menu & akses bisa menyimpang diam-diam.
  await requirePermissionPage(permissionForRoute("/owner/roles"));

  return (
    <>
      <PageHeader
        title="Peran & Izin"
        subtitle="Atur hak akses tiap peran. Perubahan langsung berlaku tanpa login ulang."
        notificationSlot={<NotificationSlot />}
      />
      <div className="p-4 lg:p-6">
        <Suspense fallback={<RolesSkeleton />}>
          <RolesData />
        </Suspense>
      </div>
    </>
  );
}

async function RolesData() {
  const roles = await listRolesView();
  if (!roles.ok) return <LoadError failure={roles} />;
  return <RolesList roles={toRoleList(roles.data)} />;
}
