"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildRoutesHref, buildRoutesPanelHref, type RouteQuery } from "../params";

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Toolbar daftar rute — HANYA pencarian nama.
 *
 * Tidak ada filter "dipakai trip", dan itu keputusan: jumlah rute dihitung dengan jari
 * (satu per wilayah operasi), sehingga penyaring tambahan hanya menyembunyikan baris
 * yang sebenarnya muat di satu layar.
 */
export function RoutesToolbar({
  query,
  totalElements,
  canCreate,
}: {
  query: RouteQuery;
  totalElements: number;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(query.search);

  const navigate = (patch: Partial<RouteQuery>) => {
    startTransition(() => {
      // `scroll: false` — mengubah filter bukan berpindah halaman.
      router.replace(buildRoutesHref(query, patch), { scroll: false });
    });
  };
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // URL boleh berubah dari luar (tombol Back, tautan yang dikirim ke staf) — kotak cari
  // ikut, bukan mempertahankan ketikan lama yang sudah tidak mewakili daftar di layar.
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
            "rute"
          )}
        </p>

        {canCreate ? (
          <Button size="sm" asChild className="shrink-0">
            <Link href={buildRoutesPanelHref(query, { mode: "new" })} scroll={false}>
              <Plus className="size-4" />
              Tambah<span className="hidden sm:inline"> Rute</span>
            </Link>
          </Button>
        ) : null}
      </div>

      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Cari nama rute"
          aria-label="Cari rute"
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
    </div>
  );
}
