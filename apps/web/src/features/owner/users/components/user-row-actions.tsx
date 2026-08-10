"use client";

import Link from "next/link";
import { KeyRound, MoreVertical, Pencil, Trash2 } from "lucide-react";
import type { User } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { buildUserPanelHref, type UserQuery } from "../params";

export interface UserRowPermissions {
  canManage: boolean;
}

/**
 * Menu aksi satu baris.
 *
 * Aturan `owner/outlets` berlaku penuh di sini: **aksi yang pasti ditolak server tidak
 * ditawarkan**. Backend menolak 400 bila pengguna menghapus DIRINYA SENDIRI, jadi baris
 * "Anda" tidak menampilkan Hapus sama sekali — bukan menampilkannya lalu gagal.
 *
 * Hal yang sama berlaku untuk password, tapi arahnya berbeda: baris sendiri justru
 * mendapat aksi LAIN ("Ganti password saya", minta password lama) karena
 * `reset-password` menolak dirinya sendiri. Kalau owner bisa mereset dirinya tanpa
 * password lama, siapa pun yang menemukan laptopnya belum ter-logout bisa mengunci
 * owner keluar dari sistemnya sendiri.
 */
export function UserRowActions({
  user,
  query,
  permissions,
  isSelf,
  onResetPassword,
  onChangeMyPassword,
  onDelete,
}: {
  user: User;
  query: UserQuery;
  permissions: UserRowPermissions;
  isSelf: boolean;
  onResetPassword: (user: User) => void;
  onChangeMyPassword: () => void;
  onDelete: (user: User) => void;
}) {
  if (!permissions.canManage) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Aksi untuk ${user.fullName}`}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem asChild>
          <Link
            href={buildUserPanelHref(query, { mode: "edit", id: user.id })}
            scroll={false}
          >
            <Pencil className="size-4" />
            Ubah data
          </Link>
        </DropdownMenuItem>

        {isSelf ? (
          <DropdownMenuItem onSelect={onChangeMyPassword}>
            <KeyRound className="size-4" />
            Ganti password saya
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onResetPassword(user)}>
            <KeyRound className="size-4" />
            Reset password
          </DropdownMenuItem>
        )}

        {/* Hapus TIDAK ditawarkan pada baris sendiri — backend menolaknya 400. */}
        {isSelf ? null : (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(user)}>
              <Trash2 className="size-4" />
              Hapus pengguna
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
