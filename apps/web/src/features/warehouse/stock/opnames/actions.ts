"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, StockOpname } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { listBalancesAtLocationView, searchProductsView } from "./api/views";
import { rowsFromBalances, toSubmitValues } from "./form";
import type { OpnameDraftRow, OpnameFormValues } from "./types";

export type ActionResult =
  | { ok: true; opname?: StockOpname }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

/**
 * Simpan hasil hitung fisik.
 *
 * Server membandingkan `actualQty` dengan saldonya sendiri, lalu **menerbitkan movement
 * ADJUSTMENT untuk tiap selisih ≠ 0**. Karena itu saldo dan riwayat mutasi ikut berubah,
 * dan keduanya di-revalidasi bersama — termasuk dashboard gudang, yang memajang nilai
 * persediaan dan cacah mutasi hari ini.
 *
 * `/owner/trips` ikut karena opname van akhir trip inilah yang mengosongkan van dan
 * membuka jalan `POST /trips/{id}/close` (TECH_DEBT T-17).
 */
export async function createOpnameAction(
  values: OpnameFormValues,
  timeZone: string,
): Promise<ActionResult> {
  const res = await serverApiSend<StockOpname>(
    "/api/stock/opnames",
    "POST",
    toSubmitValues(values, timeZone),
  );
  if (!res.success) return failureOf(res);

  revalidatePath("/warehouse/stock/opnames");
  revalidatePath("/warehouse/stock/balances");
  revalidatePath("/warehouse/stock/movements");
  revalidatePath("/warehouse/dashboard");
  revalidatePath("/owner/trips");
  return { ok: true, opname: res.data ?? undefined };
}

/**
 * Muat baris hitung untuk sebuah lokasi.
 *
 * Server Action, bukan dimuat bersama halaman: lokasinya baru diketahui SETELAH pengguna
 * memilih, dan memuat saldo seluruh lokasi di muka berarti menarik data yang 90%-nya
 * tidak akan dipakai. Dipanggil ulang bila pengguna berganti lokasi.
 *
 * Mengembalikan `null` saat gagal supaya layar bisa membedakan "lokasi ini memang kosong"
 * dari "saldonya tidak bisa dimuat" — keduanya menghasilkan daftar kosong, dan hanya
 * yang pertama yang boleh dilanjutkan menjadi opname.
 */
export async function loadLocationRowsAction(
  locationId: string,
): Promise<{ rows: OpnameDraftRow[] } | null> {
  const res = await listBalancesAtLocationView(locationId);
  if (!res.ok) return null;
  return { rows: rowsFromBalances(res.data) };
}

/** Pemasok `fetcher` combobox "Tambah produk" — mencari DI SERVER. */
export async function searchProductsAction(search: string): Promise<ComboboxPage> {
  const res = await searchProductsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((p) => ({ value: p.id, label: p.name, hint: p.sku })),
    total: res.data.metadata.totalElements,
  };
}
