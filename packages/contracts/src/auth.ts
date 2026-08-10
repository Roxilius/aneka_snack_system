/** Skema boundary auth (API_CONTRACT §2). */
import { z } from "zod";
import { uuidSchema } from "./common";

export const platformSchema = z.enum(["WEB", "MOBILE"]);

export const loginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  platform: platformSchema.default("MOBILE"),
  rememberMe: z.boolean().optional(),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

// Objek Permission (dari /roles & /permissions, §4.2) SELALU membawa `id`. Dipakai saat
// skema /roles dibangun; respons AUTH (§2.1/§2.3) memakai permission berupa STRING (bawah).
export const permissionSchema = z.object({
  id: uuidSchema,
  resource: z.string(),
  action: z.string(),
  // `.nullish()`: `permissions.description` nullable di DDL (V002) dan Jackson
  // menyerialkan komponen record yang null — `.optional()` akan menolak izin apa pun
  // yang tak berdeskripsi, dan kegagalannya menjatuhkan SELURUH daftar role.
  description: z.string().nullish(),
});

export const roleSchema = z.object({
  id: uuidSchema.optional(),
  name: z.string(),
  description: z.string().optional(),
  // Respons auth (login/`/auth/me`) → array string `resource:action` (§2.1/§2.3).
  permissions: z.array(z.string()),
});

/**
 * Respons `GET /roles` (§4.2) — `permissions` berupa OBJEK, bukan string.
 *
 * Skema TERSENDIRI, bukan `roleSchema` yang dilonggarkan: dua jalur ini benar-benar
 * mengirim bentuk yang berbeda, dan tiap respons HOMOGEN. Menerima keduanya di satu
 * skema akan membuat `/auth/me` lolos meski mengirim bentuk yang salah — padahal
 * payload itu sumber SELURUH gating RBAC, satu-satunya yang paling tidak boleh
 * dipercaya mentah.
 *
 * `id` di sini WAJIB (tidak seperti `roleSchema`): layar Pengguna memakainya sebagai
 * `roleId` saat menyimpan, dan role tanpa id tidak bisa dipilih.
 */
export const roleDetailSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  description: z.string().nullish(),
  permissions: z.array(permissionSchema),
});

/**
 * Tipe hasil parse `/roles` — sengaja dipakai apa adanya oleh layar, bukan dipaksa jadi
 * `Role` dari `@anekasnack/types`. `Role.description` tak mengenal `null`, sedangkan
 * jalur ini bisa mengirimkannya; memaksakan tipe BASE di sini berarti mengarang bentuk
 * yang tidak dikirim server.
 */
export type RoleDetailParsed = z.infer<typeof roleDetailSchema>;

export const userSchema = z.object({
  id: uuidSchema,
  email: z.string().email(),
  fullName: z.string(),
  // `.nullish()` bukan `.optional()`: Jackson menyerialkan komponen record yang null,
  // jadi backend nyata mengirim `phone: null` / `lastLoginAt: null` — bukan field yang
  // hilang. Skema `.optional()` akan menolak SETIAP baris daftar user.
  phone: z.string().nullish(),
  role: roleSchema,
  isActive: z.boolean().optional(),
  lastLoginAt: z.string().nullish(),
  /**
   * Dasar urutan default `createdAt,desc` pada `GET /users` (§4.1). `.optional()`, BUKAN
   * `.nullish()` seperti dua field di atas: `@CreationTimestamp` mengisinya untuk setiap
   * baris yang tersimpan, jadi ia tidak pernah `null` — hanya bisa absen pada respons
   * lama (`/auth/me` sebelum §4.1 menyertakannya).
   */
  createdAt: z.string().optional(),
});
export type UserParsed = z.infer<typeof userSchema>;

/** Body login: MOBILE membawa token; WEB hanya `user` (token di-strip). */
export const loginResultSchema = z.object({
  accessToken: z.string().optional(),
  refreshToken: z.string().optional(),
  accessExpiresIn: z.number().optional(),
  refreshExpiresIn: z.number().optional(),
  user: userSchema,
});

export const refreshResultSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  accessExpiresIn: z.number(),
  refreshExpiresIn: z.number(),
});
