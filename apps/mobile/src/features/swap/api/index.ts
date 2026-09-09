import { pageResponseSchema, quotationSchema } from "@anekasnack/contracts";
import { quotationsDao } from "@/src/db/dao";
import { apiFetch } from "@/src/services/http/client";
import { qs } from "@/src/shared/lib/query-string";

/**
 * `GET /quotations?outletId=` (§8.2) — SELURUH slip sebuah outlet, sumber menu Tukar barang.
 *
 * <b>Tanpa `isReturned`</b>, berbeda dari `features/balance-stock` yang hanya meminta yang
 * terbuka. Yang ditukar adalah barang yang sudah TERTAGIH, dan yang tertagih adalah barang
 * yang perhitungannya sudah selesai — menyaring slip tertutup di sini akan menyembunyikan
 * persis dokumen yang dicari sales saat pemilik toko menyodorkan barang rusaknya.
 *
 * <b>Berlingkup OUTLET, bukan trip</b>, dengan alasan yang sama seperti balance: slipnya
 * lazimnya lahir di trip yang BERBEDA.
 *
 * Hasilnya SELALU ditulis ke cache — itulah yang membuat menu ini tetap benar saat sinyal
 * hilang di tengah kunjungan.
 */
export async function refreshOutletQuotations(outletId: string): Promise<void> {
  const page = await apiFetch(
    `/api/quotations${qs({ outletId, page: 0, size: 50 })}`,
    pageResponseSchema(quotationSchema),
  );
  quotationsDao.replaceAllForOutlet(outletId, page.content);
}
