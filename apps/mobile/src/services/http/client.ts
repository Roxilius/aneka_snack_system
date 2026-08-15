/**
 * HTTP client tipis untuk backend Aneka. Memvalidasi envelope ApiResponse<T> memakai
 * zod inline; `data` di-narrow oleh dataSchema (@anekasnack/contracts). Dipakai lapisan
 * *.http.ts tiap fitur & sync engine.
 * Alur 401 → refresh single-flight → retry → logout (§5.2). Callback-nya didaftarkan
 * lapisan auth via `setAuthCallbacks()` agar services TIDAK mengimpor features.
 */
import { HEADERS } from "@anekasnack/constants";
import { z } from "zod";
import { env } from "@/src/config/env";
import { secureStorage, STORAGE_KEYS } from "@/src/services/storage";
import type { AuthRefreshPort } from "@/src/core/ports";
import {
  createSingleFlightRefresh,
  type SingleFlightRefresh,
} from "@/src/core/usecases/single-flight-refresh";

const envelopeSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.unknown(),
  errors: z.unknown(),
});

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** UUID idempotensi (X-Idempotency-Key) untuk mutasi create/payment (§3). */
  idempotencyKey?: string;
  signal?: AbortSignal;
  /** Internal: matikan alur refresh-401 (dipakai request /auth/refresh itu sendiri). */
  skipAuthRetry?: boolean;
}

let authCallbacks: AuthRefreshPort | null = null;
let refresher: SingleFlightRefresh | null = null;

/**
 * Didaftarkan lapisan auth saat bootstrap (features/auth/session.installAuthHandlers).
 *
 * Koordinator single-flight dirakit DI SINI, bukan lewat `core/container.ts` — container
 * mengimpor adapter yang mengimpor client ini, jadi menariknya dari sana akan membuat
 * siklus. Port-nya sudah cukup memutus arah dependensi: `services/http` tak pernah
 * mengimpor `features`.
 */
export function setAuthCallbacks(cb: AuthRefreshPort): void {
  authCallbacks = cb;
  refresher = createSingleFlightRefresh({ auth: cb });
}

/** Banyak 401 bersamaan → satu panggilan refresh saja (logic + test di core/usecases). */
async function runRefreshOnce(): Promise<boolean> {
  return refresher ? refresher.run() : false;
}

async function authHeader(): Promise<Record<string, string>> {
  const token = await secureStorage.get(STORAGE_KEYS.accessToken);
  return token ? { [HEADERS.AUTHORIZATION]: `Bearer ${token}` } : {};
}

export async function apiFetch<TSchema extends z.ZodTypeAny>(
  path: string,
  dataSchema: TSchema,
  { method = "GET", body, idempotencyKey, signal, skipAuthRetry }: RequestOptions = {},
): Promise<z.infer<TSchema>> {
  const buildHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(await authHeader()),
    };
    if (idempotencyKey) headers[HEADERS.IDEMPOTENCY_KEY] = idempotencyKey;
    return headers;
  };
  const send = (headers: Record<string, string>): Promise<Response> =>
    fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });

  let headers = await buildHeaders();
  let res = await send(headers);

  // 401 pada request ber-Authorization → refresh sekali lalu ulangi (§5.2).
  // Guard `Authorization`: login gagal (tanpa bearer) tidak memicu logout global.
  if (res.status === 401 && headers[HEADERS.AUTHORIZATION] && !skipAuthRetry) {
    if (await runRefreshOnce()) {
      headers = await buildHeaders();
      res = await send(headers);
    }
    if (res.status === 401) authCallbacks?.onUnauthorized();
  }

  const json: unknown = await res.json().catch(() => null);
  const envParsed = envelopeSchema.safeParse(json);
  if (!envParsed.success) {
    throw new ApiError("Respons server tidak valid", res.status, envParsed.error.issues);
  }
  const envelope = envParsed.data;
  if (!envelope.success) {
    throw new ApiError(envelope.message || "Permintaan gagal", res.status, envelope.errors);
  }

  const dataParsed = dataSchema.safeParse(envelope.data);
  if (!dataParsed.success) {
    /**
     * `data: null` pada respons SUKSES bukan selalu kegagalan.
     *
     * Sebagian endpoint memang menjawab "tidak ada", dan itu keadaan normal — mis.
     * `GET /trips/current` saat sales sedang antar-trip. Yang memutuskan bukan client ini
     * melainkan SKEMA PEMANGGIL: bila skemanya menerima null, ia sudah lolos di baris atas
     * dan tak pernah sampai ke sini. Bila tidak, null memang kekosongan yang tak diduga —
     * dan pesan server lebih berguna daripada "bentuk data tidak sesuai".
     */
    if (envelope.data === null || envelope.data === undefined) {
      throw new ApiError(envelope.message || "Permintaan gagal", res.status, envelope.errors);
    }
    throw new ApiError("Bentuk data tidak sesuai", res.status, dataParsed.error.issues);
  }
  return dataParsed.data;
}
