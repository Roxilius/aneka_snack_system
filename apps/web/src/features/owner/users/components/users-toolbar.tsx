"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { searchRoleNamesAction } from "../actions";
import { roleLabel } from "../form";
import { buildUserPanelHref, buildUsersHref, type UserQuery } from "../params";

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Toolbar daftar pengguna: pencarian + filter peran.
 *
 * Filter peran memakai combobox yang SAMA dengan layar lain (`shared/ui/combobox.tsx`)
 * meski pilihannya cuma tiga — satu jenis dropdown yang bekerja satu cara, bukan dua
 * yang tampak sama tapi berbeda begitu peran bertambah lewat delegasi `role_permissions`.
 * Peran BUKAN deretan tab seperti status outlet: peran bisa bertambah, sedangkan status
 * outlet adalah enum tertutup.
 */
export function UsersToolbar({
  query,
  totalElements,
  canManage,
}: {
  query: UserQuery;
  totalElements: number;
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(query.search);

  const navigate = (patch: Partial<UserQuery>) => {
    startTransition(() => {
      // `scroll: false` — mengubah filter bukan berpindah halaman; melompat ke atas
      // membuat owner kehilangan baris yang sedang dilihat.
      router.replace(buildUsersHref(query, patch), { scroll: false });
    });
  };
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // URL boleh berubah dari luar (tombol Back, tautan yang dikirim ke owner lain) —
  // kotak cari ikut, bukan mempertahankan ketikan lama yang sudah tidak mewakili daftar.
  useEffect(() => setDraft(query.search), [query.search]);

  useEffect(() => {
    if (draft === query.search) return;
    const timer = setTimeout(() => navigateRef.current({ search: draft }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, query.search]);

  /**
   * Label peran terpilih dirakit di sini, bukan diambil dari server: URL menyimpan NAMA
   * peran, dan namanya sudah cukup untuk melabelinya. Berbeda dari filter provinsi di
   * layar Outlet yang menyimpan id sehingga labelnya harus dicari dulu.
   */
  const selectedRole: ComboboxOption | undefined = query.roleName
    ? { value: query.roleName, label: roleLabel(query.roleName), hint: query.roleName }
    : undefined;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="tabular font-medium text-foreground">{totalElements}</span>{" "}
          {query.search ? (
            <>
              hasil untuk{" "}
              <span className="font-medium text-foreground">&ldquo;{query.search}&rdquo;</span>
            </>
          ) : (
            "pengguna"
          )}
        </p>

        {canManage ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={buildUserPanelHref(query, { mode: "new" })} scroll={false}>
              <Plus className="size-4" />
              Tambah<span className="hidden sm:inline"> Pengguna</span>
            </Link>
          </Button>
        ) : null}
      </div>

      {/* <1024px: menumpuk. ≥1024px: satu baris. */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Cari nama atau email"
            aria-label="Cari pengguna"
            className="pl-9 pr-16"
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {pending ? (
              <Loader2 className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none" />
            ) : null}
            {draft ? (
              <button
                type="button"
                onClick={() => setDraft("")}
                aria-label="Hapus pencarian"
                className="inline-flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="lg:w-52">
          <Combobox
            value={query.roleName}
            selected={selectedRole}
            fetcher={searchRoleNamesAction}
            onChange={(option) => navigate({ roleName: option?.value ?? "" })}
            placeholder="Semua peran"
            searchPlaceholder="Cari peran…"
            emptyText="Peran tidak ditemukan."
            ariaLabel="Filter peran"
          />
        </div>
      </div>
    </div>
  );
}
