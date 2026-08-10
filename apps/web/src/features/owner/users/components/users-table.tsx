"use client";

import Link from "next/link";
import { Users } from "lucide-react";
import type { User } from "@anekasnack/types";
import { formatDateTime } from "@anekasnack/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/shared/lib/cn";
import { roleLabel } from "../form";
import { buildUserPanelHref, type UserQuery } from "../params";
import { UserRowActions, type UserRowPermissions } from "./user-row-actions";

/**
 * Daftar pengguna. Satu sumber data, DUA bentuk: tabel di ≥1024px dan kartu di bawahnya
 * (pola `outlets-table.tsx`). Bukan tabel yang di-scroll horizontal — di 390px, tabel
 * bergulir menyamar sebagai daftar yang terpotong, dan kolom paling kanan (aksi) tak
 * pernah terlihat.
 *
 * Tidak ada halaman detail pengguna: seluruh datanya sudah muat di panel, dan tak ada
 * agregat milik user yang bisa ditampilkan (invoice & kunjungan tercatat atas nama
 * outlet dan trip, bukan atas nama staf). Karena itu namanya BUKAN tautan.
 */
export function UsersTable({
  users,
  query,
  permissions,
  currentUserId,
  onResetPassword,
  onChangeMyPassword,
  onDelete,
}: {
  users: User[];
  query: UserQuery;
  permissions: UserRowPermissions;
  /** Dasar penanda "Anda" — sekaligus alasan aksi barisnya berbeda. */
  currentUserId: string;
  onResetPassword: (user: User) => void;
  onChangeMyPassword: () => void;
  onDelete: (user: User) => void;
}) {
  if (users.length === 0) {
    return <EmptyState query={query} canManage={permissions.canManage} />;
  }

  const actionsFor = (user: User) => (
    <UserRowActions
      user={user}
      query={query}
      permissions={permissions}
      isSelf={user.id === currentUserId}
      onResetPassword={onResetPassword}
      onChangeMyPassword={onChangeMyPassword}
      onDelete={onDelete}
    />
  );

  return (
    <>
      {/* ≥1024px — tabel penuh */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Nama &amp; email</TableHead>
              <TableHead className="w-40">Peran</TableHead>
              <TableHead className="w-32">Status</TableHead>
              <TableHead className="w-48">Terakhir login</TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id} className={cn(u.isActive === false && "opacity-70")}>
                <TableCell>
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">{u.fullName}</span>
                    {u.id === currentUserId ? <SelfBadge /> : null}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                </TableCell>
                <TableCell>
                  <RoleLabel name={String(u.role.name)} />
                </TableCell>
                <TableCell>
                  <StatusBadge active={u.isActive !== false} />
                </TableCell>
                <TableCell>
                  <LastLogin at={u.lastLoginAt} />
                </TableCell>
                <TableCell>{actionsFor(u)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* <1024px — kartu; dua kolom mulai 640px karena isinya pendek. */}
      <ul className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {users.map((u) => (
          <li
            key={u.id}
            className={cn(
              "rounded-lg border border-border bg-card p-3",
              u.isActive === false && "opacity-70",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate font-medium">{u.fullName}</p>
                  {u.id === currentUserId ? <SelfBadge /> : null}
                </div>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <StatusBadge active={u.isActive !== false} />
                {actionsFor(u)}
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
              <RoleLabel name={String(u.role.name)} />
              <span className="truncate text-muted-foreground">
                <LastLogin at={u.lastLoginAt} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Penanda baris sendiri. Ada supaya jelas KENAPA aksinya berbeda — tanpa ini, menu yang
 * tiba-tiba tidak punya "Hapus" terbaca sebagai izin yang hilang, bukan sebagai aturan.
 */
function SelfBadge() {
  return (
    <Badge variant="secondary" className="shrink-0">
      Anda
    </Badge>
  );
}

function RoleLabel({ name }: { name: string }) {
  return <span className="truncate text-sm">{roleLabel(name)}</span>;
}

/**
 * Status ditulis sebagai KATA, bukan hanya warna: pembaca dengan gangguan penglihatan
 * warna tidak bisa membedakan titik hijau dari titik abu-abu, dan status akun adalah
 * hal yang paling mahal bila salah dibaca.
 */
function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge variant={active ? "success" : "muted"}>
      <span
        aria-hidden
        className="mr-1 inline-block size-1.5 rounded-full bg-current opacity-70 align-middle"
      />
      {active ? "Aktif" : "Nonaktif"}
    </Badge>
  );
}

/**
 * `null` ditulis "belum pernah login", BUKAN "—".
 *
 * Tanda pisah ambigu di kolom ini: ia bisa berarti "datanya gagal dimuat" atau "akun
 * ini belum pernah dipakai" — dan hanya yang kedua yang menjelaskan kenapa staf baru
 * mengeluh belum bisa masuk.
 */
function LastLogin({ at }: { at?: string | null }) {
  if (!at) {
    return <span className="text-xs text-muted-foreground">Belum pernah login</span>;
  }
  return <span className="tabular text-sm">{formatDateTime(at)}</span>;
}

/**
 * Keadaan kosong membedakan "belum ada pengguna" dari "filter tidak menemukan apa pun" —
 * keduanya terlihat sama di layar, tapi hanya satu yang bisa diperbaiki pengguna.
 */
function EmptyState({ query, canManage }: { query: UserQuery; canManage: boolean }) {
  const filtered = Boolean(query.search || query.roleName);

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <Users aria-hidden className="size-8 text-muted-foreground" />
      {filtered ? (
        <>
          <p className="text-sm font-medium">Tidak ada pengguna yang cocok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Coba ubah kata kunci atau pilih peran lain.
          </p>
          <Button variant="outline" size="sm" asChild>
            <Link href="/owner/users">Bersihkan filter</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm font-medium">Belum ada pengguna lain</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Buatkan akun untuk staf gudang dan sales — peran yang Anda pilih menentukan
            menu yang mereka lihat setelah login.
          </p>
          {canManage ? (
            <Button size="sm" asChild>
              <Link href={buildUserPanelHref(query, { mode: "new" })} scroll={false}>
                Tambah pengguna pertama
              </Link>
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
