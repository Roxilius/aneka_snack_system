/**
 * Konfigurasi runtime mobile. Backend belum siap → biarkan EXPO_PUBLIC_API_BASE_URL
 * kosong → app pakai MOCK (SQLite di-seed dari @anekasnack/mock, sync inert). Isi env
 * untuk beralih ke HTTP Spring Boot. ("BE ready = cukup isi env")
 */
const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ?? "";

export const env = {
  apiBaseUrl: API_BASE_URL,
  /** true bila tidak ada backend → pakai mock data. */
  useMock: API_BASE_URL.length === 0,
} as const;

export type Env = typeof env;
