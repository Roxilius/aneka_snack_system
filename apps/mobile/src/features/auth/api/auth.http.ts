import { loginResultSchema, refreshResultSchema, userSchema } from "@anekasnack/contracts";
import { z } from "zod";
import { apiFetch } from "@/src/services/http/client";
import type { AuthApi } from "../types";

/** Impl auth REAL (Spring Boot, §2). Login MOBILE → body membawa token. */
export const authHttp: AuthApi = {
  async login(creds) {
    return apiFetch("/api/auth/login", loginResultSchema, {
      method: "POST",
      body: { ...creds, platform: "MOBILE" },
      skipAuthRetry: true,
    });
  },
  async refresh(refreshToken) {
    return apiFetch("/api/auth/refresh", refreshResultSchema, {
      method: "POST",
      body: { refreshToken },
      skipAuthRetry: true,
    });
  },
  async me() {
    return apiFetch("/api/auth/me", userSchema);
  },
  async logout() {
    await apiFetch("/api/auth/logout", z.unknown(), { method: "POST" });
  },
};
