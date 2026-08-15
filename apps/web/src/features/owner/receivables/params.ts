/**
 * State URL layar Piutang & Umur Utang (UC-O-20). MURNI — tanpa `"use client"` dan tanpa
 * `server-only`.
 *
 * Sengaja terpisah dari `api/views.ts`: toolbar, paginasi, dan pemilih tanggal adalah
 * komponen KLIEN, dan mengimpor konstanta dari `views.ts` akan ikut menarik
 * `server-client.ts` (server-only) ke bundel browser — kegagalan build, bukan sekadar
 * kerapian. Alasan yang sama sudah ditulis di `owner/products/params.ts` dan
 * `owner/forecast/params.ts`.
 *
 * Keempat saringan di sini adalah PERSIS yang dilayani `GET /receivables/aging`. Tidak
 * ditambahkan saringan buatan: Spring mengabaikan query param yang tak terdaftar TANPA
 * error, jadi saringan yang tidak dilayani backend akan tampak bekerja lalu diam-diam
 * mengembalikan seluruh data.
 */
import { RECEIVABLE_AGING_BUCKETS, RECEIVABLE_AGING_STATUSES } from "@anekasnack/constants";
import type { Receivable } from "@anekasnack/types";

/** Sama dengan `@PageableDefault(size = 20)` di controller. */
export const RECEIVABLES_PAGE_SIZE = 20;

export const RECEIVABLES_PATHNAME = "/owner/receivables";

/**
 * Diturunkan dari konstantanya, bukan diketik ulang sebagai union literal: menambah
 * bucket kelima di `@anekasnack/constants` harus MERAHKAN peta label di bawah, bukan
 * lolos diam-diam sebagai kolom yang tak pernah dirender.
 */
export type AgingBucket = (typeof RECEIVABLE_AGING_BUCKETS)[number];
export type AgingStatus = (typeof RECEIVABLE_AGING_STATUSES)[number];

export const AGING_BUCKET_LABEL: Record<AgingBucket, string> = {
  DAYS_0_30: "0–30 hari",
  DAYS_31_60: "31–60 hari",
  DAYS_61_90: "61–90 hari",
  OVER_90: "> 90 hari",
};

/**
 * Label status piutang — mencakup KEEMPAT nilai `Receivable["status"]`, bukan hanya tiga
 * yang bisa disaring.
 *
 * `PAID` tidak pernah muncul di daftar aging (daftar itu daftar PEKERJAAN, §E1), tapi ia
 * muncul di halaman detail: `GET /receivables?outletId=` selalu membalas satu objek,
 * termasuk untuk outlet yang belum pernah bertransaksi. Peta yang hanya bertiga akan
 * membuat outlet sehat menampilkan sel kosong tepat di tempat statusnya seharusnya.
 */
export const RECEIVABLE_STATUS_LABEL: Record<Receivable["status"], string> = {
  PENDING: "Belum dibayar",
  PARTIAL: "Dibayar sebagian",
  OVERDUE: "Lewat jatuh tempo",
  PAID: "Lunas",
};

export interface ReceivablesQuery {
  outletId: string;
  status: AgingStatus | "";
  bucket: AgingBucket | "";
  /** `YYYY-MM-DD` — bentuk yang diterima `@DateTimeFormat(ISO.DATE)` di controller. */
  dueBefore: string;
  page: number;
}

export const EMPTY_RECEIVABLES_QUERY: ReceivablesQuery = {
  outletId: "",
  status: "",
  bucket: "",
  dueBefore: "",
  page: 0,
};

/** Nilai searchParams Next bisa berupa array bila kuncinya muncul dua kali di URL. */
type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Nilai tak dikenal DIBUANG, bukan diteruskan dan bukan pula dilempar.
 *
 * Meneruskannya membuat Spring membalas 400 untuk enum yang tak cocok, sehingga satu
 * huruf salah di URL menjatuhkan seluruh layar; melemparnya di sini menghasilkan hal yang
 * sama lebih awal. Yang tersisa adalah menampilkan daftar tanpa saringan itu — sama
 * dengan yang sudah dilakukan `parseMovementQuery`.
 */
export function parseReceivablesQuery(sp: Record<string, RawParam>): ReceivablesQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  const status = firstOf(sp.status) as AgingStatus;
  const bucket = firstOf(sp.bucket) as AgingBucket;
  const dueBefore = firstOf(sp.dueBefore);

  return {
    outletId: firstOf(sp.outletId),
    status: RECEIVABLE_AGING_STATUSES.includes(status) ? status : "",
    bucket: RECEIVABLE_AGING_BUCKETS.includes(bucket) ? bucket : "",
    dueBefore: ISO_DATE.test(dueBefore) ? dueBefore : "",
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/**
 * Rakit URL layar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan saringan kecuali perubahan `page` itu
 * sendiri: berpindah saringan saat berada di halaman 3 hampir selalu menghasilkan daftar
 * kosong, yang terbaca sebagai "tidak ada piutang" alih-alih "halaman 3 dari hasil baru
 * tidak ada".
 *
 * `pathname` bisa diganti karena halaman DETAIL memakai kontrak URL yang sama: baris
 * daftar menautkan seluruh saringan yang sedang aktif ke `/owner/receivables/{outletId}`,
 * dan tautan "kembali" di sana merakitnya lagi menjadi daftar yang persis ditinggalkan.
 * Tanpa itu, kembali dari detail selalu mendarat di daftar penuh halaman pertama.
 */
export function buildReceivablesHref(
  current: ReceivablesQuery,
  patch: Partial<ReceivablesQuery> = {},
  pathname: string = RECEIVABLES_PATHNAME,
): string {
  const next: ReceivablesQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const qs = new URLSearchParams();
  if (next.outletId) qs.set("outletId", next.outletId);
  if (next.status) qs.set("status", next.status);
  if (next.bucket) qs.set("bucket", next.bucket);
  if (next.dueBefore) qs.set("dueBefore", next.dueBefore);
  if (next.page > 0) qs.set("page", String(next.page));

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Tautan ke detail piutang satu outlet, MEMBAWA saringan & halaman yang sedang aktif. */
export const receivableDetailHref = (outletId: string, query: ReceivablesQuery): string =>
  buildReceivablesHref(query, { page: query.page }, `${RECEIVABLES_PATHNAME}/${outletId}`);

/** Tautan kembali ke daftar, mengembalikan saringan & halaman yang sama. */
export const receivablesListHref = (query: ReceivablesQuery): string =>
  buildReceivablesHref(query, { page: query.page });

/**
 * Apakah ada saringan aktif — penentu munculnya tombol "Hapus saringan", DAN penentu
 * kalimat keadaan kosong.
 *
 * `page` sengaja tidak dihitung: halaman 3 yang kosong bukan hasil penyaringan, dan
 * menawarkan "hapus saringan" di sana tidak memperbaiki apa pun.
 */
export const hasActiveFilter = (q: ReceivablesQuery): boolean =>
  Boolean(q.outletId || q.status || q.bucket || q.dueBefore);
