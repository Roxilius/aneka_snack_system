import "server-only";
import type {
  Invoice,
  Outlet,
  PageResponse,
  Receipt,
  Receivable,
  ReceivableAgingPage,
} from "@anekasnack/types";
import {
  invoiceSchema,
  outletSchema,
  pageResponseSchema,
  receiptSchema,
  receivableAgingPageSchema,
  receivableSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { RECEIVABLES_PAGE_SIZE, type ReceivablesQuery } from "../params";

/**
 * Read model layar Piutang & Umur Utang (UC-O-20). Setiap fungsi mengembalikan
 * `ApiResult<T>` (bukan `T | null`) agar layar bisa membedakan "sesi habis" dari "server
 * rusak" — alasan lengkapnya di `server-client.ts`.
 *
 * Berkas ini BACA-SAJA — mutasinya ada di `actions.ts`. Sampai 14 Agu 2026 seluruh FITUR
 * ini memang baca-saja dan catatan di sini mengatakannya; itu berubah 15 Agu 2026 ketika
 * pencatatan pembayaran kantor (`POST /receipts/office`) masuk, sebab piutang yang sudah
 * dibayar langsung ke owner tak punya satu pun cara untuk ditutup.
 *
 * **Tanpa route mock** (keputusan 13 Agu 2026): dengan `API_BASE_URL` kosong seluruh
 * layar ini merender keadaan gagal-muat, bukan data karangan. Itu bentuk yang dipilih —
 * mau menjalankannya, isi env dulu.
 *
 * Fitur `owner/outlets` punya `getOutletReceivableView` yang memanggil endpoint yang
 * sama untuk kartu KPI di halaman detail outlet. Sengaja TIDAK dipakai ulang:
 * `features/*` dilarang saling impor (CLAUDE.md), dan menurunkan satu pemanggilan
 * `serverApiGet` ke `shared/` hanya demi ini akan membuat lapisan bawah tahu bentuk layar
 * di atasnya. Endpoint yang dipanggil tetap sama, jadi ini bukan sumber kebenaran kedua —
 * hanya pintu yang berbeda ke pintu yang sama.
 */

type QsValue = string | number | undefined;

/**
 * Perakit query string yang menerima NILAI BERULANG.
 *
 * `status` pada `GET /invoices` memang dikirim dua kali (`status=UNPAID&status=PARTIAL`),
 * sebab "masih beredar" bukan satu nilai enum melainkan dua. `URLSearchParams.set` akan
 * menimpa yang pertama dan diam-diam hanya menyisakan `PARTIAL` — daftar lalu kehilangan
 * setiap invoice yang belum dibayar sepeser pun, yaitu justru yang paling perlu ditagih.
 */
const qs = (params: Record<string, QsValue | QsValue[]>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined && item !== "") sp.append(key, String(item));
    }
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

/**
 * Sebaran umur piutang seluruh outlet yang MASIH punya tagihan beredar.
 *
 * Amplopnya `{ content, summary }`: rekapnya dihitung backend atas SELURUH hasil
 * saringan, bukan atas halaman yang tampil, jadi kartu ringkasan tidak boleh
 * menjumlahkan `content` sendiri (conventions.md §1).
 *
 * Outlet yang lunas TIDAK dibalas endpoint ini (E1) — daftarnya adalah daftar PEKERJAAN,
 * bukan daftar outlet. Keadaan kosong di layar karena itu berarti "tidak ada piutang",
 * dan kalimatnya wajib mengatakan itu alih-alih terbaca sebagai data yang hilang.
 */
export async function listReceivableAgingView(
  query: ReceivablesQuery,
): Promise<ApiResult<ReceivableAgingPage>> {
  const path = `/api/receivables/aging${qs({
    page: query.page,
    size: RECEIVABLES_PAGE_SIZE,
    outletId: query.outletId || undefined,
    status: query.status || undefined,
    bucket: query.bucket || undefined,
    dueBefore: query.dueBefore || undefined,
  })}`;
  return serverApiGet<ReceivableAgingPage>(path, receivableAgingPageSchema);
}

