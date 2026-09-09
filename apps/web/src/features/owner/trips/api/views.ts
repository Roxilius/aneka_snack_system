import "server-only";
import { cache } from "react";
import { z } from "zod";
import type {
  Activity,
  BalanceStockDocument,
  CargoShipment,
  ExpenseListPage,
  FocListPage,
  Invoice,
  PageResponse,
  Quotation,
  Receipt,
  Route,
  StockBalance,
  StockLocation,
  StockTitip,
  Trip,
  TripDetail,
  TripMonitor,
  User,
  VanLoading,
} from "@anekasnack/types";
import {
  activitySchema,
  balanceStockDocumentSchema,
  cargoShipmentSchema,
  expenseListSchema,
  focListSchema,
  invoiceSchema,
  pageResponseSchema,
  quotationSchema,
  receiptSchema,
  routeSchema,
  stockBalanceSchema,
  stockLocationListSchema,
  stockTitipSchema,
  tripDetailSchema,
  tripMonitorSchema,
  tripSchema,
  userSchema,
  vanLoadingSchema,
} from "@anekasnack/contracts";
import { serverApiGet, type ApiResult } from "@/server/server-client";
import { TRIPS_PAGE_SIZE, statusParam, type TripQuery } from "../params";

/**
 * Read model layar Trip (§6.1). Setiap fungsi mengembalikan `ApiResult<T>` (bukan
 * `T | null`) agar layar bisa membedakan "sesi habis" dari "server rusak" — lihat
 * komentar panjang di `server-client.ts`.
 */

const qs = (params: Record<string, string | number | boolean | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};

export async function listTripsView(query: TripQuery): Promise<ApiResult<PageResponse<Trip>>> {
  const path = `/api/trips${qs({
    page: query.page,
    size: TRIPS_PAGE_SIZE,
    salesUserId: query.salesUserId || undefined,
    status: statusParam(query.status),
  })}`;
  return serverApiGet<PageResponse<Trip>>(path, pageResponseSchema(tripSchema));
}

/** Satu trip BESERTA ringkasan berjalannya — sumber header & kartu KPI detail. */
export async function getTripView(id: string): Promise<ApiResult<TripDetail>> {
  return serverApiGet<TripDetail>(`/api/trips/${id}`, tripDetailSchema);
}

/**
 * Bundel pemantauan satu trip berjalan (UC-O-18b) — SATU round-trip.
 *
 * **Path-nya `/api/monitoring/trips/{id}`, BUKAN `/api/trips/{id}/...`**, dan itu bukan
 * salah ketik: controllernya hidup di `snack-reporting` (modul yang merakit peta, lini
 * masa, dan rekapnya dari beberapa modul sekaligus), bukan di `snack-trip`. Pembaca
 * berikutnya akan mencarinya di bawah `/trips` dan tidak menemukannya — karena itu
 * catatan ini ada di sini.
 *
 * Satu panggilan, bukan enam slot ber-Suspense seperti halaman detail: layar ini
 * menyegar SENDIRI tiap 30 detik, dan enam sumber yang disegarkan terpisah akan
 * memajang peta, rekap, dan lini masa dari tiga potret waktu yang berbeda — persis
 * kegagalan yang `serverTime` dipasang untuk mencegahnya.
 */
export async function getTripMonitorView(tripId: string): Promise<ApiResult<TripMonitor>> {
  return serverApiGet<TripMonitor>(`/api/monitoring/trips/${tripId}`, tripMonitorSchema);
}

/**
 * Lokasi van untuk dropdown form "Buat trip".
 *
 * `isActive=true` disaring DI SERVER: van yang sudah dipensiunkan tetap punya baris
 * lokasi (saldo historisnya masih menunjuk ke sana), dan menawarkannya berarti trip
 * baru bisa dimuat ke kendaraan yang tak ada lagi.
 *
 * `List` polos, bukan halaman — instalasi ini punya segelintir lokasi, dan memaksakan
 * paginasi untuk itu hanya menambah amplop yang harus dibongkar layar.
 */
export async function listVanLocationsView(): Promise<ApiResult<StockLocation[]>> {
  return serverApiGet<StockLocation[]>(
    `/api/stock/locations${qs({ type: "VAN", isActive: true })}`,
    stockLocationListSchema,
  );
}

/**
 * Satu halaman staf SALES untuk dropdown — dipakai Server Action pemasok combobox.
 *
 * Disaring `role=SALES_STAFF` DI SERVER (`UserRepository.search` membandingkan nama peran
 * persis). Menyaring di layar akan melewatkan sales yang tidak termuat di halaman
 * pertama, dan trip hanya boleh diberikan kepada staf lapangan.
 *
 * Catatan izin: endpointnya dijaga `user:manage`, jadi pemilih sales pada form Buat trip
 * hanya berfungsi bagi pemegang izin itu — kebetulan sama dengan pemegang `trip:create`
 * (keduanya OWNER saja), tapi keduanya izin yang BERBEDA dan bisa menyimpang kelak.
 */
