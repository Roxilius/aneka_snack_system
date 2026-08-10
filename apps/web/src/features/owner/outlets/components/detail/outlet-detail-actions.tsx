"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, MoreVertical, Pencil, Trash2 } from "lucide-react";
import type { Outlet } from "@anekasnack/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OutletApproveDialog } from "../outlet-approve-dialog";
import { OutletDeleteDialog } from "../outlet-delete-dialog";

export interface OutletDetailPermissions {
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
}

/**
 * Aksi di halaman detail outlet.
 *
 * "Ubah data" mengarah ke PANEL di halaman daftar (`?edit={id}`), bukan form kedua di
 * sini — satu form untuk dua tempat. Kalau halaman detail punya formnya sendiri,
 * validasinya pasti menyimpang tanpa ada yang gagal (pola `product-detail-actions.tsx`).
 *
 * "Setujui" hanya muncul pada outlet yang MEMANG menunggu: backend menolak sisanya
 * dengan 422, dan menawarkan aksi yang pasti gagal lebih buruk daripada tidak
 * menawarkannya.
 */
export function OutletDetailActions({
  outlet,
  permissions,
}: {
  outlet: Outlet;
  permissions: OutletDetailPermissions;
}) {
  const router = useRouter();
  const [approveOpen, setApproveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canApproveThis = permissions.canApprove && outlet.status === "PENDING_APPROVAL";
  const showMenu = canApproveThis || permissions.canDelete;

  return (
    <div className="flex items-center gap-2">
      {permissions.canUpdate ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/owner/outlets?edit=${outlet.id}`} scroll={false}>
            <Pencil className="size-4" />
            Ubah data
          </Link>
        </Button>
      ) : null}

      {showMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Aksi lain untuk outlet ini">
              <MoreVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {canApproveThis ? (
              <DropdownMenuItem onSelect={() => setApproveOpen(true)}>
                <CheckCircle2 className="size-4" />
                Setujui
              </DropdownMenuItem>
            ) : null}
            {permissions.canDelete ? (
              <>
                {canApproveThis ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                  <Trash2 className="size-4" />
                  Hapus outlet
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <OutletApproveDialog
        outlet={approveOpen ? outlet : null}
        onClose={() => setApproveOpen(false)}
        onDone={() => {
          setApproveOpen(false);
          // Status berubah → muat ulang RSC supaya badge & banner ikut segar.
          router.refresh();
        }}
      />

      <OutletDeleteDialog
        outlet={deleteOpen ? outlet : null}
        onClose={() => setDeleteOpen(false)}
        // Entitas yang dihapus tidak punya halaman lagi — kembali ke daftar.
        onDone={() => router.push("/owner/outlets")}
      />
    </div>
  );
}
