/**
 * Bentuk agregat pull mobile — `GET /api/sync/pull` (API_CONTRACT §15.1).
 * Keputusan terkunci: pull AGREGAT (bukan per-resource). Push tetap per-endpoint
 * normal + `X-Idempotency-Key` (§15.2–15.3).
 */
import type { ISODate, ISODateString, Rupiah, UUID } from "./primitives";
import type {
  CustomerCreditBalance,
  Invoice,
  Outlet,
  Product,
  Receivable,
} from "./domain";

/**
 * Harga satu produk di satu outlet — bentuk yang DIRATAKAN server (§15.1).
 *
 * Ada di sini, bukan di `domain.ts`, karena ia bukan lagi entity master: sejak harga
 * ditetapkan lewat `PriceCode`, baris ini adalah HASIL perakitan backend
 * (outlet → price code → item, jatuh ke `basePrice` bila tak terdaftar), bukan sesuatu
 * yang tersimpan sebagai tabel. Bentuknya sengaja TIDAK berubah — ia cermin
 * `SyncPullResponse.PriceItem` di backend.
 *
 * Alasannya: sales offline hanya perlu tahu "harga produk X di outlet Y". Mengirim
 * price code beserta aturan fallback-nya berarti memindahkan logika harga ke perangkat
 * yang tak bisa diperbaiki cepat saat ia salah.
 */
export interface OutletProductPrice {
  outletId: UUID;
  productId: UUID;
  price: Rupiah;
  /**
   * Peninggalan model harga lama, dipertahankan OPSIONAL supaya kolom cache SQLite
   * mobile tidak perlu bermigrasi. Price code tidak punya dimensi waktu, jadi backend
   * tidak lagi mengisinya.
   */
  effectiveFrom?: ISODate;
}

export interface SyncActiveTrip {
  id: UUID;
  routeId: UUID;
  outletsInRoute: UUID[];
}

export interface SyncPullResponse {
  syncedAt: ISODateString;
  products: Product[];
  outletsAssigned: Outlet[];
  outletProductPrices: OutletProductPrice[];
  activeTrip: SyncActiveTrip | null;
  outstandingInvoices: Invoice[];
  receivables: Receivable[];
  customerCreditBalances: CustomerCreditBalance[];
}

/** Query incremental sync (opsional). */
export interface SyncPullQuery {
  since?: ISODateString;
}

/** Ringkasan setoran yang dihitung klien dari data trip (via @anekasnack/calc). */
export interface TripDepositSummary {
  totalCashSales: Rupiah;
  totalExpense: Rupiah;
  totalCashRefund: Rupiah;
  expectedDeposit: Rupiah;
}
