import { PERMISSIONS } from "@anekasnack/constants";
import type { User } from "@anekasnack/types";
import {
  apiConflict,
  apiCreated,
  apiForbidden,
  apiNotFound,
  apiSuccess,
  apiUnauthorized,
  apiValidationFailed,
  pageOf,
} from "@/shared/api/response";
import { insertUser, listUsers, roleSummaryOf, userEmailTaken } from "@/server/mock-store";
import { can, currentUser } from "@/app/api/_lib/session";
import { validateCreateUserBody } from "./_validate";

/**
 * KLASTER MOCK. Meniru §4.1: `GET /users?role=&search=` (paginated) + `POST /users` → 201.
 * Keduanya dijaga `user:manage`, sama dengan `@PreAuthorize` di `UserController`.
 */

export async function GET(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.USER_MANAGE)) {
    return apiForbidden("Tidak punya izin user:manage", req);
  }

  const url = new URL(req.url);
  const role = (url.searchParams.get("role") ?? "").trim();
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
  const size = Math.max(1, Number(url.searchParams.get("size") ?? 20) || 20);

  let items = listUsers();
  // Nama role PERSIS, bukan substring — `UserRepository.search` memakai `r.name = :roleName`.
  if (role) items = items.filter((u) => u.role.name === role);
  // fullName ATAU email, keduanya lowercase — sama dengan pola `like` di repository.
  if (search) {
    items = items.filter(
      (u) =>
        u.fullName.toLowerCase().includes(search) || u.email.toLowerCase().includes(search),
    );
  }

  // Default `sort=createdAt,desc` (@PageableDefault di controller). Diurutkan di sini
  // supaya user yang baru dibuat benar-benar muncul di puncak seperti di backend.
  const sorted = [...items].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  const start = page * size;
  return apiSuccess(pageOf(sorted.slice(start, start + size), page, size, sorted.length), req);
}

export async function POST(req: Request) {
  const user = currentUser(req);
  if (!user) return apiUnauthorized("Sesi tidak valid", "AUTH_TOKEN_INVALID", req);
  if (!can(user, PERMISSIONS.USER_MANAGE)) {
    return apiForbidden("Tidak punya izin user:manage", req);
  }

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = validateCreateUserBody(raw);
  if (!result.ok) return apiValidationFailed("Validation failed", result.errors, req);

  const { email, password, fullName, phone, roleId } = result.body;

  // 409 MENEMBUS soft delete (§4.1): email bekas akun yang sudah dihapus tetap terpakai
  // selamanya. Itu konsekuensi sadar dari `users.email UNIQUE` global, bukan bug — dan
  // satu-satunya cara owner bisa menemuinya sebelum rilis adalah lewat jalur ini.
  if (userEmailTaken(email)) {
    return apiConflict(`User dengan email '${email}' sudah ada`, req);
  }

  const role = roleSummaryOf(roleId);
  // `roleId` tak dikenal → 404, bukan 400: backend melemparnya lewat findRole().
  if (!role) return apiNotFound(`Role ${roleId} tidak ditemukan`, req);

  const created: User = {
    id: crypto.randomUUID(),
    email,
    fullName,
    phone,
    role,
    // User baru LAHIR AKTIF — `CreateUserRequest` memang tak punya `isActive`, dan
    // akun yang lahir nonaktif tidak akan pernah bisa dipakai staf yang baru dibuatkan.
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
  };
  return apiCreated(insertUser(created, password), req);
}
