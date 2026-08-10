"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, Route } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchOutletsView } from "./api/views";
import { toSubmitValues } from "./form";
import { routeDetailHref } from "./params";
import type { RouteFormValues } from "./types";

/**
 * Hasil Server Action rute.
 *
 * `code` ikut dibawa — bukan hanya pesan — karena dialog Hapus perlu MEMBEDAKAN
 * "masih dipakai trip berjalan" (`VALIDATION_FAILED`, 400; owner harus menutup tripnya
 * dulu) dari kegagalan lain yang layak dicoba ulang. Mencocokkan string pesan untuk itu
 * akan pecah begitu backend memperhalus kalimatnya.
 */
export type ActionResult =
  | { ok: true; route?: Route }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

function revalidate(id?: string): void {
  revalidatePath("/owner/routes");
  if (id) revalidatePath(routeDetailHref(id));
  // Kartu "Masuk rute" di halaman detail outlet membaca rute yang memuat outlet itu —
  // "urutan ke-3 dari 9" basi begitu susunan di sini berubah.
  revalidatePath("/owner/outlets");
}

export async function createRouteAction(values: RouteFormValues): Promise<ActionResult> {
  const res = await serverApiSend<Route>("/api/routes", "POST", toSubmitValues(values));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, route: res.data ?? undefined };
}

export async function updateRouteAction(
  id: string,
  values: RouteFormValues,
): Promise<ActionResult> {
  const res = await serverApiSend<Route>(`/api/routes/${id}`, "PUT", toSubmitValues(values));
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true, route: res.data ?? undefined };
}

export async function deleteRouteAction(id: string): Promise<ActionResult> {
  const res = await serverApiSend<null>(`/api/routes/${id}`, "DELETE");
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true };
}

/**
 * Simpan seluruh draf susunan kunjungan sekali jalan (`POST /{id}/outlets`).
 *
 * Payload sudah dinomori ulang 1..n oleh `toOutletsPayload`, dan karena endpoint ini
 * mengganti SELURUH susunan, outlet yang absen berarti dikeluarkan dari rute. Itu bukan
 * efek samping, itu perilaku yang diminta layar — daftar kosong pun sah.
 */
export async function saveRouteOutletsAction(
  id: string,
  outlets: { outletId: string; sequenceOrder: number }[],
): Promise<ActionResult> {
  const res = await serverApiSend<Route>(`/api/routes/${id}/outlets`, "POST", { outlets });
  if (!res.success) return failureOf(res);
  revalidate(id);
  return { ok: true, route: res.data ?? undefined };
}

/**
 * Pemasok `fetcher` combobox outlet — titik tambah outlet ke rute.
 *
 * `COMBOBOX_PAGE_SIZE` diimpor dari `@/shared/lib/combobox` (modul MURNI), bukan dari
 * `@/shared/ui/combobox`: nilai yang diekspor modul `"use client"` tidak sampai utuh ke
 * Server Action, sehingga `size` tak jadi dikirim dan endpoint memakai default 20.
 * Bug itu pernah lolos ke layar dan baru terlihat saat popover dibuka.
 *
 * Daftar kosong saat gagal — dropdown yang tak bisa memuat sudah cukup jelas lewat
 * keadaan kosongnya, dan melempar di tengah ketikan akan menjatuhkan seluruh halaman.
 */
export async function searchOutletsAction(search: string): Promise<ComboboxPage> {
  const res = await searchOutletsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    // `hint` = kota, bukan kode: yang membedakan dua toko bernama mirip saat menyusun
    // RUTE adalah letaknya — itulah yang menentukan urutan kunjungan.
    options: res.data.content.map((o) => ({ value: o.id, label: o.name, hint: o.city })),
    total: res.data.metadata.totalElements,
  };
}
