import "server-only";
import { cookies, headers } from "next/headers";
import { HEADERS } from "@anekasnack/constants";
import type { ApiResponse } from "@anekasnack/types";
import { LOCAL_ERROR_CODES, codeFromStatus, errorCodeOf, messageForCode } from "@/shared/api/errors";

/**
 * Klien BFF Next.js (Browser → Next server → Spring Boot). LAYER PERMANEN.
 *
 * - `API_BASE_URL` (server-only, BUKAN NEXT_PUBLIC_) menunjuk backend Spring Boot.
 *   Kosong → fallback ke host Next sendiri sehingga route `/api/*` (mock) yang melayani.
 *   ⇒ pindah ke backend asli cukup mengisi env, tanpa ubah kode layar. ("BE ready = isi env")
 * - Auth Aneka = cookie sesi OPAQUE `asnack_sid` (§2.5). BFF meneruskan cookie apa adanya
 *   ke backend (backend me-resolve cookie→JWT internal, §1.3) MAUPUN ke mock self-host.
 *   JWT tak pernah sampai ke browser.
 * - Backend memakai path kontrak TANPA prefix `/api` → strip `/api` saat mode eksternal.
 */

function externalBase(): string {
  return process.env.API_BASE_URL ?? "";
}

async function resolveBase(): Promise<{ base: string; external: boolean }> {
  const ext = externalBase();
  if (ext) return { base: ext.replace(/\/$/, ""), external: true };
  const host = (await headers()).get("host") ?? "localhost:3000";
  const protocol = host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";
  return { base: `${protocol}://${host}`, external: false };
}

/** Teruskan cookie sesi apa adanya (mode eksternal & mock sama-sama membaca cookie). */
async function authHeaders(): Promise<Record<string, string>> {
  const cookieStr = (await cookies()).toString();
  return cookieStr ? { Cookie: cookieStr } : {};
}

export interface ServerFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function serverApiFetch(
  path: string,
  options: ServerFetchOptions = {},
): Promise<Response> {
  const { body, headers: extraHeaders, ...init } = options;
  const { base, external } = await resolveBase();
  const auth = await authHeaders();

  const headersInit: HeadersInit = {
    // Tandai klien web (§ AuthCookieProperties BE) → auth via cookie sesi, bukan Bearer.
    [HEADERS.CLIENT_TYPE]: "web",
    ...(extraHeaders ?? {}),
    ...auth,
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
  };

  // Mock self-host melayani `/api/*`; backend Spring Boot pakai path TANPA `/api` → strip.
  const url = external ? `${base}${path.replace(/^\/api(?=\/)/, "")}` : `${base}${path}`;

  return fetch(url, {
    cache: "no-store",
    ...init,
    headers: headersInit,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

/**
 * Validator struktural (dipenuhi skema zod `@anekasnack/contracts`) — diketik lokal agar
 * layer server tak butuh dependency `zod`. Boundary memvalidasi data BE sebelum dipercaya.
 */
export interface ResponseValidator<T> {
  safeParse: (
    data: unknown,
  ) => { success: true; data: T } | { success: false; error: { issues: unknown } };
}

export interface ApiFailure {
  ok: false;
  /** 0 = permintaan tak pernah sampai (jaringan/DNS/backend mati). */
  status: number;
  /** Katalog §16.2 bila dari server; `LOCAL_ERROR_CODES` bila lahir di FE. */
  code: string;
  /** Sudah dalam bahasa Indonesia — layar boleh menampilkannya apa adanya. */
  message: string;
}

export type ApiResult<T> = { ok: true; data: T } | ApiFailure;

/**
 * GET untuk komposisi di Server Component.
 *
 * Sengaja BUKAN `T | null`: `null` meratakan "sesi habis", "server rusak", "jaringan
 * putus", dan "respons melanggar kontrak" menjadi satu nilai, sehingga tiap layar hanya
 * mampu menulis "gagal memuat". Bentuk Result mempertahankan `code` + pesan yang sudah
 * dipetakan `messageForCode`, sama seperti jalur mutasi (`serverApiSend` → `messageFor`).
 */
export async function serverApiGet<T>(
  path: string,
  schema?: ResponseValidator<T>,
): Promise<ApiResult<T>> {
  const fail = (status: number, code: string, serverMessage?: string): ApiFailure => ({
    ok: false,
    status,
    code,
    message: messageForCode(code, serverMessage),
  });

  let res: Response;
  try {
    res = await serverApiFetch(path);
  } catch {
    // Backend belum menyala / DNS gagal — bukan error HTTP, jadi tak punya status.
    return fail(0, LOCAL_ERROR_CODES.NETWORK_UNAVAILABLE);
  }

  const json = (await res.json().catch(() => null)) as ApiResponse<unknown> | null;
  if (!json || typeof json !== "object" || typeof json.success !== "boolean") {
    return fail(res.status, LOCAL_ERROR_CODES.CONTRACT_MISMATCH);
  }

  if (!res.ok || !json.success) {
    return fail(
      res.status,
      errorCodeOf(json) ?? codeFromStatus(res.status) ?? "",
      json.message,
    );
  }

  if (schema) {
    const parsed = schema.safeParse(json.data);
    if (!parsed.success) {
      console.error(`[serverApiGet] respons tak sesuai kontrak di ${path}`, parsed.error.issues);
      return fail(res.status, LOCAL_ERROR_CODES.CONTRACT_MISMATCH);
    }
    return { ok: true, data: parsed.data };
  }
  return { ok: true, data: json.data as T };
}

/** Envelope gagal buatan FE — bentuknya sama persis dengan balasan backend. */
function localFailureEnvelope<T>(path: string, status: number, code: string): ApiResponse<T> {
  return {
    success: false,
    message: messageForCode(code),
    data: null,
    errors: { code },
    timestamp: new Date().toISOString(),
    path,
    status,
  };
}

/**
 * Mutasi (POST/PUT/PATCH/DELETE) → kembalikan envelope penuh (cek success/message/errors).
 *
 * Backend mati atau balasan bukan JSON TIDAK dilempar sebagai exception: pemanggilnya
 * adalah Server Action yang kontraknya `{ ok:false, error }`, dan exception mentah di sana
 * muncul sebagai error overlay, bukan pesan di dalam form. Kegagalan itu dibungkus jadi
 * envelope `success:false` ber-`errors.code` supaya `messageFor`/`fieldErrorsOf` tetap jalan
 * — sejajar dengan `serverApiGet` yang sudah menanganinya sejak awal.
 *
 * Sengaja TETAP `ApiResponse<T>`, bukan `ApiResult<T>`: jalur mutasi butuh `errors` (map
 * field→pesan validasi 400) yang tidak punya tempat di `ApiResult`.
 */
export async function serverApiSend<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await serverApiFetch(path, { method, body });
  } catch {
    return localFailureEnvelope<T>(path, 0, LOCAL_ERROR_CODES.NETWORK_UNAVAILABLE);
  }

  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!json || typeof json !== "object" || typeof json.success !== "boolean") {
    return localFailureEnvelope<T>(path, res.status, LOCAL_ERROR_CODES.CONTRACT_MISMATCH);
  }
  return json;
}
