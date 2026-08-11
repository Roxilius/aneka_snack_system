import { mockUsers } from "@anekasnack/mock";
import { ERROR_MESSAGES, isPlatformAllowedForRole } from "@anekasnack/constants";
import type { AuthApi, LoginCredentials } from "../types";
import type { LoginResult, User } from "@anekasnack/types";

/**
 * Impl auth MOCK — dipakai saat env.useMock (login sebelum sync, §7b). Password seed
 * = "password123". KLASTER MOCK: hapus saat BE siap (switch di api/index.ts beralih ke http).
 */
const MOCK_PASSWORD = "password123";

function findUser(email: string): User | undefined {
  return mockUsers.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
}

export const authMock: AuthApi = {
  async login(creds: LoginCredentials): Promise<LoginResult> {
    const user = findUser(creds.email);
    if (!user || creds.password !== MOCK_PASSWORD) {
      throw new Error("Email atau password salah");
    }
    /**
     * Aplikasi ini SELALU platform MOBILE, jadi yang diperiksa hanya rolenya: owner &
     * gudang bekerja di web. Diperiksa SESUDAH kredensial, meniru urutan
     * `LoginServiceImpl` — bila didahulukan, beda pesan antara "password salah" dan
     * "platform salah" membocorkan role sebuah email ke siapa pun yang mencoba.
     */
    if (!isPlatformAllowedForRole(user.role.name, "MOBILE")) {
      throw new Error(ERROR_MESSAGES.AUTH_PLATFORM_NOT_ALLOWED);
    }
    return {
      accessToken: `mock-access-${user.id}`,
      refreshToken: `mock-refresh-${user.id}`,
      accessExpiresIn: 3600,
      refreshExpiresIn: 2592000,
      user,
    };
  },
  async refresh(_refreshToken: string) {
    return { accessToken: `mock-access-refreshed`, refreshToken: `mock-refresh-refreshed` };
  },
  async me(): Promise<User> {
    // Mock: user pertama (sales) — mode nyata membaca /auth/me.
    const sales = mockUsers.find((u) => u.role.name === "SALES_STAFF");
    if (!sales) throw new Error("Mock user sales tidak ada");
    return sales;
  },
  async logout() {
    /* no-op mock */
  },
};
