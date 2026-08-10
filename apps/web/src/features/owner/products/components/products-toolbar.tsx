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
import { searchCategoriesAction } from "../actions";
import { buildPanelHref, buildProductsHref, type ProductQuery, type ProductStatusFilter } from "../params";

const STATUS_TABS: { value: ProductStatusFilter; label: string }[] = [
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
  { value: "all", label: "Semua" },
];

const SEARCH_DEBOUNCE_MS = 300;

export function ProductsToolbar({
  query,
  selectedCategory,
  totalElements,
  canCreate,
}: {
  query: ProductQuery;
  /** Label kategori yang sedang difilter — URL hanya menyimpan idnya. */
  selectedCategory?: ComboboxOption;
  totalElements: number;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(query.search);

  const navigate = (patch: Partial<ProductQuery>) => {
    startTransition(() => {
      // `scroll: false` — mengubah filter bukan berpindah halaman; melompat ke atas
      // membuat owner kehilangan baris yang sedang dilihat.
      router.replace(buildProductsHref(query, patch), { scroll: false });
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="font-medium text-foreground tabular">{totalElements}</span>{" "}
          {query.search ? (
            <>
              hasil untuk <span className="font-medium text-foreground">&ldquo;{query.search}&rdquo;</span>
            </>
          ) : (
            <>
              produk
              {query.status === "active" ? " aktif" : query.status === "inactive" ? " nonaktif" : ""}
            </>
          )}
        </p>

        <div className="flex items-center gap-2">
          {canCreate ? (
            <Button size="sm" asChild>
              <Link href={buildPanelHref(query, { mode: "new" })} scroll={false}>
                <Plus className="size-4" />
                Tambah<span className="hidden sm:inline"> Produk</span>
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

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
            placeholder="Cari SKU atau nama produk"
            aria-label="Cari produk"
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

        <div className="flex items-center gap-2">
          <div className="flex-1 lg:w-52 lg:flex-none">
            <Combobox
              value={query.categoryId}
              selected={selectedCategory}
              fetcher={searchCategoriesAction}
              onChange={(option) => navigate({ categoryId: option?.value ?? "" })}
              placeholder="Semua kategori"
              searchPlaceholder="Cari kategori…"
              emptyText="Kategori tidak ditemukan."
              ariaLabel="Filter kategori"
            />
          </div>

          <div
            role="tablist"
            aria-label="Status produk"
            className="flex shrink-0 gap-0.5 rounded-md border border-border bg-muted p-0.5"
          >
            {STATUS_TABS.map((tab) => (
              <Link
                key={tab.value}
                href={buildProductsHref(query, { status: tab.value })}
                role="tab"
                aria-selected={tab.value === query.status}
                scroll={false}
                replace
                className={cn(
                  "min-h-8 rounded-[0.3rem] px-3 py-1.5 text-center text-xs font-medium transition-colors",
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
  );
}
