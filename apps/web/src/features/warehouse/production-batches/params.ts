/**
 * State URL daftar batch produksi (§5.1) — MURNI.
 *
 * Ketiga filter di sini PERSIS yang dilayani `ProductionBatchController.list`
 * (`productId`, `dateFrom`, `dateTo`). Tidak ditambahkan filter buatan: Spring
 * mengabaikan query param yang tak terdaftar **tanpa error**, sehingga filter yang tak
 * dilayani backend akan tampak bekerja lalu diam-diam mengembalikan seluruh data.
 */

/** Sama dengan `@PageableDefault(size = 20)` di controller. */
export const BATCHES_PAGE_SIZE = 20;

export interface BatchQuery {
  productId: string;
  dateFrom: string;
  dateTo: string;
  page: number;
}

export const EMPTY_BATCH_QUERY: BatchQuery = {
  productId: "",
  dateFrom: "",
  dateTo: "",
  page: 0,
};

type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

/** `YYYY-MM-DD` — bentuk yang diterima `@DateTimeFormat(ISO.DATE)`. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const dateOf = (raw: RawParam): string => {
  const value = firstOf(raw);
  return ISO_DATE.test(value) ? value : "";
};

export function parseBatchQuery(sp: Record<string, RawParam>): BatchQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  const dateFrom = dateOf(sp.dateFrom);
  const dateTo = dateOf(sp.dateTo);

  return {
    productId: firstOf(sp.productId),
    dateFrom,
    // Rentang terbalik dikosongkan ujung atasnya, bukan ditukar diam-diam: menukar
    // membuat layar menampilkan rentang yang TIDAK diminta siapa pun dan terlihat benar.
    dateTo: dateFrom && dateTo && dateTo < dateFrom ? "" : dateTo,
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/** `page` di-RESET pada setiap perubahan filter kecuali perubahan `page` itu sendiri. */
export function buildBatchesHref(current: BatchQuery, patch: Partial<BatchQuery> = {}): string {
  const next: BatchQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.productId) qs.set("productId", next.productId);
  if (next.dateFrom) qs.set("dateFrom", next.dateFrom);
  if (next.dateTo) qs.set("dateTo", next.dateTo);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `/warehouse/production-batches?${query}` : "/warehouse/production-batches";
}

export const hasActiveFilter = (q: BatchQuery): boolean =>
  Boolean(q.productId || q.dateFrom || q.dateTo);