/**
 * Piutang SATU outlet — sumber ringkasan halaman detail.
 *
 * Objek tunggal, dan SELALU ada: outlet yang belum pernah bertransaksi pun membalas nol
 * ber-`status: "PAID"`. Karena itu halaman detail tidak punya keadaan "tidak ditemukan"
 * untuk kartu ini; yang ada hanya berhasil atau gagal-muat.
 */
export async function getOutletReceivableView(
  outletId: string,
): Promise<ApiResult<Receivable>> {
  return serverApiGet<Receivable>(`/api/receivables${qs({ outletId })}`, receivableSchema);
}

/** Ukuran halaman daftar invoice beredar di halaman detail. */
export const OUTSTANDING_INVOICES_SIZE = 50;

/**
 * Invoice yang MASIH beredar pada satu outlet (`UNPAID` + `PARTIAL`).
 *
 * Disaring DI SERVER lewat `status` berulang, bukan dengan menarik seluruh invoice lalu
 * membuang yang lunas di layar: penyaringan-di-layar hanya benar untuk halaman pertama,
 * dan outlet lama yang sudah punya ratusan invoice lunas akan menampilkan daftar kosong
 * padahal tagihannya menumpuk di halaman berikutnya.
 *
 * `VOID` sengaja tidak diminta — invoice batal bukan uang yang beredar.
 */
export async function listOutstandingInvoicesView(
  outletId: string,
  size = OUTSTANDING_INVOICES_SIZE,
): Promise<ApiResult<PageResponse<Invoice>>> {
  const path = `/api/invoices${qs({
    outletId,
    status: ["UNPAID", "PARTIAL"],
    page: 0,
    size,
  })}`;
  return serverApiGet<PageResponse<Invoice>>(path, pageResponseSchema(invoiceSchema));
}

/** Ukuran halaman riwayat pembayaran di halaman detail. */
export const OUTLET_RECEIPTS_SIZE = 50;

/**
 * Riwayat penerimaan uang satu outlet (`GET /receipts?outletId=`, §8.5).
 *
 * **`VOID` sengaja TIDAK disaring keluar.** Ini uang: jejak bahwa sebuah penerimaan
 * pernah dicatat lalu dibatalkan justru bagian yang harus terlihat — daftar yang
 * membuangnya membuat kuitansi yang salah dicatat lenyap tanpa bekas, dan owner yang
 * mencari "ke mana perginya pembayaran yang tadi saya catat" tak menemukan apa pun.
 * Yang wajib mengabaikan baris `VOID` adalah PERHITUNGAN piutang, dan itu urusan backend.
 *
 * Kuitansi dari LAPANGAN ikut terbawa, bukan hanya yang kantor: keduanya sama-sama
 * menutup tagihan outlet ini, dan memisahkannya akan membuat riwayat pembayaran outlet
 * tampak berlubang tepat pada bulan-bulan yang ada tripnya.
 */
export async function listOutletReceiptsView(
  outletId: string,
  size = OUTLET_RECEIPTS_SIZE,
): Promise<ApiResult<PageResponse<Receipt>>> {
  const path = `/api/receipts${qs({ outletId, page: 0, size })}`;
  return serverApiGet<PageResponse<Receipt>>(path, pageResponseSchema(receiptSchema));
}

/** Satu halaman outlet untuk dropdown — dipakai Server Action pemasok combobox. */
export async function searchOutletsView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Outlet>>> {
  const path = `/api/outlets${qs({
    page: 0,
    size,
    search: search || undefined,
    sort: "name,asc",
  })}`;
  return serverApiGet<PageResponse<Outlet>>(path, pageResponseSchema(outletSchema));
}

/**
 * Melabeli saringan outlet yang sedang aktif. URL hanya menyimpan `outletId`, dan
 * dropdown-nya mencari di server — tanpa ini toolbar hanya bisa menampilkan UUID sampai
 * pengguna membuka daftarnya.
 */
export async function getOutletView(id: string): Promise<ApiResult<Outlet>> {
  return serverApiGet<Outlet>(`/api/outlets/${id}`, outletSchema);
}
