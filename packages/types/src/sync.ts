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
  /**
   * Dokumen kunjungan trip BERJALAN (§15.1, 23 Agu 2026) — slip (termasuk yang sudah
   * diretur) dan balance-nya.
   *
   * Ada karena riwayat kunjungan di mobile sebelumnya hidup HANYA di perangkat yang
   * mencatatnya: muatan lama cuma membawa slip yang masih terbuka, dan dokumen balance tak
   * punya tabel cache sama sekali. Riwayatnya hilang permanen begitu sales ganti HP atau
   * menghapus data lokal.
   */
  visitDocuments: SyncVisitDocuments;
}

/**
 * Slip, balance, & kuitansi trip berjalan. Objeknya selalu ada; trip sepi membawa larik
 * kosong — bukan field yang absen.
 */
export interface SyncVisitDocuments {
  quotations: SyncVisitQuotation[];
  balances: SyncVisitBalance[];
  /**
   * Kuitansi LAPANGAN, termasuk yang sudah di-`VOID` (24 Agu 2026).
   *
   * Yang batal ikut karena perangkat harus bisa BERHENTI mengaku sebuah tagihan sudah
   * dibayar begitu kantor membatalkan penerimaannya — dan yang hilang bila muatan ini
   * absen bukan sekadar riwayat, melainkan UANG: sales yang tak melihat pembayaran kemarin
   * akan menagihnya lagi ke toko yang sudah membayar.
   */
  receipts: SyncVisitReceipt[];
}

/**
 * Slip, TERMASUK yang sudah diretur — bedanya dengan muatan lama yang hanya membawa yang
 * terbuka. Yang terbuka menjawab "apa yang masih tertinggal di toko"; yang ini menjawab
 * "apa yang terjadi di kunjungan itu", dan slip tertutup justru bagian terbesarnya.
 */
export interface SyncVisitQuotation {
  id: UUID;
  /** Kosong pada slip yang lahir offline dan belum tersinkron — nomornya milik server. */
  docNo: string;
  activityId?: UUID | null;
  outletId?: UUID | null;
  tripId?: UUID | null;
  status: string;
  isReturned: boolean;
  subtotal: Rupiah;
  notes?: string | null;
  createdAt?: ISODateString | null;
  createdTz: string;
  items: SyncVisitLine[];
}

/** Balance, dikelompokkan per `(activityId, quotationId)`. */
export interface SyncVisitBalance {
  activityId: UUID;
  /** `null` hanya dari data lama; penulis satu-satunya selalu mengisinya. */
  quotationId?: UUID | null;
  notes?: string | null;
  createdAt?: ISODateString | null;
  /** DIWARISI kunjungannya — tabel returnya tak punya kolom zona sendiri. */
  createdTz: string;
  /**
   * Baris ber-qty `0/0/0` IKUT: ia pernyataan "produk ini sudah dihitung, ternyata laku
   * habis" — berbeda dari produk yang tak pernah dihitung.
   */
  returnItems: SyncVisitReturnLine[];
}

/** Baris slip. Harga adalah SNAPSHOT saat dokumen terbit, bukan harga hari ini. */
export interface SyncVisitLine {
  productId: UUID;
  qty: number;
  unitPrice: Rupiah;
  subtotal: Rupiah;
}

/** Baris balance, per kondisi. */
export interface SyncVisitReturnLine {
  productId: UUID;
  qtyGood: number;
  qtyObbf: number;
  qtySpoiled: number;
}

/** Kuitansi lapangan (§8.5) sebagaimana KANTOR mengetahuinya. */
export interface SyncVisitReceipt {
  id: UUID;
  /** Kosong pada kuitansi yang lahir offline — deret nomornya milik server. */
  docNo: string;
  /** `null` bila ditagih lewat menu pembayaran di luar kunjungan (J12). */
  activityId?: UUID | null;
  outletId?: UUID | null;
  tripId?: UUID | null;
  totalAmount: Rupiah;
  cashAmount: Rupiah;
  transferAmount: Rupiah;
  transferRef?: string | null;
  notes?: string | null;
  receivedAt?: ISODateString | null;
  createdTz: string;
  /** `ACTIVE` | `VOID`. */
  status: string;
  /**
   * Ke mana uangnya pergi — DIKIRIM, bukan disimpulkan perangkat. Satu kuitansi bisa
   * menutup beberapa tagihan (FIFO tertua lebih dulu), dan pembagian yang dihitung ulang
   * di perangkat bisa berselisih dengan catatan kantor.
   */
  allocations: SyncVisitReceiptAllocation[];
  evidenceUrls: string[];
}

export interface SyncVisitReceiptAllocation {
  invoiceId: UUID;
  allocatedAmount: Rupiah;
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
