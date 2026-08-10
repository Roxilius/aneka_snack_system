/** Nama header wire (§1.3, §3). Dipakai kedua app agar tak ada string magis. */
export const HEADERS = {
  AUTHORIZATION: "Authorization",
  IDEMPOTENCY_KEY: "X-Idempotency-Key",
  CLIENT_TYPE: "X-Client-Type",
  CONTENT_TYPE: "Content-Type",
  ACCEPT_LANGUAGE: "Accept-Language",
} as const;

/** Nama cookie sesi web (§2.5). Prod HTTPS memakai prefix `__Host-`. */
export const SESSION_COOKIE = "asnack_sid";
export const SESSION_COOKIE_SECURE = "__Host-asnack_sid";

/** Query listing standar. */
export const DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_SORT = "createdAt,desc";
