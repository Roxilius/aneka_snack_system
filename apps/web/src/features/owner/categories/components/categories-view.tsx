"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderPlus, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import type { Category, PageMetadata } from "@anekasnack/types";
import { formatDate } from "@anekasnack/format";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  buildCategoriesHref,
  buildCategoryPanelHref,
  type CategoryPanel,
  type CategoryQuery,
} from "../params";
import { CategoryDeleteDialog } from "./category-delete-dialog";
import { CategoryForm } from "./category-form";

export interface CategoriesPermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * Daftar kategori (§4.3).
 *
 * Tanpa kotak cari — `GET /categories` backend hanya menerima `Pageable`, dan menaruh
 * pencarian di layar akan menjanjikan sesuatu yang tak bisa ditepati server. Kategori
 * memang berjumlah belasan; yang dibutuhkan cuma daftar dan paginasi.
 */
export function CategoriesView({
  categories,
  metadata,
  query,
  panel,
  permissions,
}: {
  categories: Category[];
  metadata: PageMetadata;
  query: CategoryQuery;
  panel: CategoryPanel;
  permissions: CategoriesPermissions;
}) {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const closePanel = () =>
    router.push(buildCategoryPanelHref(query, { mode: "closed" }), { scroll: false });

  const editing = panel.mode === "edit" ? categories.find((c) => c.id === panel.id) : undefined;
  const panelOpen = panel.mode === "new" || Boolean(editing);

  const rowActions = (category: Category) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Aksi untuk ${category.name}`}>
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {permissions.canUpdate ? (
          <DropdownMenuItem asChild>
            <Link
              href={buildCategoryPanelHref(query, { mode: "edit", id: category.id })}
              scroll={false}
            >
              <Pencil className="size-4" />
              Ubah data
            </Link>
          </DropdownMenuItem>
        ) : null}
        {permissions.canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleteTarget(category)}>
              <Trash2 className="size-4" />
              Hapus kategori
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          <span className="tabular font-medium text-foreground">{metadata.totalElements}</span>{" "}
          kategori
        </p>
        {permissions.canCreate ? (
          <Button size="sm" asChild>
            <Link href={buildCategoryPanelHref(query, { mode: "new" })} scroll={false}>
              <Plus className="size-4" />
              Tambah<span className="hidden sm:inline"> Kategori</span>
            </Link>
          </Button>
        ) : null}
      </div>

      {categories.length === 0 ? (
        <EmptyState query={query} canCreate={permissions.canCreate} />
      ) : (
        <>
          {/* ≥768px — tabel */}
          <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-28">Awalan SKU</TableHead>
                  <TableHead>Nama kategori</TableHead>
                  <TableHead>Deskripsi</TableHead>
                  <TableHead className="w-32">Dibuat</TableHead>
                  <TableHead className="w-14" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Badge variant="secondary" className="tabular">
                        {c.skuPrefix}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {c.description?.trim() || "—"}
                    </TableCell>
                    <TableCell className="tabular text-xs text-muted-foreground">
                      {c.createdAt ? formatDate(c.createdAt) : "—"}
                    </TableCell>
                    <TableCell>{rowActions(c)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* <768px — kartu */}
          <ul className="flex flex-col gap-2 md:hidden">
            {categories.map((c) => (
              <li key={c.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{c.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {c.description?.trim() || "Tanpa deskripsi"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge variant="secondary" className="tabular">
                      {c.skuPrefix}
                    </Badge>
                    {rowActions(c)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {metadata.totalPages > 1 ? (
        <nav
          aria-label="Navigasi halaman kategori"
          className="flex items-center justify-between border-t border-border pt-3"
        >
          <PageLink query={query} page={metadata.page - 1} disabled={metadata.first}>
            Sebelumnya
          </PageLink>
          <span className="text-xs text-muted-foreground">
            <span className="tabular font-medium text-foreground">{metadata.page + 1}</span> /{" "}
            <span className="tabular">{metadata.totalPages}</span>
          </span>
          <PageLink query={query} page={metadata.page + 1} disabled={metadata.last}>
            Berikutnya
          </PageLink>
        </nav>
      ) : null}

      <Sheet open={panelOpen} onOpenChange={(next) => !next && closePanel()}>
        <SheetContent
          side="bottom"
          className={[
            "inset-y-0 h-full gap-0 border-t p-0",
            "md:inset-y-0 md:left-auto md:right-0 md:h-full md:w-full md:max-w-[27.5rem] md:border-l md:border-t-0",
            "md:data-[state=open]:slide-in-from-right md:data-[state=closed]:slide-out-to-right",
          ].join(" ")}
        >
          <SheetHeader className="border-b border-border px-4 py-4 sm:px-5">
            <SheetTitle className="font-display text-lg">
              {editing ? "Ubah Kategori" : "Tambah Kategori"}
            </SheetTitle>
            <SheetDescription>
              Kategori menentukan awalan kode SKU produk di dalamnya.
            </SheetDescription>
          </SheetHeader>
          {/* `key` memaksa form dibuat ulang saat berpindah baris — tanpa ini nilai
              kategori sebelumnya tertinggal di isian. */}
          <CategoryForm
            key={editing?.id ?? "new"}
            category={editing}
            onSaved={closePanel}
            onCancel={closePanel}
          />
        </SheetContent>
      </Sheet>

      <CategoryDeleteDialog
        category={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDone={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function PageLink({
  query,
  page,
  disabled,
  children,
}: {
  query: CategoryQuery;
  page: number;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const className =
    "inline-flex min-h-9 items-center rounded-md border border-border px-3 text-xs font-medium transition-colors";
  if (disabled) {
    return (
      <span aria-hidden className={`${className} cursor-not-allowed text-muted-foreground opacity-50`}>
        {children}
      </span>
    );
  }
  return (
    <Link href={buildCategoriesHref(query, { page })} scroll={false} className={`${className} hover:bg-muted`}>
      {children}
    </Link>
  );
}

function EmptyState({ query, canCreate }: { query: CategoryQuery; canCreate: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
      <FolderPlus aria-hidden className="size-8 text-muted-foreground" />
      <p className="text-sm font-medium">Belum ada kategori</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        Setiap produk wajib punya kategori, dan kategori menentukan awalan kode SKU-nya.
        Buat satu dulu sebelum menambah produk.
      </p>
      {canCreate ? (
        <Button size="sm" asChild>
          <Link href={buildCategoryPanelHref(query, { mode: "new" })} scroll={false}>
            Tambah kategori pertama
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