export async function searchSalesUsersView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<User>>> {
  const path = `/api/users${qs({
    page: 0,
    size,
    role: "SALES_STAFF",
    search: search || undefined,
  })}`;
  return serverApiGet<PageResponse<User>>(path, pageResponseSchema(userSchema));
}

/** Satu halaman rute untuk dropdown — mekanisme yang SAMA dengan dropdown lain. */
export async function searchRoutesView(
  search: string,
  size: number,
): Promise<ApiResult<PageResponse<Route>>> {
  const path = `/api/routes${qs({ page: 0, size, search: search || undefined, sort: "name,asc" })}`;
  return serverApiGet<PageResponse<Route>>(path, pageResponseSchema(routeSchema));
}

// ── Sumber halaman detail `/owner/trips/{id}` ────────────────────────────────
/**
 * Biaya trip beserta REKAPNYA (§12.2).
 *
 * Amplopnya `{ content, summary }` — rekap kategori dihitung backend atas SELURUH
 * hasil filter, bukan atas halaman yang tampil, dan kartu tidak boleh menjumlahkannya
 * sendiri (conventions.md §1).
 */
export async function listTripExpensesView(
  tripId: string,
  size = 20,
): Promise<ApiResult<ExpenseListPage>> {
  return serverApiGet<ExpenseListPage>(
    `/api/expenses${qs({ tripId, page: 0, size })}`,
    expenseListSchema,
  );
}

/**
 * Titipan yang MASIH terbuka pada trip ini.
 *
 * `status=OPEN` disaring di server. Titipan bertahan melewati penutupan trip
 * (UC-O-17 Alt-A), jadi kartunya tetap berisi meski tripnya sudah `CLOSED` — itu
 * bukan kelalaian, melainkan barang perusahaan yang masih berada di tempat orang lain.
 */
export async function listTripTitipsView(
  tripId: string,
  size = 20,
): Promise<ApiResult<PageResponse<StockTitip>>> {
  return serverApiGet<PageResponse<StockTitip>>(
    `/api/stock/titips${qs({ tripId, status: "OPEN", page: 0, size })}`,
    pageResponseSchema(stockTitipSchema),
  );
}

/**
 * Saldo stok di lokasi VAN trip ini — TANPA filter kondisi.
 *
 * Inilah angka yang dibaca guard `POST /trips/{id}/close`, jadi menyaring `GOOD` di sini
 * akan menampilkan van kosong pada trip yang justru ditolak karena vannya berisi barang
 * rusak. Owner lalu membaca "Van masih berisi 4 pcs" di sebelah daftar yang mengaku
 * kosong.
 *
 * Sengaja jalur baca SENDIRI, bukan mengimpor milik `features/warehouse/trips`:
 * lintas-feature dilarang (CLAUDE.md). Endpoint yang dipanggil tetap sama, jadi ini
 * bukan sumber kebenaran kedua — hanya pintu yang berbeda ke pintu yang sama.
 */
export async function listVanStockView(
  vanLocationId: string,
): Promise<ApiResult<StockBalance[]>> {
  const res = await serverApiGet<PageResponse<StockBalance>>(
    `/api/stock/balances${qs({ locationId: vanLocationId, page: 0, size: 200 })}`,
    pageResponseSchema(stockBalanceSchema),
  );
  return res.ok ? { ok: true, data: res.data.content } : res;
}

/**
 * Riwayat muat van (`GET /trips/{id}/van-loadings`, `van_loading:read`).
 *
 * Melengkapi saldo, tidak menggantikannya: stok diagregasi per (produk, kondisi),
 * sehingga label kardus — yang dicocokkan orang terhadap barang fisik — hilang di sana.
 */
export async function listVanLoadingsView(tripId: string): Promise<ApiResult<VanLoading[]>> {
  return serverApiGet<VanLoading[]>(
    `/api/trips/${tripId}/van-loadings`,
    z.array(vanLoadingSchema),
  );
}

