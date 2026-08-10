import "server-only";
import { z } from "zod";
import type { PageResponse, User } from "@anekasnack/types";
import {
  pageResponseSchema,
  roleDetailSchema,
  userSchema,
  type RoleDetailParsed,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { USERS_PAGE_SIZE, type UserQuery } from "../params";

/**
 * Read model layar Pengguna (§4.1–4.2). Setiap fungsi mengembalikan `ApiResult<T>` (bukan
 * `T | null`) agar layar bisa membedakan "sesi habis" dari "server rusak" — lihat
 * komentar panjang di `server-client.ts`.
 */

const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listUsersView(query: UserQuery): Promise<ApiResult<PageResponse<User>>> {
  const path = `/api/users${qs({
    page: query.page,
    size: USERS_PAGE_SIZE,
    search: query.search || undefined,
    role: query.roleName || undefined,
    // Sama dengan @PageableDefault di `UserController` — disebut eksplisit supaya
    // urutannya tidak diam-diam berubah bila default backend suatu saat digeser.
    sort: "createdAt,desc",
  })}`;
  return serverApiGet<PageResponse<User>>(path, pageResponseSchema(userSchema));
}

/**
 * Seluruh peran (§4.2) — pemasok dropdown filter & isian peran di panel.
 *
 * `GET /roles` mengembalikan **List polos, bukan paginated**, jadi skemanya array biasa
 * dan penyempitannya dilakukan di Server Action. Mengarang `PageResponse` di sini akan
 * membuat layar merakit paginasi yang tidak ada di backend.
 *
 * Divalidasi `roleDetailSchema`, BUKAN `roleSchema`: jalur ini mengirim `permissions`
 * berupa OBJEK sedangkan jalur auth mengirim STRING. Keduanya sengaja punya skema
 * sendiri — lihat komentarnya di `packages/contracts/src/auth.ts`.
 */
export async function listRolesView(): Promise<ApiResult<RoleDetailParsed[]>> {
  return serverApiGet<RoleDetailParsed[]>("/api/roles", z.array(roleDetailSchema));
}
