/**
 * State URL daftar pergerakan stok (§5.2) — MURNI, tanpa `"use client"`/`server-only`.
 *
 * Seluruh filter hidup di URL supaya hasil penyaringan bisa dikirim ke staf lain dan
 * tombol Back mengembalikan tampilan yang sama, bukan daftar penuh.
 *
 * Kelima filter di sini adalah PERSIS yang dilayani `StockMovementController.list`.
 * Tidak ditambahkan filter buatan (mis. "hanya yang manual" atau "minggu ini") — Spring
 * mengabaikan query param yang tak terdaftar **tanpa error**, jadi filter yang tidak
 * dilayani backend akan tampak bekerja lalu diam-diam mengembalikan seluruh data.
 */
import type { MovementRefType } from "@anekasnack/types";
import { MOVEMENT_REF_TYPES } from "@anekasnack/constants";

/** Sama dengan `@PageableDefault(size = 20)` di controller. */
export const MOVEMENTS_PAGE_SIZE = 20;

export interface MovementQuery {
  productId: string;
  locationId: string;
  refType: MovementRefType | "";
  dateFrom: string;
  dateTo: string;
  page: number;
}

export const EMPTY_MOVEMENT_QUERY: MovementQuery = {
  productId: "",
  locationId: "",
  refType: "",
  dateFrom: "",
  dateTo: "",
  page: 0,
};

type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

/** `YYYY-MM-DD` — bentuk yang diterima `@DateTimeFormat(ISO.DATE)` di controller. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const dateOf = (raw: RawParam): string => {
  const value = firstOf(raw);
  return ISO_DATE.test(value) ? value : "";
};

export function parseMovementQuery(sp: Record<string, RawParam>): MovementQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  const refType = firstOf(sp.refType) as MovementRefType;

  const dateFrom = dateOf(sp.dateFrom);
  const dateTo = dateOf(sp.dateTo);

  return {
    productId: firstOf(sp.productId),
    locationId: firstOf(sp.locationId),
    // Nilai tak dikenal DIBUANG, bukan diteruskan: Spring membalas 400 untuk enum yang
    // tak cocok, sehingga satu huruf salah di URL menjatuhkan seluruh layar.
    refType: MOVEMENT_REF_TYPES.includes(refType) ? refType : "",
    dateFrom,
    // Rentang terbalik dikosongkan ujung atasnya, bukan ditukar diam-diam: menukar
    // membuat layar menampilkan rentang yang TIDAK diminta siapa pun dan terlihat benar.
    dateTo: dateFrom && dateTo && dateTo < dateFrom ? "" : dateTo,
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` sendiri —
 * berpindah filter saat berada di halaman 3 hampir selalu menghasilkan daftar kosong,
 * yang terbaca sebagai "tidak ada data" alih-alih "halaman 3 dari hasil baru tidak ada".
 */
export function buildMovementsHref(
  current: MovementQuery,
  patch: Partial<MovementQuery> = {},
): string {
  const next: MovementQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.productId) qs.set("productId", next.productId);
  if (next.locationId) qs.set("locationId", next.locationId);
  if (next.refType) qs.set("refType", next.refType);
  if (next.dateFrom) qs.set("dateFrom", next.dateFrom);
  if (next.dateTo) qs.set("dateTo", next.dateTo);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `/warehouse/stock/movements?${query}` : "/warehouse/stock/movements";
}

/** Apakah ada filter aktif — penentu munculnya tombol "Hapus filter". */
export const hasActiveFilter = (q: MovementQuery): boolean =>
  Boolean(q.productId || q.locationId || q.refType || q.dateFrom || q.dateTo);
