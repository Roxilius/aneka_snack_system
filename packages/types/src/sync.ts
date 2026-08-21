/**
 * Bentuk agregat pull mobile — `GET /api/sync/pull` (API_CONTRACT §15.1).
 * Keputusan terkunci: pull AGREGAT (bukan per-resource). Push tetap per-endpoint
 * normal + `X-Idempotency-Key` (§15.2–15.3).
 */
import type { ISODateString, Rupiah, UUID } from "./primitives";
import type {
  Invoice,
  Outlet,
  PriceCodeItem,
  Product,
  Receivable,
} from "./domain";

/**
 * Satu baris isi price code, seperti yang dibawa `/sync/pull` (§15.1).
 *
 * PROYEKSI dari `PriceCodeItem` (§4.6), bukan entity baru: yang dibuang adalah label
 * untuk mata manusia (`priceCodeCode/Name`, `productSku/Name`) — mobile sudah punya
 * katalog produknya sendiri, jadi mengirim ulang namanya hanya menggandakan payload.
 *
 * Menggantikan `OutletProductPrice` — harga yang sudah DIRATAKAN server per
 * (outlet, produk). Perataan itu dicabut karena UKURANNYA: bentuk rata berukuran
 * (jumlah outlet × jumlah produk), ribuan baris tiap sinkron di jaringan lapangan,
 * sedangkan bentuk ini puluhan.
 *
 * Konsekuensinya aturan fallback §4.6 kini dijalankan DI PERANGKAT. Itu aman bukan
 * karena aturannya sepele, melainkan karena ia dijalankan lewat
 * `createPriceResolver` di `@anekasnack/calc` — satu fungsi ber-test yang dipakai web
 * dan mobile bersama. Yang dilarang tetap sama seperti dulu: menyalin aturannya ke
 * layar, tempat ia menyimpang diam-diam.
 */
export type SyncPriceCodeItem = Pick<PriceCodeItem, "priceCodeId" | "productId" | "price">;

/**
 * Invoice versi `/sync/pull`. Bukan `Invoice` apa adanya, dan bedanya bukan kosmetik:
 *
 * - `paidAmount`/`outstandingAmount` WAJIB di sini meski opsional di `Invoice`. Daftar
 *   ini adalah masukan alokasi pembayaran OFFLINE (`allocateReceiptFifo`); tanpa sisa
 *   tagihan, sales di lapangan tak bisa menerima setoran sama sekali.
 * - `outletName` & `items` tidak ikut: perangkat sudah meng-cache outlet dan produk,
 *   dan baris item invoice lama tak pernah dibaca offline.
 */
export type SyncInvoice = Omit<Invoice, "outletName" | "items"> &
  Required<Pick<Invoice, "paidAmount" | "outstandingAmount">>;

export interface SyncActiveTrip {
  id: UUID;
  routeId: UUID;
  outletsInRoute: UUID[];
}

export interface SyncPullResponse {
  syncedAt: ISODateString;
  products: Product[];
  /** `priceCodeId` di tiap outlet adalah kunci masuk ke `priceCodeItems` (§4.6). */
  outletsAssigned: Outlet[];
  priceCodeItems: SyncPriceCodeItem[];
  activeTrip: SyncActiveTrip | null;
  outstandingInvoices: SyncInvoice[];
  receivables: Receivable[];
}

/** Query incremental sync (opsional). */
export interface SyncPullQuery {
  since?: ISODateString;
}

/** Ringkasan setoran yang dihitung klien dari data trip (via @anekasnack/calc). */
export interface TripDepositSummary {
  totalCashSales: Rupiah;
  totalExpense: Rupiah;
  expectedDeposit: Rupiah;
}
