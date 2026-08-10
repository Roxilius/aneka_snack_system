"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Combobox } from "@/shared/ui/combobox";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { cn } from "@/shared/lib/cn";
import { searchProvincesAction } from "../actions";
import {
  buildOutletPanelHref,
  buildOutletsHref,
  type OutletQuery,
  type OutletStatusFilter,
} from "../params";

/**
 * "Menunggu" ditaruh tepat setelah "Semua" — bukan di ujung — karena itulah tab yang
 * paling sering dituju owner, dan di ponsel deretan ini bisa tergulir mendatar.
 */
const STATUS_TABS: { value: OutletStatusFilter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "pending", label: "Menunggu" },
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
];

const SEARCH_DEBOUNCE_MS = 300;

export function OutletsToolbar({
  query,
  selectedProvince,
  totalElements,
  canCreate,
}: {
  query: OutletQuery;
  /** Label provinsi yang sedang difilter — URL hanya menyimpan idnya. */
  selectedProvince?: ComboboxOption;
  totalElements: number;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(query.search);

  const navigate = (patch: Partial<OutletQuery>) => {
    startTransition(() => {
      // `scroll: false` — mengubah filter bukan berpindah halaman; melompat ke atas
      // membuat owner kehilangan baris yang sedang dilihat.
      router.replace(buildOutletsHref(query, patch), { scroll: false });
    });
  };
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // URL boleh berubah dari luar (tombol Back, banner antrean, tautan yang dikirim ke
  // staf) — kotak cari ikut, bukan mempertahankan ketikan lama yang sudah tidak
  // mewakili daftar di layar.
  useEffect(() => setDraft(query.search), [query.search]);

  useEffect(() => {
    if (draft === query.search) return;
    const timer = setTimeout(() => navigateRef.current({ search: draft }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, query.search]);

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
            "outlet"
          )}
        </p>

        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={buildOutletPanelHref(query, { mode: "new" })} scroll={false}>
              <Plus className="size-4" />
              Tambah<span className="hidden sm:inline"> Outlet</span>
            </Link>
          </Button>
        ) : null}
      </div>

      {/* <640px: menumpuk. 640–1023px: cari penuh di atas, provinsi + tab di bawah.
          ≥1024px: satu baris. */}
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
            placeholder="Cari nama outlet"
            aria-label="Cari outlet"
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

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="sm:w-52">
            <Combobox
              value={query.provinceId}
              selected={selectedProvince}
              fetcher={searchProvincesAction}
              onChange={(option) => navigate({ provinceId: option?.value ?? "" })}
              placeholder="Semua provinsi"
              searchPlaceholder="Cari provinsi…"
              emptyText="Provinsi tidak ditemukan."
              ariaLabel="Filter provinsi"
            />
          </div>

          {/* Bergulir mendatar HANYA di sini bila sempit — empat tab tidak muat di
              390px, dan menumpuknya jadi empat baris memakan layar yang dibutuhkan
              daftar. Tabelnya sendiri tetap tidak pernah bergulir menyamping. */}
          <div
            role="tablist"
            aria-label="Status outlet"
            className="-mx-1 flex gap-0.5 overflow-x-auto px-1 py-0.5 sm:mx-0 sm:px-0"
          >
            <div className="flex shrink-0 gap-0.5 rounded-md border border-border bg-muted p-0.5">
              {STATUS_TABS.map((tab) => (
                <Link
                  key={tab.value}
                  href={buildOutletsHref(query, { status: tab.value })}
                  role="tab"
                  aria-selected={tab.value === query.status}
                  scroll={false}
                  replace
                  className={cn(
                    "min-h-8 shrink-0 rounded-[0.3rem] px-3 py-1.5 text-center text-xs font-medium transition-colors",
                    tab.value === query.status
                      ? "bg-card font-semibold text-primary-strong shadow-xs"
                      : "text-muted-foreground hover:text-primary-strong",
                  )}
                >
                  {tab.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
