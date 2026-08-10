import { env } from "@/src/config/env";
import { authHttp } from "./auth.http";
import { authMock } from "./auth.mock";
import type { AuthApi } from "../types";

/**
 * Switch impl auth di lapisan TEPAT (§7b): auth dipanggil langsung sebelum sync engine,
 * jadi saklarnya di sini (bukan *.mock.ts tiap domain). Domain lain di-switch di sync engine.
 */
export const authApi: AuthApi = env.useMock ? authMock : authHttp;
