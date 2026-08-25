import { pageResponseSchema, quotationSchema } from "@anekasnack/contracts";
import { quotationsDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";
import { qs } from "@/src/shared/lib/query-string";

/**
 * `GET /quotations?outletId=&isReturned=false` (§8.2) — slip yang masih tertinggal di sebuah
 * outlet, sumber menu Balance stock.
 *
 * <b>Berlingkup OUTLET, bukan trip</b>, dan itu bukan pilihan gaya: konsinyasi ditinggal di
 * trip lalu dan diselesaikan pada kunjungan berikutnya, yang lazimnya trip yang BERBEDA.
 * Bertanya lewat `tripId` justru menyembunyikan dokumen yang dicari sales saat ia berdiri di
 * depan rak.
 *
 * <b>Ditarik per OUTLET saat kunjungannya dibuka</b>, bukan diborong untuk seluruh rute:
 * sales hanya membutuhkan satu outlet pada satu waktu, dan menarik semuanya berarti puluhan
 * permintaan di jaringan lapangan demi dokumen yang mungkin tak pernah dibuka hari itu.
 *
 * Hasilnya SELALU ditulis ke cache — itulah yang membuat menu ini tetap benar saat sinyal
 * hilang di tengah kunjungan.
 */
export async function refreshOpenQuotations(outletId: string): Promise<void> {
  const page = await apiFetch(
    `/api/quotations${qs({ outletId, isReturned: "false", page: 0, size: 50 })}`,
    pageResponseSchema(quotationSchema),
  );
  quotationsDao.replaceOpenForOutlet(outletId, page.content);
}
