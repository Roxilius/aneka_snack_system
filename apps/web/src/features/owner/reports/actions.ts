"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, ReportExport } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { errorCodeOf, messageFor } from "@/shared/api/errors";
import { toCreateExportPayload, validateExportForm, type ExportFormValues } from "./form";
import {
  listLocationsView,
  searchOutletsView,
  searchProductsView,
  searchSalesUsersView,
} from "./api/views";

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string; code?: string };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return { ok: false, error: messageFor(res), code: errorCodeOf(res) };
}

/**
 * Antrekan satu job ekspor (`POST /report-exports`, UC-O-26 §19).
 *
 * **Yang dikembalikan server adalah JOB, bukan berkas** — dan action ini sengaja tidak
 * meneruskannya ke pemanggil. Yang dibutuhkan layar hanyalah tahu bahwa jobnya lahir;
 * isinya akan muncul sendiri di daftar riwayat pada penyegaran berikutnya, dari satu
 * sumber yang sama dengan seluruh baris lain. Mengembalikan job di sini melahirkan sumber
 * KEDUA yang bisa menyimpang dari daftar — dan yang menyimpang adalah baris teratas,
 * yakni baris yang sedang diperhatikan owner.
 *
 * `revalidatePath` dipanggil supaya baris "Menunggu giliran" muncul SEKETIKA, tanpa
 * menunggu putaran `AutoRefresh` berikutnya: sepuluh detik diam setelah menekan tombol
 * terbaca seperti tombol yang tidak bekerja.
 */
export async function createReportExportAction(
  values: ExportFormValues,
): Promise<ActionResult> {
  // Pagar layar lebih dulu — jaring terakhir tetap di server, tapi kesalahan yang bisa
  // dilihat seketika tak perlu menunggu satu perjalanan ke sana.
  const rejection = validateExportForm(values);
  if (rejection) return { ok: false, error: rejection };

  const res = await serverApiSend<ReportExport>(
    "/api/report-exports",
    "POST",
    toCreateExportPayload(values),
  );
  if (!res.success) return failureOf(res);

  revalidatePath("/owner/reports");
  return { ok: true };
}

// ── Pemasok dropdown saringan ────────────────────────────────────────────────
//
// Keempatnya mengembalikan daftar KOSONG saat gagal, tidak melempar: dropdown yang jatuh
// akan menjatuhkan seluruh form ekspor, dan yang hilang bukan cuma satu saringan
// melainkan kemampuan membuat laporan sama sekali. Kegagalan yang paling mungkin di sini
// bahkan bukan gangguan — pemilih sales dijaga izin `user:manage` yang bisa saja tidak
// dimiliki pemegang `report:export`.

export async function searchOutletsAction(search: string): Promise<ComboboxPage> {
  const res = await searchOutletsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((outlet) => ({ value: outlet.id, label: outlet.name })),
    total: res.data.metadata.totalElements,
  };
}

export async function searchSalesUsersAction(search: string): Promise<ComboboxPage> {
  const res = await searchSalesUsersView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((user) => ({ value: user.id, label: user.fullName })),
    total: res.data.metadata.totalElements,
  };
}

export async function searchProductsAction(search: string): Promise<ComboboxPage> {
  const res = await searchProductsView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    // SKU ikut di label: dua produk bisa bernama mirip, dan yang membedakannya di gudang
    // adalah SKU-nya — sama seperti label yang dipakai di dalam berkas laporannya.
    options: res.data.content.map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` })),
    total: res.data.metadata.totalElements,
  };
}

/**
 * Lokasi stok — SATU-SATUNYA dropdown di layar ini yang menyaring di Server Action.
 *
 * `GET /stock/locations` membalas daftar polos tanpa paginasi maupun `search`, dan
 * lokasinya memang belasan. Menyaringnya di sini tetap menjaga janji "cari DI SERVER"
 * dari sisi browser: yang berpindah cuma tempat penyaringannya, bukan ke browser.
 */
export async function searchLocationsAction(search: string): Promise<ComboboxPage> {
  const res = await listLocationsView();
  if (!res.ok) return { options: [], total: 0 };
  const needle = search.trim().toLowerCase();
  const matched = needle
    ? res.data.filter((l) => l.name.toLowerCase().includes(needle))
    : res.data;
  return {
    options: matched.slice(0, COMBOBOX_PAGE_SIZE).map((l) => ({ value: l.id, label: l.name })),
    total: matched.length,
  };
}
