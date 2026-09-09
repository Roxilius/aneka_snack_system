"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, Outlet } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { searchPriceCodesView, searchProvincesView } from "./api/views";
import { toSubmitValues } from "./form";
import type { OutletFormValues } from "./types";

/**
 * Hasil Server Action outlet.
 *
 * `code` ikut dibawa — bukan hanya pesan — karena dialog Hapus perlu MEMBEDAKAN penolakan
 * yang bisa diselesaikan pengguna (`OUTLET_HAS_OUTSTANDING_RECEIVABLE` menuntut tagihan
 * dilunasi, `OUTLET_HAS_ACTIVE_TRIP` menunggu tripnya ditutup) dari kegagalan lain yang
 * layak dicoba ulang. Mencocokkan string pesan untuk itu akan pecah begitu backend
 * memperhalus kalimatnya.
 */
export type ActionResult =
  | { ok: true; outlet?: Outlet }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

function revalidate(): void {
  revalidatePath("/owner/outlets");
  // Nama outlet menumpang di kartu "Harga Khusus Outlet" pada detail produk, dan
  // daftar harga menyaring outlet terhapus — keduanya basi setelah perubahan ini.
  revalidatePath("/owner/products");
}

export async function createOutletAction(values: OutletFormValues): Promise<ActionResult> {
  const res = await serverApiSend<Outlet>("/api/outlets", "POST", toSubmitValues(values));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, outlet: res.data ?? undefined };
}

export async function updateOutletAction(
  id: string,
  values: OutletFormValues,
): Promise<ActionResult> {
  const res = await serverApiSend<Outlet>(`/api/outlets/${id}`, "PUT", toSubmitValues(values));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, outlet: res.data ?? undefined };
}

export async function deleteOutletAction(id: string): Promise<ActionResult> {
  const res = await serverApiSend<null>(`/api/outlets/${id}`, "DELETE");
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true };
}

/**
 * Pemasok `fetcher` combobox provinsi.
 *
 * Server Action, bukan route BFF baru: ia dipanggil dari komponen klien saat pengguna
 * mengetik, dan lewat sini cookie sesi ikut apa adanya tanpa perlu endpoint tambahan.
 * Daftar kosong saat gagal — dropdown yang tak bisa memuat sudah cukup jelas lewat
 * keadaan kosongnya, dan melempar di tengah ketikan akan menjatuhkan seluruh panel.
 */
export async function searchProvincesAction(search: string): Promise<ComboboxPage> {
  const res = await searchProvincesView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((p) => ({ value: p.id, label: p.name, hint: p.code })),
    total: res.data.metadata.totalElements,
  };
}

/**
 * Pemasok `fetcher` combobox price code (§4.6) — titik assign SATU-SATUNYA.
 *
 * `COMBOBOX_PAGE_SIZE` diimpor dari `@/shared/lib/combobox` (modul MURNI), bukan dari
 * `@/shared/ui/combobox`: nilai yang diekspor modul `"use client"` tidak sampai utuh ke
 * Server Action, sehingga `size` tak jadi dikirim dan endpoint memakai default 20.
 * Bug itu pernah lolos ke layar dan baru terlihat saat popover dibuka.
 */
export async function searchPriceCodesAction(search: string): Promise<ComboboxPage> {
  const res = await searchPriceCodesView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    // `hint` = kode, seperti kode BPS pada provinsi: owner menyebut daftar harga dengan
    // kodenya ("pakai A"), jadi kodenya harus terbaca tanpa membuka detail.
    options: res.data.content.map((c) => ({ value: c.id, label: c.name, hint: c.code })),
    total: res.data.metadata.totalElements,
  };
}
