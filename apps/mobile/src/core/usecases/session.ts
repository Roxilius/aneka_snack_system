import type { AuthApiPort, SessionStatePort, TokenStoragePort } from "../ports";
import type { LoginCredentials } from "../types";

export interface SessionDeps {
  api: AuthApiPort;
  tokens: TokenStoragePort;
  state: SessionStatePort;
}

/**
 * Orkestrasi sesi mobile (API_CONTRACT §5.2) — bebas framework, bisa diuji di Node.
 *
 * Semua fungsi di sini menyentuh keamanan: token tersimpan di perangkat yang dipakai
 * Sales di lapangan, kadang bergantian. Karena itu aturannya ketat dan diuji.
 */

/** Login: simpan token, catat userId, tandai sesi aktif. */
export async function authenticate(deps: SessionDeps, creds: LoginCredentials): Promise<void> {
  const result = await deps.api.login(creds);
  await deps.tokens.saveTokens(result.accessToken, result.refreshToken);
  if (result.user.id) await deps.tokens.saveUserId(result.user.id);
  deps.state.setUser(result.user);
}

/**
 * Logout. Pemberitahuan ke server bersifat best-effort — bila jaringan mati, sesi
 * LOKAL tetap WAJIB dibersihkan. Kalau tidak, tombol keluar seolah gagal dan token
 * tertinggal di perangkat yang mungkin dipegang orang lain.
 */
export async function endSession(deps: SessionDeps): Promise<void> {
  try {
    await deps.api.logout();
  } catch {
    /* abaikan kegagalan jaringan — pembersihan lokal tetap jalan */
  }
  await deps.tokens.clearAll();
  deps.state.resetAll();
}

/**
 * Pulihkan sesi saat app start. Tanpa access token, JANGAN memanggil `/auth/me` —
 * langsung tandai unauthenticated (hemat satu round-trip saat cold start offline).
 * Token ada tapi ditolak ⇒ token basi: bersihkan, jangan biarkan menggantung.
 */
export async function restoreSession(deps: SessionDeps): Promise<void> {
  const token = await deps.tokens.getAccessToken();
  if (!token) {
    deps.state.setStatus("unauthenticated");
    return;
  }
  try {
    deps.state.setUser(await deps.api.me());
  } catch {
    await deps.tokens.clearAll();
    deps.state.setStatus("unauthenticated");
  }
}

/**
 * Tukar refresh token (dipanggil koordinator single-flight saat 401).
 *
 * Backend memakai refresh token ROTATION: sekali dipakai, token lama batal. Karena itu
 * KEDUA token hasil tukar wajib tersimpan — menyimpan access token saja akan membuat
 * refresh berikutnya mengirim token yang sudah mati dan mencabut sesi.
 *
 * Gagal ⇒ `false` TANPA membersihkan storage: kegagalan jaringan sesaat tidak boleh
 * memaksa Sales login ulang. Keputusan logout ada di pemanggil (`onUnauthorized`).
 */
export async function refreshTokens(deps: SessionDeps): Promise<boolean> {
  const refreshToken = await deps.tokens.getRefreshToken();
  if (!refreshToken) return false;
  try {
    const tokens = await deps.api.refresh(refreshToken);
    await deps.tokens.saveTokens(tokens.accessToken, tokens.refreshToken);
    return true;
  } catch {
    return false;
  }
}
