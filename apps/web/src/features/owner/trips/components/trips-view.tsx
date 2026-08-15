"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PageMetadata, StockLocation, Trip } from "@anekasnack/types";
import type { ComboboxOption } from "@/shared/lib/combobox";
import { buildTripPanelHref, type TripPanel as PanelState, type TripQuery } from "../params";
import { CloseTripDialog } from "./close-trip-dialog";
import { TripPanel } from "./trip-panel";
import { TripsPagination } from "./trips-pagination";
import { TripsTable } from "./trips-table";
import { TripsToolbar } from "./trips-toolbar";
import type { TripRowPermissions } from "./trip-row-actions";

export type TripsPermissions = TripRowPermissions;

/**
 * Perakit layar daftar trip.
 *
 * Keadaan panel dibaca dari URL (`?new=1`) yang sudah di-parse di page, bukan disimpan
 * di sini — sehingga tombol Back menutup panel dan tautannya bisa dikirim ke staf. Yang
 * memang milik komponen ini hanyalah target dialog Tutup: ia tak perlu bisa ditautkan,
 * dan menaruhnya di URL justru membuat refresh membuka dialog yang mengunci trip.
 *
 * Dialog Tutup TIDAK menerima `summary` dari sini: daftar hanya memuat `TripResponse`,
 * yang memang tak punya ringkasan. Ia memuatnya sendiri saat dibuka — memuatnya untuk
 * setiap baris berarti N+1 permintaan demi dialog yang jarang dibuka, sementara dialog
 * tanpa angka setoran seharusnya kehilangan seluruh gunanya.
 */
export function TripsView({
  trips,
  metadata,
  query,
  panel,
  permissions,
  vanLocations,
  selectedSales,
  pathname,
}: {
  trips: Trip[];
  metadata: PageMetadata;
  query: TripQuery;
  panel: PanelState;
  permissions: TripsPermissions;
  vanLocations: StockLocation[];
  selectedSales?: ComboboxOption;
  /** Layar gudang memakai daftar yang sama pada path-nya sendiri. */
  pathname?: string;
}) {
  const router = useRouter();
  const [closeTarget, setCloseTarget] = useState<Trip | null>(null);

  const closePanel = () =>
    router.push(buildTripPanelHref(query, { mode: "closed" }, pathname), { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <TripsToolbar
        query={query}
        selectedSales={selectedSales}
        totalElements={metadata.totalElements}
        canCreate={permissions.canCreate}
        pathname={pathname}
      />

      <TripsTable
        trips={trips}
        query={query}
        permissions={permissions}
        onClose={setCloseTarget}
      />

      <TripsPagination metadata={metadata} query={query} pathname={pathname} />

      <TripPanel
        open={panel.mode === "new"}
        vanLocations={vanLocations}
        onClose={closePanel}
        onSaved={closePanel}
      />

      <CloseTripDialog
        trip={closeTarget}
        onClose={() => setCloseTarget(null)}
        onDone={() => setCloseTarget(null)}
      />
    </div>
  );
}
