/**
 * State URL audit log viewer (§20, UC-O-24) — MURNI, tanpa `"use client"`/`server-only`.
 *
 * Seluruh filter hidup di URL supaya hasil penelusuran bisa dikirim ke orang lain dan
 * tombol Back mengembalikan tampilan yang sama, bukan daftar penuh — dan pada layar yang
 * dibuka justru saat ada sengketa, "kirimkan tautan ini" adalah bentuk pembuktian.
 *
 * Kelima filter di sini PERSIS yang dilayani `AuditLogController.list`. Tidak ditambahkan
 * filter buatan: Spring mengabaikan query param yang tak terdaftar **tanpa error**, jadi
 * saringan yang tidak dilayani backend akan tampak bekerja lalu diam-diam melaporkan
 * seluruh riwayat.
 */
import type { AuditAction } from "@anekasnack/types";
import { AUDIT_ACTIONS } from "@anekasnack/constants";

/** Sama dengan `@PageableDefault(size = 20)` di controller. */
export const AUDIT_LOGS_PAGE_SIZE = 20;

export interface AuditLogQuery {
  entityType: string;
  action: AuditAction | "";
  userId: string;
  dateFrom: string;
  dateTo: string;
  page: number;
}

export const EMPTY_AUDIT_LOG_QUERY: AuditLogQuery = {
  entityType: "",
  action: "",
  userId: "",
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

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** UUID rusak DIBUANG: backend membalas 400, dan satu huruf salah menjatuhkan layar. */
const uuidOf = (raw: RawParam): string => {
  const value = firstOf(raw);
  return UUID_SHAPE.test(value) ? value : "";
};

export function parseAuditLogQuery(sp: Record<string, RawParam>): AuditLogQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  const action = firstOf(sp.action) as AuditAction;

  const dateFrom = dateOf(sp.dateFrom);
  const dateTo = dateOf(sp.dateTo);

  return {
    /*
     * entityType TIDAK disaring terhadap katalog. Ia `varchar` bebas di backend, dan
     * penulis baru bisa lahir kapan saja — membuang nilai yang belum ada di katalog klien
     * berarti saringan untuk entitas terbaru diam-diam tidak berlaku, dan layar memajang
     * SELURUH riwayat sambil terlihat tersaring.
     */
    entityType: firstOf(sp.entityType),
    // Aksi lain halnya: katalognya ditegakkan CHECK constraint, jadi nilai asing pasti
    // ditolak 400 oleh Spring. Dibuang di sini supaya layarnya tidak ikut jatuh.
    action: AUDIT_ACTIONS.includes(action) ? action : "",
    userId: uuidOf(sp.userId),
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
 * yang terbaca sebagai "tidak ada perubahan tercatat" alih-alih "halaman 3 dari hasil
 * baru memang tidak ada".
 */
export function buildAuditLogsHref(
  current: AuditLogQuery,
  patch: Partial<AuditLogQuery> = {},
): string {
  const next: AuditLogQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.entityType) qs.set("entityType", next.entityType);
  if (next.action) qs.set("action", next.action);
  if (next.userId) qs.set("userId", next.userId);
  if (next.dateFrom) qs.set("dateFrom", next.dateFrom);
  if (next.dateTo) qs.set("dateTo", next.dateTo);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `/owner/audit-logs?${query}` : "/owner/audit-logs";
}

/** Apakah ada filter aktif — penentu munculnya tombol "Hapus filter". */
export const hasActiveFilter = (q: AuditLogQuery): boolean =>
  Boolean(q.entityType || q.action || q.userId || q.dateFrom || q.dateTo);
