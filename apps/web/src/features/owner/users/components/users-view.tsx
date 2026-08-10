"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PageMetadata, User } from "@anekasnack/types";
import { buildUserPanelHref, type UserPanel as PanelState, type UserQuery } from "../params";
import { ChangeMyPasswordDialog } from "./change-my-password-dialog";
import { ResetPasswordDialog } from "./reset-password-dialog";
import { UserDeleteDialog } from "./user-delete-dialog";
import { UserPanel } from "./user-panel";
import { UsersPagination } from "./users-pagination";
import { UsersTable } from "./users-table";
import { UsersToolbar } from "./users-toolbar";
import type { UserRowPermissions } from "./user-row-actions";

export type UsersPermissions = UserRowPermissions;

/**
 * Perakit layar daftar pengguna.
 *
 * Keadaan panel dibaca dari URL (`?new=1` / `?edit={id}`) yang sudah di-parse di page,
 * bukan disimpan di sini — sehingga tombol Back menutup panel dan tautannya bisa dikirim
 * ke owner lain. Yang memang milik komponen ini hanyalah target tiga dialog: ketiganya
 * tak perlu bisa ditautkan, dan menaruhnya di URL justru membuat refresh membuka dialog
 * hapus.
 */
export function UsersView({
  users,
  metadata,
  query,
  panel,
  permissions,
  currentUserId,
}: {
  users: User[];
  metadata: PageMetadata;
  query: UserQuery;
  panel: PanelState;
  permissions: UsersPermissions;
  /** Dasar seluruh aturan "baris sendiri": penanda "Anda", aksi yang berbeda, sakelar mati. */
  currentUserId: string;
}) {
  const router = useRouter();
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [changingMyPassword, setChangingMyPassword] = useState(false);

  const closePanel = () =>
    router.push(buildUserPanelHref(query, { mode: "closed" }), { scroll: false });

  const editingUser = panel.mode === "edit" ? users.find((u) => u.id === panel.id) : undefined;

  /**
   * Panel Ubah menunjuk user lewat id, sementara daftarnya berasal dari halaman yang
   * sedang tampil. Tautan `?edit=` dari halaman lain bisa menunjuk baris yang tak ada di
   * sini — panel tidak dibuka diam-diam sebagai form kosong.
   */
  const panelOpen = panel.mode === "new" || Boolean(editingUser);

  return (
    <div className="flex flex-col gap-4">
      <UsersToolbar
        query={query}
        totalElements={metadata.totalElements}
        canManage={permissions.canManage}
      />

      <UsersTable
        users={users}
        query={query}
        permissions={permissions}
        currentUserId={currentUserId}
        onResetPassword={setResetTarget}
        onChangeMyPassword={() => setChangingMyPassword(true)}
        onDelete={setDeleteTarget}
      />

      <UsersPagination metadata={metadata} query={query} />

      <UserPanel
        open={panelOpen}
        user={editingUser}
        currentUserId={currentUserId}
        onClose={closePanel}
        onSaved={closePanel}
      />

      <ResetPasswordDialog
        user={resetTarget}
        onClose={() => setResetTarget(null)}
        onDone={() => setResetTarget(null)}
      />

      <ChangeMyPasswordDialog
        open={changingMyPassword}
        onClose={() => setChangingMyPassword(false)}
      />

      <UserDeleteDialog
        user={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDone={() => setDeleteTarget(null)}
      />
    </div>
  );
}
