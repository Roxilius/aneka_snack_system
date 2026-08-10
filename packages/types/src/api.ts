/**
 * Envelope respons API standar Aneka Snack (API_CONTRACT §1.1–1.2).
 * Wire JSON = camelCase; tanpa layer konversi snake↔camel.
 */
import type { ISODateString } from "./primitives";

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T | null;
  /** null bila sukses; selain itu `{ code }` — validasi 400 menambah `fields`. */
  errors: ApiErrorPayload | null;
  timestamp: ISODateString;
  path: string;
  status: number;
}

/**
 * `code` SELALU berarti kode error katalog §16.2 — tidak pernah nama field.
 *
 * Validasi 400 menaruh peta field→pesan di `fields`, bukan menyebarnya di samping
 * `code`: outlet punya field yang namanya persis `code`, dan bentuk lama membuat pesan
 * validasinya tak bisa dibedakan dari kode error.
 */
export type ApiErrorPayload = {
  code?: string;
  fields?: Record<string, unknown>;
} & Record<string, unknown>;

export interface PageMetadata {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface PageResponse<T> {
  content: T[];
  metadata: PageMetadata;
}

/** Query listing standar: `?page=0&size=20&sort=createdAt,desc`. */
export interface PageQuery {
  page?: number;
  size?: number;
  sort?: string;
  search?: string;
}
