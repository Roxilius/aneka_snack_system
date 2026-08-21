/**
 * Turunan MURNI untuk layar Trip (§6.1, §6.4, §12) — tanpa React, tanpa I/O, jadi
 * bisa di-test langsung. Komponen hanya merender hasilnya.
 */
import type {
  Activity,
  ActivityServiceType,
  ActivityStatus,
  Expense,
  ExpenseCategory,
  ExpenseListSummary,
  InvoiceStatus,
  PackageType,
  QuotationStatus,
  StockBalance,
  StockCondition,
  StockTitip,
  TripSummary,
} from "@anekasnack/types";
import { labelProduk } from "@/shared/lib/product-label";

/** Label Indonesia jenis kemasan — dipakai saat baris packing list tak berlabel sendiri. */
export const PACKAGE_TYPE_LABEL: Record<PackageType, string> = {
  KARDUS: "Kardus",
  PLASTIK: "Plastik",
  LOOSE: "Satuan",
};

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  FUEL: "Bahan bakar",
  FOOD: "Makan",
  TOLL: "Tol",
  PARKING: "Parkir",
  LODGING: "Penginapan",
  CIGARETTE: "Rokok",
  OTHER: "Lainnya",
};

/**
 * `canCloseTrip`, `canLoadVan`, dan `loadVanLabel` sengaja TIDAK di sini — ketiganya
 * hidup di `shared/lib/trip-params.ts`, sebab layar GUDANG memutuskan hal yang persis
 * sama dan `features/*` dilarang saling impor. Sebelum dipindah, daftar gudang menyalin
 * aturannya sebagai literal `status !== "CLOSED"`, dan salinan seperti itulah yang
 * tertinggal begitu aturannya berubah. Yang tersisa di berkas ini hanya turunan yang
 * memang khas layar owner.
 */

/**
 * Apakah ringkasan penjualannya masih nol seluruhnya.
 *
 * Dipakai layar untuk memutuskan apakah keterangan "pencatatan penjualan belum
 * tersedia" perlu ditampilkan. Sengaja memeriksa KEEMPAT angka, bukan hanya
 * `totalSales`: begitu sisi tulis modul penjualan mendarat (TECH_DEBT T-2), trip yang
 * seluruh transaksinya piutang akan punya `totalSales` besar dengan kas nol — dan
 * keterangan itu tidak boleh muncul lagi di sana.
 */
export const salesNotRecordedYet = (summary: TripSummary): boolean =>
  summary.totalSales === 0 &&
  summary.totalCashCollected === 0 &&
  summary.totalTransferCollected === 0 &&
  summary.totalOutstandingReceivable === 0;

export interface ExpenseBreakdownRow {
  category: ExpenseCategory;
  label: string;
  amount: number;
  /** Porsi terhadap total, 0–100. 0 bila totalnya nol — bukan NaN. */
  percentage: number;
}

/**
 * Rekap per kategori → baris siap render, TERURUT dari terbesar.
 *
 * Angkanya datang dari `summary.byCategory` backend (dihitung `group by` atas seluruh
 * hasil filter); yang dikerjakan di sini hanya penyusunan tampilan. Kategori yang tak
 * ada di rekap TIDAK dimunculkan sebagai baris bernilai nol — "belum ada pengeluaran
 * penginapan" berbeda dari "penginapan Rp 0", dan daftar tujuh baris yang enam di
 * antaranya nol menyembunyikan yang satu itu.
 */
