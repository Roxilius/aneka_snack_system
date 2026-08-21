/**
 * State URL layar Cargo gudang (§6.2) — MURNI, tanpa `"use client"`/`server-only`.
 *
 * Seluruh keadaan layar hidup di URL: penyaringan status, halaman, dan panel buat-cargo.
 * Alasannya sama dengan `warehouse/stock/movements`: tampilan yang sedang dilihat bisa
 * dikirim ke staf lain, dan tombol Back mengembalikan tampilan itu alih-alih daftar penuh.
 *
 * RINCIAN kiriman TIDAK ada di sini: ia rute tersendiri (`/warehouse/cargo/[id]`) sejak
 * `GET /cargo/shipments/{id}` ada. Sebagai `?shipment=` ia hanya bisa menampilkan kiriman
 * yang kebetulan ikut di halaman daftar yang sedang dimuat.
 *
 * `status` adalah SATU-SATUNYA filter di sini karena `CargoController.list` hanya
 * melayani `tripId` dan `status` — dan `tripId` tak punya pemilih yang masuk akal di
 * layar gudang (kiriman dicari lewat kota tujuan, bukan lewat trip). Filter buatan
 * seperti "hanya yang berselisih" sengaja TIDAK ditambahkan: backend tidak melayaninya,
 * Spring mengabaikan query param asing **tanpa error**, dan menyaringnya di klien hanya
 * akan menyaring satu halaman sambil tetap melaporkan total seluruh data.
 */
import type { CargoStatus } from "@anekasnack/types";
import { CARGO_STATUSES } from "@anekasnack/constants";

export interface CargoQuery {
  status: CargoStatus | "";
  page: number;
}

export const EMPTY_CARGO_QUERY: CargoQuery = { status: "", page: 0 };

type RawParam = string | string[] | undefined;

const firstOf = (raw: RawParam): string =>
  (Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "")).trim();

export function parseCargoQuery(sp: Record<string, RawParam>): CargoQuery {
  const rawPage = Number.parseInt(firstOf(sp.page), 10);
  const status = firstOf(sp.status) as CargoStatus;

  return {
    // Nilai tak dikenal DIBUANG, bukan diteruskan: Spring membalas 400 untuk enum yang
    // tak cocok, sehingga satu huruf salah di URL menjatuhkan seluruh layar.
    status: CARGO_STATUSES.includes(status) ? status : "",
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 0,
  };
}

/**
 * Rakit URL daftar dari query + perubahan.
 *
 * `page` di-RESET ke 0 pada setiap perubahan filter kecuali perubahan `page` sendiri —
 * berpindah status saat berada di halaman 3 hampir selalu menghasilkan daftar kosong,
 * yang terbaca sebagai "tidak ada kiriman" alih-alih "halaman 3 dari hasil baru tak ada".
 *
 * Parameter panel (`new`, `topupRequestId`) sengaja TIDAK dibawa serta: ia dipakai justru
 * untuk MENUTUP panel, dan href tanpa keduanya adalah keadaan "daftar saja" dengan
 * penyaringan & halaman yang sedang dilihat tetap utuh.
 */
export function buildCargoHref(current: CargoQuery, patch: Partial<CargoQuery> = {}): string {
  const next: CargoQuery = {
    ...current,
    ...patch,
    page: "page" in patch ? (patch.page ?? 0) : 0,
  };

  const query = toQueryString(next);
  return query ? `/warehouse/cargo?${query}` : "/warehouse/cargo";
}

/** Bentuk query daftar — satu tempat, dipakai href daftar maupun href rincian. */
function toQueryString(q: CargoQuery): string {
  const qs = new URLSearchParams();
  if (q.status) qs.set("status", q.status);
  if (q.page > 0) qs.set("page", String(q.page));
  return qs.toString();
}

/**
 * Href daftar + panel buat-cargo — dipakai tombol "Buat cargo".
 *
 * Penyaringan & halaman yang sedang dilihat ikut terbawa supaya menutup panel
 * mengembalikan gudang ke tempatnya, bukan ke halaman 1 tanpa filter.
 */
export function buildCargoPanelHref(current: CargoQuery): string {
  const base = buildCargoHref(current, { page: current.page });
  return `${base}${base.includes("?") ? "&" : "?"}new=1`;
}

/**
 * Href RINCIAN satu kiriman, membawa serta penyaringan & halaman daftar yang sedang dilihat.
 *
 * Query itu tidak dipakai halaman rincian untuk memuat apa pun — ia memuat kirimannya dari
 * `id`. Yang dilayaninya adalah tautan KEMBALI: gudang yang sedang menelusuri kiriman
 * berselisih di halaman 3 akan terlempar ke halaman 1 tanpa filter setiap kali membuka satu
 * rincian, sehingga menelusuri daftar panjang jadi mustahil. Tombol Back peramban memang
 * memulihkannya, tapi ia bukan satu-satunya jalan orang keluar dari sebuah halaman — dan
 * tautan yang dikirim ke staf lain tidak membawa riwayat peramban siapa pun.
 */
export function buildCargoDetailHref(id: string, current: CargoQuery): string {
  const query = toQueryString(current);
  return query ? `/warehouse/cargo/${id}?${query}` : `/warehouse/cargo/${id}`;
}

/** Apakah ada filter aktif — penentu munculnya tautan "Hapus filter". */
export const hasActiveFilter = (q: CargoQuery): boolean => Boolean(q.status);
