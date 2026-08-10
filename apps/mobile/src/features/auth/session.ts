import type { SessionDeps } from "@/src/core/usecases/session";
import {
  authenticate,
  endSession,
  refreshTokens,
  restoreSession as restoreSessionUseCase,
} from "@/src/core/usecases/session";
import type { LoginCredentials } from "@/src/core/types";
import { secureStorage, STORAGE_KEYS } from "@/src/services/storage";
import { setAuthCallbacks } from "@/src/services/http/client";
import { resetAllStores } from "@/src/stores/reset-registry";
import { authApi } from "./api";
import { useAuthStore } from "./store";

/**
 * Orkestrasi sesi mobile (§5.2) — lapisan PERAKITAN.
 *
 * Aturan mainnya ada di `core/usecases/session.ts` (bebas framework, ber-test); di sini
 * port-nya tinggal diisi implementasi nyata. Deps dirakit LOKAL, bukan lewat
 * `core/container.ts`: impl-nya (`authApi`, store zustand) tinggal di `features/`,
 * sedangkan container berada di bawah features — menariknya ke sana akan membalik
 * arah dependensi. Pola yang sama dipakai `setAuthCallbacks` di services/http.
 */
const deps: SessionDeps = {
  api: authApi,
  tokens: {
    getAccessToken: () => secureStorage.get(STORAGE_KEYS.accessToken),
    getRefreshToken: () => secureStorage.get(STORAGE_KEYS.refreshToken),
    async saveTokens(accessToken, refreshToken) {
      if (accessToken) await secureStorage.set(STORAGE_KEYS.accessToken, accessToken);
      if (refreshToken) await secureStorage.set(STORAGE_KEYS.refreshToken, refreshToken);
    },
    saveUserId: (userId) => secureStorage.set(STORAGE_KEYS.userId, userId),
    clearAll: () => secureStorage.clearAll(),
  },
  state: {
    setUser: (user) => useAuthStore.getState().setUser(user),
    setStatus: (status) => useAuthStore.getState().setStatus(status),
    resetAll: resetAllStores,
  },
};

/** Daftarkan callback 401→refresh→retry→logout ke http client (dipanggil saat bootstrap). */
export function installAuthHandlers(): void {
  setAuthCallbacks({
    tryRefresh: () => refreshTokens(deps),
    onUnauthorized: () => void logout(),
  });
}

export function login(creds: LoginCredentials): Promise<void> {
  return authenticate(deps, creds);
}

export function logout(): Promise<void> {
  return endSession(deps);
}

/** Pulihkan sesi saat app start: ada token → resolve user via /auth/me. */
export function restoreSession(): Promise<void> {
  return restoreSessionUseCase(deps);
}
