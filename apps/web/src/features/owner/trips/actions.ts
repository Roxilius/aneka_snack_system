"use server";

import { revalidatePath } from "next/cache";
import type { ApiResponse, Trip, TripSummary } from "@anekasnack/types";
import { serverApiSend } from "@/server/server-client";
import { errorCodeOf, fieldErrorsOf, messageFor } from "@/shared/api/errors";
import { COMBOBOX_PAGE_SIZE, type ComboboxPage } from "@/shared/lib/combobox";
import { getTripView, searchRoutesView, searchSalesUsersView } from "./api/views";
import { toSubmitValues } from "./form";
import type { TripFormValues } from "./types";

/**
 * Hasil Server Action trip.
 *
 * `code` ikut dibawa — bukan hanya pesan — karena dialog Tutup trip perlu MEMBEDAKAN
 * "trip ini sudah ditutup" (`TRIP_NOT_ACTIVE`, 422; owner cukup menutup dialog dan
 * menyegarkan halaman) dari "van belum kosong" yang menuntut pekerjaan gudang lebih
 * dulu. Mencocokkan string pesan untuk itu akan pecah begitu backend memperhalus
 * kalimatnya.
 */
export type ActionResult =
  | { ok: true; trip?: Trip }
  | { ok: false; error: string; code?: string; fieldErrors?: Record<string, string> };

function failureOf(res: ApiResponse<unknown>): ActionResult {
  return {
    ok: false,
    error: messageFor(res),
    code: errorCodeOf(res),
    fieldErrors: fieldErrorsOf(res),
  };
}

function revalidate(tripId?: string): void {
  revalidatePath("/owner/trips");
  if (tripId) revalidatePath(`/owner/trips/${tripId}`);
  /**
   * Daftar rute menampilkan "Dipakai trip" dan memakainya sebagai guard hapus, jadi ia
   * basi begitu trip lahir atau ditutup. Gudang juga: `/warehouse/trips` hanya memuat
   * trip yang belum selesai.
   */
  revalidatePath("/owner/routes");
  revalidatePath("/warehouse/trips");
}

/**
 * `timeZone` diterima sebagai ARGUMEN, bukan dibaca di sini.
 *
 * Server Action berjalan di server, dan server berjalan UTC (`UtcTimeZoneVerifier`
 * menolak boot bila bukan) — membacanya di sini akan mencatat setiap trip sebagai
 * dibuat di UTC, sehingga dokumen turunannya tampil 7 jam meleset dari induknya.
 * Nilainya berasal dari `deviceTimeZone()` di komponen klien.
 */
export async function createTripAction(
  values: TripFormValues,
  timeZone: string,
): Promise<ActionResult> {
  const res = await serverApiSend<Trip>("/api/trips", "POST", toSubmitValues(values, timeZone));
  if (!res.success) return failureOf(res);
  revalidate();
  return { ok: true, trip: res.data ?? undefined };
}

/**
 * Tutup trip — idempotent di backend, dan itu disengaja: penutupan menerbitkan nomor
 * dokumen serta mengunci status permanen, jadi pengiriman ulang akibat jaringan putus
 * tidak boleh melahirkan penutupan kedua.
 */
export async function closeTripAction(
  tripId: string,
  cashDeposited: number,
  notes: string,
  timeZone: string,
): Promise<ActionResult> {
  const trimmed = notes.trim();
  const res = await serverApiSend<unknown>(`/api/trips/${tripId}/close`, "POST", {
    cashDeposited,
    ...(trimmed ? { notes: trimmed } : {}),
    createdTz: timeZone,
  });
  if (!res.success) return failureOf(res);
  revalidate(tripId);
  return { ok: true };
}

/**
 * Ringkasan satu trip — dipanggil dialog Tutup SAAT DIBUKA, bukan saat daftar dimuat.
 *
 * Daftar hanya membawa `TripResponse`, yang memang tak punya `summary`. Memuatnya untuk
 * setiap baris berarti N+1 permintaan demi dialog yang jarang dibuka; memuatnya saat
 * dialog terbuka memberi angka yang benar dengan satu permintaan yang memang dibutuhkan.
 *
 * `null` saat gagal — dialog menampilkan "—" dan TIDAK menghitung selisih. Menebak nol
 * di sana akan memberi tahu owner bahwa ia menyetor kelebihan sebesar seluruh setorannya.
 */
export async function loadTripSummaryAction(tripId: string): Promise<TripSummary | null> {
  const res = await getTripView(tripId);
  return res.ok ? res.data.summary : null;
}

/**
 * Pemasok `fetcher` combobox sales.
 *
 * Server Action, bukan route BFF baru: ia dipanggil dari komponen klien saat pengguna
 * mengetik, dan lewat sini cookie sesi ikut apa adanya. Daftar kosong saat gagal —
 * dropdown yang tak bisa memuat sudah cukup jelas lewat keadaan kosongnya, dan melempar
 * di tengah ketikan akan menjatuhkan seluruh panel.
 */
export async function searchSalesUsersAction(search: string): Promise<ComboboxPage> {
  const res = await searchSalesUsersView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((u) => ({
      value: u.id,
      label: u.fullName,
      hint: u.email,
    })),
    total: res.data.metadata.totalElements,
  };
}

export async function searchRoutesAction(search: string): Promise<ComboboxPage> {
  const res = await searchRoutesView(search, COMBOBOX_PAGE_SIZE);
  if (!res.ok) return { options: [], total: 0 };
  return {
    options: res.data.content.map((r) => ({
      value: r.id,
      label: r.name,
      /**
       * Jumlah outlet ikut sebagai keterangan: rute TANPA outlet ditolak backend
       * (§6.1 E2), dan menunjukkannya di dropdown mencegah owner memilihnya lalu
       * ditolak setelah menekan Simpan.
       */
      hint: `${r.outletCount} outlet`,
    })),
    total: res.data.metadata.totalElements,
  };
}