export function expenseBreakdown(summary: ExpenseListSummary): ExpenseBreakdownRow[] {
  const total = summary.totalAmount;
  return (Object.entries(summary.byCategory) as [ExpenseCategory, number][])
    .filter(([, amount]) => amount !== 0)
    .map(([category, amount]) => ({
      category,
      label: EXPENSE_CATEGORY_LABEL[category],
      amount,
      percentage: total > 0 ? Math.round((amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label));
}

/** Satu baris tampilan isi van: saldo satu produk pada satu kondisi. */
export interface VanStockRow {
  productId: string;
  productName: string;
  condition: StockCondition;
  qty: number;
}

/**
 * Saldo van → baris siap render, TERURUT: kondisi bermasalah lebih dulu, lalu nama.
 *
 * Kondisi TIDAK digabung jadi satu angka per produk. Di layar owner ini bahkan lebih
 * penting daripada di gudang: yang menahan trip ditutup adalah TOTAL seluruh kondisi,
 * dan "20 pcs" menyembunyikan bahwa 10 di antaranya rusak — padahal itulah yang
 * menentukan barangnya dikembalikan ke gudang atau di-write-off.
 *
 * Saldo NOL dibuang (baris habis tetap tersimpan di `stock_balances`); saldo MINUS
 * TIDAK — ia hasil opname yang menemukan selisih kurang, dan justru harus terlihat.
 */
export function vanStockRows(balances: StockBalance[]): VanStockRow[] {
  return balances
    .filter((balance) => balance.qty !== 0)
    .map((balance) => ({
      productId: balance.productId,
      productName: labelProduk(balance.productName),
      condition: balance.condition,
      qty: balance.qty,
    }))
    .sort(
      (a, b) =>
        Number(a.condition === "GOOD") - Number(b.condition === "GOOD") ||
        a.productName.localeCompare(b.productName),
    );
}

/** Total pcs di van — angka yang dibandingkan guard tutup trip terhadap nol. */
export const vanTotalQty = (rows: VanStockRow[]): number =>
  rows.reduce((sum, row) => sum + row.qty, 0);

/** Sisa yang MASIH dititipkan pada satu dokumen titip — `Σ(qty − pickedQty)`. */
export const remainingTitipQty = (titip: StockTitip): number =>
  titip.items.reduce((sum, item) => sum + (item.qty - (item.pickedQty ?? 0)), 0);

/**
 * Ringkasan satu baris untuk daftar biaya, dipakai kartu di halaman detail.
 * Terbaru dulu — urutan yang sama dengan backend, ditegaskan di sini supaya kartu
 * tidak bergantung pada kebetulan urutan array.
 */
export const sortExpensesByNewest = (rows: Expense[]): Expense[] =>
  [...rows].sort((a, b) => b.spentAt.localeCompare(a.spentAt));

// ── Lini masa kunjungan (UC-O-18a) ───────────────────────────────────────────

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatus, string> = {
  STARTED: "Sedang berlangsung",
  COMPLETED: "Selesai",
  CANCELED: "Dibatalkan",
};

export const ACTIVITY_SERVICE_LABEL: Record<ActivityServiceType, string> = {
  NORMAL: "Dilayani",
  CLOSED: "Outlet tutup",
};

/**
 * Urutan lini masa: TERLAMA dulu.
 *
 * Berbeda dari daftar biaya & mutasi yang terbaru-dulu, dan itu disengaja — yang dibaca
 * di sini adalah PERJALANAN: outlet mana lebih dulu, mana yang belum tersentuh. Membalik
 * urutannya membuat rute terbaca mundur.
 */
export const sortActivitiesByOldest = (rows: Activity[]): Activity[] =>
  [...rows].sort((a, b) => a.checkInAt.localeCompare(b.checkInAt));

export interface ActivitySummary {
  /**
   * Outlet BERBEDA yang benar-benar dilayani — `NORMAL` + `COMPLETED`.
   *
   * Dihitung DISTINCT, bukan mencacah baris activity: sejak `serviceType` ada, satu
   * outlet boleh punya beberapa kunjungan dalam satu trip (tutup saat pergi, buka saat
   * pulang). `COUNT(*)` akan melaporkan kunjungan lebih banyak daripada outlet yang
   * benar-benar dilayani — jebakan yang sama sudah dicatat untuk `GET /dashboard/sales`
   * (TECH_DEBT T-11).
   */
  outletsServed: number;
  /** Outlet berbeda yang didatangi tapi TUTUP — kunjungan sah, bukan kegagalan. */
  outletsClosed: number;
  /** Penjualan walk-in; tak punya outlet, jadi dicacah per baris. */
  walkIns: number;
  canceled: number;
  /** Masih `STARTED` — sales sedang di dalam outlet saat halaman ini dibuka. */
  inProgress: number;
}

/**
 * Lama kunjungan dalam MENIT, atau `null` bila belum selesai / tak bisa dihitung.
 *
 * Keduanya timestamp naif ber-makna UTC, jadi selisihnya aman dihitung langsung tanpa
 * menyentuh zona — `createdTz` hanya memengaruhi TAMPILAN jamnya, bukan jaraknya.
 * Kunjungan yang masih `STARTED` sengaja tak ditaksir sampai sekarang: angka yang terus
 * bertambah tiap kali halaman dimuat ulang terbaca seperti data, padahal ia jam dinding.
 */
export function activityDurationMinutes(activity: Activity): number | null {
  if (!activity.completedAt) return null;
  const start = new Date(`${activity.checkInAt}Z`).getTime();
  const end = new Date(`${activity.completedAt}Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / 60000);
}

// ── Dokumen yang lahir dari kunjungan (UC-O-18a) ─────────────────────────────

/**
 * Status quotation dinamai menurut ARTINYA, bukan menurut enumnya.
 *
 * "PENDING" dalam bahasa sehari-hari berarti menggantung atau gagal, padahal di sini ia
 * bentuk penjualan yang sepenuhnya sah: barang DITITIPKAN dan tagihannya terbit
 * belakangan. Owner yang membuka kunjungan konsinyasi lalu membaca setumpuk "PENDING"
 * akan mengira dokumennya rusak dan menelepon sales untuk hal yang justru berjalan benar.
 */
export const QUOTATION_STATUS_LABEL: Record<QuotationStatus, string> = {
  PENDING: "Konsinyasi",
  SUCCESS: "Terjual langsung",
};

/**
 * Keterangan yang menemani label di atas. Label saja hanya MENGGANTI satu kata asing
 * dengan kata asing lain — yang menutup pertanyaan pembaca adalah kapan tagihannya
 * terbit, sebab itulah yang membuat kartu invoice di bawahnya kosong.
 */
export const QUOTATION_CONSIGNMENT_NOTE =
  "“Konsinyasi” berarti barang dititipkan di outlet dan belum ditagih — invoice-nya " +
  "terbit belakangan, saat sisa barang dihitung ulang pada kunjungan berikutnya. " +
  "“Terjual langsung” berarti invoice-nya terbit bersamaan dengan serah-terima ini.";

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  UNPAID: "Belum dibayar",
  PARTIAL: "Dibayar sebagian",
  PAID: "Lunas",
  VOID: "Dibatalkan",
};

export function summarizeActivities(rows: Activity[]): ActivitySummary {
  const served = new Set<string>();
  const closed = new Set<string>();
  let walkIns = 0;
  let canceled = 0;
  let inProgress = 0;

  for (const row of rows) {
    if (row.status === "CANCELED") {
      canceled += 1;
      continue;
    }
    if (row.status === "STARTED") inProgress += 1;

    if (row.kind === "WALK_IN") {
      walkIns += 1;
      continue;
    }
    // Kunjungan outlet: yang dicacah adalah OUTLETNYA, dan hanya yang sudah selesai.
    if (!row.outletId || row.status !== "COMPLETED") continue;
    if (row.serviceType === "CLOSED") closed.add(row.outletId);
    else served.add(row.outletId);
  }

  return {
    outletsServed: served.size,
    outletsClosed: closed.size,
    walkIns,
    canceled,
    inProgress,
  };
}
