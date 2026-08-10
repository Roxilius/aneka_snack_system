"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PageMetadata, Route } from "@anekasnack/types";
import { buildRoutesPanelHref, type RouteQuery, type RoutesPanel as PanelState } from "../params";
import { RouteDeleteDialog } from "./route-delete-dialog";
import { RoutePanel } from "./route-panel";
import { RoutesPagination } from "./routes-pagination";
import { RoutesTable } from "./routes-table";
import { RoutesToolbar } from "./routes-toolbar";
import type { RouteRowPermissions } from "./route-row-actions";

export interface RoutesPermissions extends RouteRowPermissions {
  canCreate: boolean;
}

/**
 * Perakit layar daftar rute.
 *
 * Keadaan panel dibaca dari URL (`?new=1` / `?edit={id}`) yang sudah di-parse di page,
 * bukan disimpan di sini — sehingga tombol Back menutup panel dan tautannya bisa
 * dikirim. Yang memang milik komponen ini hanyalah target dialog hapus: ia tak perlu
 * bisa ditautkan, dan menaruhnya di URL membuat refresh membuka dialog hapus.
 */
export function RoutesView({
  routes,
  metadata,
  query,
  panel,
  permissions,
}: {
  routes: Route[];
  metadata: PageMetadata;
  query: RouteQuery;
  panel: PanelState;
  permissions: RoutesPermissions;
}) {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<Route | null>(null);

  const closePanel = () =>
    router.push(buildRoutesPanelHref(query, { mode: "closed" }), { scroll: false });

  const editing = panel.mode === "edit" ? routes.find((r) => r.id === panel.id) : undefined;

  /**
   * Panel Ubah menunjuk baris lewat id, sementara daftarnya berasal dari halaman yang
   * sedang tampil. Tautan `?edit=` dari halaman lain (mis. tombol Ubah di halaman
   * detail) bisa menunjuk baris yang tak ada di sini — panel tidak dibuka diam-diam
   * sebagai form kosong.
   */
  const panelOpen = panel.mode === "new" || Boolean(editing);

  return (
    <div className="flex flex-col gap-4">
      <RoutesToolbar
        query={query}
        totalElements={metadata.totalElements}
        canCreate={permissions.canCreate}
      />

      <RoutesTable
        routes={routes}
        query={query}
        permissions={permissions}
        canCreate={permissions.canCreate}
        onDelete={setDeleteTarget}
      />

      <RoutesPagination metadata={metadata} query={query} />

      <RoutePanel open={panelOpen} route={editing} onClose={closePanel} onSaved={closePanel} />

      <RouteDeleteDialog
        route={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDone={() => setDeleteTarget(null)}
      />
    </div>
  );
}