/**
 * Lini masa KUNJUNGAN trip ini (`GET /activities?tripId=`, `activity:read`) — UC-O-18(a).
 *
 * **Dilingkupi `tripId`, bukan `outletId`.** Endpoint menerima keduanya dengan aturan
 * "salah satu wajib", dan `tripId` adalah satu-satunya yang memuat penjualan WALK-IN:
 * dokumen walk-in punya `outlet_id IS NULL`, sedangkan `NULL = ?` tidak pernah benar di
 * SQL — jadi tak ada nilai `outletId` apa pun yang bisa mengembalikannya. Melingkupi per
 * outlet akan membuat lini masa ini diam-diam kehilangan setiap penjualan walk-in.
 *
 * `size` besar dengan sengaja: satu trip menyusuri satu rute (belasan outlet), dan yang
 * dibutuhkan kartu adalah URUTAN LENGKAP kunjungannya — lini masa yang terpotong di
 * halaman pertama menjawab pertanyaan yang berbeda dari yang ditanyakan owner.
 */
export async function listTripActivitiesView(
  tripId: string,
  size = 100,
): Promise<ApiResult<PageResponse<Activity>>> {
  return serverApiGet<PageResponse<Activity>>(
    `/api/activities${qs({ tripId, page: 0, size })}`,
    pageResponseSchema(activitySchema),
  );
}

/** Satu kunjungan (`GET /activities/{id}`) — sumber halaman detail (UC-O-18a). */
export async function getActivityView(activityId: string): Promise<ApiResult<Activity>> {
  return serverApiGet<Activity>(`/api/activities/${activityId}`, activitySchema);
}

/**
 * Quotation (surat serah-terima barang) yang LAHIR dari satu kunjungan
 * (`GET /quotations?activityId=`).
 *
 * Sumber KARTU QUOTATION saja. Ringkasan `quotation.invoice` yang ikut di respons ini
 * TIDAK lagi dipakai layar: ia cuma empat field tanpa baris produk, sedangkan invoice
 * kini punya kartunya sendiri lewat `listActivityInvoicesView` yang membawa bentuk
 * penuh. Memajang keduanya berarti angka yang sama tampil dua kali dalam dua bentuk,
 * dan yang ringkas akan diam-diam berbeda begitu invoice-nya diubah.
 */
export async function listActivityQuotationsView(
  activityId: string,
): Promise<ApiResult<PageResponse<Quotation>>> {
  return serverApiGet<PageResponse<Quotation>>(
    `/api/quotations${qs({ activityId, page: 0, size: 50 })}`,
    pageResponseSchema(quotationSchema),
  );
}

/**
 * Dokumen RETUR BARANG (balance stock) sebuah kunjungan
 * (`GET /balance-stock?activityId=`, `balance_stock:read`).
 *
 * <b>Kenapa ia baru ada sekarang</b> (25 Agu 2026). Endpointnya sudah terbuka sejak 23 Agu,
 * tetapi tak seorang pun memanggilnya dari web — sehingga halaman detail kunjungan memajang
 * barang yang KELUAR (serah-terima) dan uang yang MASUK (tagihan), tanpa satu pun tanda
 * tentang barang yang PULANG di antara keduanya. Kunjungan yang seluruh pekerjaannya adalah
 * menghitung sisa titipan karena itu terbaca seolah tidak melakukan apa-apa.
 *
 * Letaknya di antara keduanya bukan kerapian melainkan urutan kejadian: barang diserahkan,
 * sisanya dihitung dan pulang, lalu yang laku ditagihkan.
 *
 * Izinnya `balance_stock:read` — BERBEDA dari `invoice:read` yang menjaga ketiga kartu uang.
 * Retur adalah pergerakan BARANG, bukan angka rupiah; menguncinya di balik izin uang akan
 * menyembunyikan pertanggungjawaban stok dari peran yang justru bertugas mengawasinya.
 */
export async function listActivityBalanceView(
  activityId: string,
): Promise<ApiResult<PageResponse<BalanceStockDocument>>> {
  return serverApiGet<PageResponse<BalanceStockDocument>>(
    `/api/balance-stock${qs({ activityId, page: 0, size: 50 })}`,
    pageResponseSchema(balanceStockDocumentSchema),
  );
}

/**
 * Invoice PENUH yang terbit dari satu kunjungan (`GET /invoices?activityId=`,
 * `invoice:read`).
 *
 * Beda dari `quotation.invoice`: yang ini membawa `items` (lengkap dengan
 * `productName`), `paidAmount`, `outstandingAmount`, dan `dueDate` — bahan kartu
 * tagihan. Ringkasan di dalam quotation tak punya satu pun dari itu.
 *
 * Ter-dedup per request lewat React `cache()` karena DUA slot memanggilnya dengan
 * argumen yang sama: kartu invoice, dan kartu kuitansi yang butuh daftar `invoiceId`
 * untuk bisa bertanya sama sekali (lihat `listActivityReceiptsView`). Tanpa dedup satu
 * halaman memukul `/invoices` dua kali untuk jawaban yang identik.
 */
