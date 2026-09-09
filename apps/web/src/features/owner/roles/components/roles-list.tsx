import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { RoleListView } from "../types";

/**
 * Daftar peran (§4.2) — tanpa pencarian, tanpa filter, tanpa paginasi.
 *
 * Perannya tiga dan lahir dari seed: `POST /roles` maupun `DELETE /roles/{id}` memang
 * tidak ada di kontrak, jadi tak ada tombol "Tambah peran" — menawarkan aksi yang pasti
 * ditolak server membuat owner mencari tombol yang tak pernah ada.
 */
export function RolesList({ roles }: { roles: RoleListView[] }) {
  if (roles.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Belum ada peran terdaftar.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {roles.map((role) => (
        <li key={role.id}>
          <Link
            href={`/owner/roles/${role.id}`}
            className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{role.label}</p>
              <p className="truncate text-xs text-muted-foreground">
                {/* Nama teknisnya tetap ditampilkan: ia yang muncul di layar Pengguna,
                    di jejak audit, dan di pesan penolakan server. */}
                <span className="tabular">{role.name}</span>
                {role.description ? ` · ${role.description}` : null}
              </p>
            </div>
            <Badge variant="secondary" className="tabular shrink-0">
              {role.permissionCount} izin
            </Badge>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
