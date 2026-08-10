import type { LoginCredentials } from "@/src/core/types";
import type { LoginResult, User } from "@anekasnack/types";

// Tipe kredensial dimiliki `core/` (dipakai usecase session); di-re-export di sini
// agar layar & api impl tetap mengimpor dari feature-nya sendiri.
export type { LoginCredentials } from "@/src/core/types";

/** Kontrak impl auth (dipenuhi auth.mock & auth.http, di-switch di api/index.ts). */
export interface AuthApi {
  login(creds: LoginCredentials): Promise<LoginResult>;
  refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }>;
  me(): Promise<User>;
  logout(): Promise<void>;
}

export type { User, LoginResult };
