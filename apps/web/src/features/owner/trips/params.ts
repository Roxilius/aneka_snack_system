/**
 * State URL layar Trip OWNER (§6.1).
 *
 * Aturan penyaringannya sendiri hidup di `shared/lib/trip-params` karena layar gudang
 * memakai kontrak yang sama persis; di sini hanya yang khas owner: keadaan panel.
 *
 * MURNI — tanpa `server-only`, karena toolbar, paginasi, dan panel adalah komponen
 * KLIEN; mengimpor konstanta dari `api/views.ts` akan ikut menarik `server-client.ts`
 * ke bundel browser (alasan lengkap di `owner/products/params.ts`).
 */
import { parsePanel, withPanel, type PanelState } from "@/shared/lib/panel-params";
import { buildTripsHref, type TripQuery } from "@/shared/lib/trip-params";

export {
  EMPTY_TRIP_QUERY,
  TRIPS_PAGE_SIZE,
  TRIP_STATUS_LABEL,
  buildTripsHref,
  // Aturan status → aksi juga dari `shared/lib`: layar gudang memutuskan hal yang sama,
  // dan `features/*` dilarang saling impor.
  canCloseTrip,
  canLoadVan,
  loadVanLabel,
  parseTripQuery,
  statusParam,
  tripDetailHref,
  vanLoadingHref,
  type TripQuery,
  type TripStatusFilter,
} from "@/shared/lib/trip-params";

/**
 * Keadaan panel dibaca/dirakit lewat helper BERSAMA di `shared/lib/panel-params` —
 * aturannya (siapa menang saat `?new=1&edit=x` bertabrakan, filter ikut terbawa saat
 * ditutup) harus identik di semua layar, bukan kebetulan mirip.
 *
 * Trip hanya memakai mode `new`: mengubah trip yang sudah dibuat TIDAK ada di backend
 * (§6.1 tak punya `PUT /trips/{id}`), dan panel Ubah yang tak bisa mengirim apa pun
 * hanya menjanjikan kendali yang tidak ada.
 */
export type TripPanel = PanelState;

export const parseTripPanel = parsePanel;

/** URL daftar + keadaan panel. Seluruh filter ikut agar menutup panel tak me-reset daftar. */
export function buildTripPanelHref(
  current: TripQuery,
  panel: PanelState,
  pathname = "/owner/trips",
): string {
  return withPanel(buildTripsHref(current, { page: current.page }, pathname), panel);
}

/**
 * Tautan ke layar pemantauan trip (UC-O-18b).
 *
 * Di `features/owner/trips/params.ts`, BUKAN di `shared/lib/trip-params.ts`: layar gudang
 * tidak punya halaman ini, dan menaruh tautannya di lapisan bersama akan menawarkannya ke
 * area yang rutenya memang tidak ada.
 */
export const tripMonitorHref = (tripId: string): string =>
  `/owner/trips/${tripId}/live-monitor`;
