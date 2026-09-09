import "server-only";
import { z } from "zod";
import {
  permissionSchema,
  roleDetailSchema,
  type RoleDetailParsed,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";

/**
 * Read model layar Peran & Izin (§4.2). Keduanya mengembalikan `ApiResult<T>` (bukan
 * `T | null`) agar layar bisa membedakan "sesi habis" dari "server rusak".
 *
 * Kedua endpoint mengembalikan **List polos, bukan `PageResponse`** — 3 peran dan
 * ±70 izin, keduanya tanpa filter dan tanpa halaman. Mengarang `PageResponse` di sini
 * akan membuat layar merakit paginasi yang tidak ada di backend.
 */

/**
 * Seluruh peran beserta izin yang dimilikinya.
 *
 * Divalidasi `roleDetailSchema`, BUKAN `roleSchema`: jalur ini mengirim `permissions`
 * berupa OBJEK ber-`id` sedangkan jalur auth mengirim STRING, dan `id` itulah yang
 * dipakai layar ini untuk menyusun `permissionIds` saat menyimpan.
 *
 * Fungsi kembar dengan `listRolesView` milik layar Pengguna, sengaja DISALIN:
 * `features/*` dilarang saling impor, dan menurunkannya ke `shared/` berarti menaruh
 * pembacaan endpoint domain di lapisan yang tak boleh mengenal domain.
 */
export async function listRolesView(): Promise<ApiResult<RoleDetailParsed[]>> {
  return serverApiGet<RoleDetailParsed[]>("/api/roles", z.array(roleDetailSchema));
}

/**
 * KATALOG izin — seluruhnya, urut `resource, action`.
 *
 * Sumbernya WAJIB server, bukan `ALL_PERMISSIONS` di `@anekasnack/constants`: paket itu
 * cermin seed yang dipakai untuk gating di klien dan boleh memuat izin yang endpoint-nya
 * sudah dicabut. Layar ini merender kendali yang bisa DICENTANG — izin yang tak lagi ada
 * di server akan tampil sebagai kemampuan yang bisa diberikan, lalu ditolak 404 saat
 * disimpan.
 */
export async function listPermissionsView(): Promise<
  ApiResult<z.infer<typeof permissionSchema>[]>
> {
  return serverApiGet("/api/permissions", z.array(permissionSchema));
}
