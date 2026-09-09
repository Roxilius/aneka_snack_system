import { NextResponse } from "next/server";
import { serverApiFetch } from "@/server/server-client";

/**
 * Proxy unduhan berkas ekspor (UC-O-26 §19). **Satu-satunya jalur BINER di `apps/web`.**
 *
 * Browser tidak bisa memanggil Spring Boot langsung: `API_BASE_URL` server-only dan sesi
 * `asnack_sid` httpOnly. `serverApiFetch` adalah satu-satunya fungsi di `server-client.ts`
 * yang mengembalikan `Response` mentah — `serverApiGet`/`serverApiSend` keduanya selalu
 * memanggil `res.json()` dan karena itu tidak bisa dipakai untuk berkas.
 *
 * **BUKAN klaster mock.** Ia berdiri di bawah `(owner)`, bukan `src/app/api/**`, dan itu
 * disengaja: yang di sana adalah route mock yang daftarnya beku sejak 13 Agu 2026,
 * sedangkan yang di sini jalur permanen yang tetap dibutuhkan setelah backend menyala.
 * `route-permissions.test.ts` hanya mengumpulkan direktori ber-`page.tsx`, jadi berkas ini
 * tidak perlu didaftarkan di `nav-config` maupun `UNLISTED_ROUTE_PERMISSIONS` — dan tidak
 * boleh, sebab ia bukan halaman. Otorisasinya tetap `@PreAuthorize('report:export')` +
 * pemeriksaan pemilik job di backend; di sini tak ada gate yang perlu ditiru.
 *
 * Tiga hal yang membentuknya:
 *
 * (a) **Body diteruskan sebagai STREAM**, bukan `await res.arrayBuffer()`. Mem-buffer
 *     berarti seluruh workbook menetap di memori server Next untuk setiap unduhan yang
 *     berjalan — pada berkas puluhan megabyte dan beberapa owner sekaligus, yang jatuh
 *     adalah server web, bukan backend.
 *
 * (b) **`Content-Type` dan `Content-Disposition` DITERUSKAN dari backend**, tidak dirakit
 *     ulang di sini. Dua tempat yang menyusun nama berkas pasti menyimpang suatu hari, dan
 *     yang menyimpang adalah nama berkas yang diserahkan ke akuntan.
 *
 * (c) **Kegagalan jadi REDIRECT ber-pesan, bukan diteruskan apa adanya.** Backend membalas
 *     envelope JSON untuk 404/409/410, dan tautan `<a download>` yang menerimanya akan
 *     menyimpan JSON itu sebagai berkas `.xlsx` — yang lalu dibuka Excel sebagai berkas
 *     rusak, tanpa satu pun pesan yang menjelaskan apa yang terjadi.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let res: Response;
  try {
    res = await serverApiFetch(`/api/report-exports/${id}/download`);
  } catch {
    return redirectWithError(request, "NETWORK_UNAVAILABLE");
  }

  if (!res.ok || !res.body) {
    return redirectWithError(request, await codeOf(res));
  }

  return new Response(res.body, {
    headers: {
      "Content-Type":
        res.headers.get("content-type") ??
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": res.headers.get("content-disposition") ?? "attachment",
      // Berkas laporan keuangan tidak boleh mengendap di cache perantara mana pun.
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Kode error dari envelope backend.
 *
 * Membaca body yang gagal di-parse TIDAK melempar: yang sedang ditangani di sini justru
 * jalur kegagalan, dan pembaca yang ikut gagal akan mengubah 410 yang bisa dijelaskan
 * menjadi error overlay yang tidak.
 */
async function codeOf(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as { errors?: { code?: string } } | null;
    return json?.errors?.code ?? String(res.status);
  } catch {
    return String(res.status);
  }
}

function redirectWithError(request: Request, code: string): NextResponse {
  const url = new URL("/owner/reports", request.url);
  url.searchParams.set("downloadError", code);
  return NextResponse.redirect(url);
}