export const listActivityInvoicesView = cache(
  async (activityId: string): Promise<ApiResult<PageResponse<Invoice>>> =>
    serverApiGet<PageResponse<Invoice>>(
      `/api/invoices${qs({ activityId, page: 0, size: 50 })}`,
      pageResponseSchema(invoiceSchema),
    ),
);

/**
 * Kuitansi yang melunasi invoice-invoice satu kunjungan (`GET /receipts?invoiceId=`,
 * `invoice:read`).
 *
 * **Dilingkupi per INVOICE, bukan per kunjungan** — dan itu bukan pilihan layar:
 * `sales.receipts` sengaja tak punya `activity_id` (§8.5), sebab satu kuitansi boleh
 * melunasi beberapa invoice dari kunjungan yang berbeda-beda dan karena itu tak punya
 * satu kunjungan pun untuk ditunjuk. Tautannya hanya lewat alokasi.
 *
 * Tiga akibat yang seluruhnya ditangani di sini:
 *
 * 1. **Beberapa panggilan, bukan satu.** Endpointnya menyaring SATU `invoiceId`,
 *    sedangkan satu kunjungan bisa menerbitkan beberapa invoice — jadi sebanyak itu
 *    pula permintaannya, dijalankan berbarengan.
 * 2. **Dedup per `receipt.id` WAJIB.** Satu kuitansi yang melunasi dua invoice dari
 *    kunjungan yang sama akan terjaring oleh KEDUA panggilan, dan tanpa dedup ia
 *    terpajang dua kali — pembaca lalu menghitung uangnya dua kali juga.
 * 3. **Tanpa invoice, tanpa panggilan.** Lingkup itu WAJIB di backend (400 bila kosong),
 *    jadi kunjungan konsinyasi yang belum menerbitkan invoice tidak punya pertanyaan
 *    untuk diajukan — bukan pertanyaan yang jawabannya kosong.
 *
 * Kegagalan SEBAGIAN diperlakukan sebagai gagal seluruhnya: menampilkan sisa yang
 * berhasil akan memajang daftar kuitansi yang tampak utuh padahal separuhnya hilang,
 * dan ini uang — kartu yang mengaku gagal jauh lebih aman daripada angka yang kurang
 * tanpa ada yang terlihat rusak.
 */
export async function listActivityReceiptsView(
  invoiceIds: string[],
): Promise<ApiResult<Receipt[]>> {
  if (invoiceIds.length === 0) return { ok: true, data: [] };

  const pages = await Promise.all(
    invoiceIds.map((invoiceId) =>
      serverApiGet<PageResponse<Receipt>>(
        `/api/receipts${qs({ invoiceId, page: 0, size: 50 })}`,
        pageResponseSchema(receiptSchema),
      ),
    ),
  );

  const byId = new Map<string, Receipt>();
  for (const page of pages) {
    if (!page.ok) return page;
    for (const receipt of page.data.content) byId.set(receipt.id, receipt);
  }

  // Urut waktu terima menaik. Gabungan dari N panggilan datang berkelompok per invoice,
  // dan urutan seperti itu tak berarti apa-apa bagi pembaca — yang dibaca adalah
  // urutan uang masuk.
  return {
    ok: true,
    data: [...byId.values()].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)),
  };
}

/**
 * Barang GRATIS yang diberikan pada satu kunjungan (`GET /foc-transactions?activityId=`,
 * `activity:read`) — UC-O-18(a).
 *
 * Amplopnya `{ content, summary }`: cacah & nilai totalnya dihitung backend atas seluruh
 * hasil filter, jadi kartu tidak boleh menjumlahkan `content` sendiri (conventions.md §1).
 * Untuk satu kunjungan bedanya memang jarang terlihat — sampai ada kunjungan dengan FOC
 * lebih banyak daripada satu halaman, dan angka di kepala kartu diam-diam berhenti benar.
 *
 * **Tanpa route mock** (keputusan 13 Agu 2026): dengan `API_BASE_URL` kosong kartunya
 * merender keadaan gagal-muat, bukan data karangan.
 */
export async function listActivityFocView(activityId: string): Promise<ApiResult<FocListPage>> {
  return serverApiGet<FocListPage>(
    `/api/foc-transactions${qs({ activityId, page: 0, size: 50 })}`,
    focListSchema,
  );
}

/** Kiriman cargo pada trip ini — seluruh status, termasuk yang sudah diambil. */
export async function listTripCargoView(
  tripId: string,
  size = 20,
): Promise<ApiResult<PageResponse<CargoShipment>>> {
  return serverApiGet<PageResponse<CargoShipment>>(
    `/api/cargo/shipments${qs({ tripId, page: 0, size })}`,
    pageResponseSchema(cargoShipmentSchema),
  );
}
