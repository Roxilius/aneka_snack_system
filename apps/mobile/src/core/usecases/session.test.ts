import { describe, expect, it, vi } from "vitest";
import { authenticate, endSession, refreshTokens, restoreSession } from "./session";
import type { SessionDeps } from "./session";
import { fakeAuthApi, fakeSessionState, fakeTokenStorage, makeUser } from "./fakes";
import type { AuthApiPort } from "../ports";

function setup(opts: { api?: Partial<AuthApiPort>; access?: string; refresh?: string } = {}) {
  const api = fakeAuthApi(opts.api);
  const tokens = fakeTokenStorage({ access: opts.access, refresh: opts.refresh });
  const state = fakeSessionState();
  return { deps: { api, tokens, state } as SessionDeps, api, tokens, state };
}

const CREDS = { email: "sales@anekasnack.com", password: "password123" };

describe("authenticate", () => {
  it("menyimpan kedua token, userId, dan menandai sesi aktif", async () => {
    const { deps, tokens, state } = setup();

    await authenticate(deps, CREDS);

    expect(tokens.store).toMatchObject({ access: "AT1", refresh: "RT1", userId: "U1" });
    expect(state.seen.status).toBe("authenticated");
    expect(state.seen.user?.id).toBe("U1");
  });

  it("kegagalan login tidak menulis apa pun", async () => {
    const { deps, tokens, state } = setup({
      api: { login: vi.fn(async () => Promise.reject(new Error("401"))) },
    });

    await expect(authenticate(deps, CREDS)).rejects.toThrow("401");
    expect(tokens.cleared()).toBe(true);
    expect(state.seen.status).toBeNull();
  });
});

describe("endSession", () => {
  it("membersihkan token dan mereset store", async () => {
    const { deps, tokens, state } = setup({ access: "AT1", refresh: "RT1" });

    await endSession(deps);

    expect(tokens.cleared()).toBe(true);
    expect(state.seen.resets).toBe(1);
  });

  it("SELALU membersihkan lokal meski panggilan logout ke server gagal", async () => {
    // Kalau kegagalan jaringan membatalkan pembersihan, token tertinggal di perangkat
    // yang mungkin dipegang orang lain — tombol keluar seolah tidak bekerja.
    const { deps, tokens, state } = setup({
      access: "AT1",
      refresh: "RT1",
      api: { logout: vi.fn(async () => Promise.reject(new Error("jaringan mati"))) },
    });

    await expect(endSession(deps)).resolves.toBeUndefined();
    expect(tokens.cleared()).toBe(true);
    expect(state.seen.resets).toBe(1);
  });
});

describe("restoreSession", () => {
  it("tanpa access token: langsung unauthenticated TANPA memanggil /auth/me", async () => {
    const { deps, api, state } = setup();

    await restoreSession(deps);

    expect(api.me).not.toHaveBeenCalled();
    expect(state.seen.status).toBe("unauthenticated");
  });

  it("token valid: memulihkan user", async () => {
    const { deps, state } = setup({
      access: "AT1",
      api: { me: vi.fn(async () => makeUser({ id: "U9" })) },
    });

    await restoreSession(deps);

    expect(state.seen.user?.id).toBe("U9");
    expect(state.seen.status).toBe("authenticated");
  });

  it("token ditolak: bersihkan storage, jangan biarkan menggantung", async () => {
    const { deps, tokens, state } = setup({
      access: "AT-basi",
      refresh: "RT-basi",
      api: { me: vi.fn(async () => Promise.reject(new Error("401"))) },
    });

    await restoreSession(deps);

    expect(tokens.cleared()).toBe(true);
    expect(state.seen.status).toBe("unauthenticated");
  });
});

describe("refreshTokens", () => {
  it("tanpa refresh token: false tanpa memanggil server", async () => {
    const { deps, api } = setup({ access: "AT1" });

    expect(await refreshTokens(deps)).toBe(false);
    expect(api.refresh).not.toHaveBeenCalled();
  });

  it("menyimpan KEDUA token hasil rotation", async () => {
    // Backend membatalkan refresh token lama begitu dipakai. Menyimpan access token
    // saja membuat refresh berikutnya mengirim token mati dan mencabut sesi.
    const { deps, tokens } = setup({ access: "AT1", refresh: "RT1" });

    expect(await refreshTokens(deps)).toBe(true);
    expect(tokens.store).toMatchObject({ access: "AT2", refresh: "RT2" });
  });

  it("gagal: false TANPA membersihkan storage", async () => {
    // Kegagalan jaringan sesaat tidak boleh memaksa Sales login ulang di lapangan.
    const { deps, tokens } = setup({
      access: "AT1",
      refresh: "RT1",
      api: { refresh: vi.fn(async () => Promise.reject(new Error("timeout"))) },
    });

    expect(await refreshTokens(deps)).toBe(false);
    expect(tokens.store).toMatchObject({ access: "AT1", refresh: "RT1" });
  });
});
