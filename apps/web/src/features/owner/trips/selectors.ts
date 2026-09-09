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
  LastCheckIn,
  MonitorActivity,
  MonitorDocument,
  MonitorDocumentType,
  MonitorOutlet,
  PackageType,
  QuotationStatus,
  StockBalance,
  StockCondition,
  StockTitip,
  TripMonitor,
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

/** Satu kunjungan beserta nomor perhentiannya. */
export interface OrderedActivity {
  activity: Activity;
  /**
   * Nomor KRONOLOGIS — kunjungan paling awal selalu 1, berapa pun posisi barisnya di
   * layar. Sengaja TIDAK diturunkan dari indeks render: nomor yang mengikuti tampilan
   * berubah arti setiap ada kunjungan baru, sehingga "kunjungan ke-3" menunjuk perhentian
   * yang berbeda pagi dan sore — dan yang menyebut nomor itu lewat telepon salah paham
   * tanpa satu pun layar terlihat keliru.
   */
  order: number;
}

/**
 * Urutan lini masa: TERBARU dulu, dengan nomor yang tetap kronologis — daftarnya berbunyi
 * 7, 6, 5, …
 *
 * Sampai 2 Sep 2026 urutannya terlama-dulu, dengan alasan bahwa yang dibaca adalah
 * PERJALANAN. Alasan itu tidak keliru, tapi ia kalah oleh sesuatu yang lebih sering
 * terjadi: daftar ini bertambah panjang sepanjang hari, dan yang dicari pembacanya hampir
 * selalu kejadian TERAKHIR — yang pada urutan lama tenggelam di dasar. Rasa urutan
 * perjalanan tidak hilang, ia pindah ke nomor perhentian yang tetap kronologis.
 *
 * Mengembalikan pasangan, bukan larik kunjungan, justru supaya kedua hal itu tidak bisa
 * dipisahkan: pemanggil yang menomori sendiri dari indeks render akan membalik artinya
 * tanpa ada yang menggagalkan build.
 */
export const activitiesNewestFirst = (rows: Activity[]): OrderedActivity[] =>
  [...rows]
    .sort((a, b) => a.checkInAt.localeCompare(b.checkInAt))
    .map((activity, index) => ({ activity, order: index + 1 }))
    .reverse();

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

// ── Pemantauan trip berjalan (UC-O-18b) ──────────────────────────────────────

/**
 * Keadaan POSISI sales — satu-satunya hal yang menentukan apa yang boleh dikatakan peta.
 *
 * Empat nilai, bukan dua, sebab "tidak ada titik" dan "titik yang sudah tak mewakili
 * keadaan sekarang" adalah kegagalan yang berbeda dan hanya salah satunya bisa
 * diperbaiki dengan menunggu:
 *
 * - `planned`  — trip belum berangkat; peta tak punya apa pun untuk dipantau;
 * - `unknown`  — trip berjalan tapi belum ada satu pun check-in berkoordinat;
 * - `outdated` — ada titik, TAPI sudah ada kunjungan yang lebih baru daripada titik itu
 *                (perangkat gagal lock GPS di kunjungan terakhir, R-06). Memajangnya
 *                sebagai posisi terkini persis kegagalan yang UC-O-18 Alt-A larang:
 *                pengamat menyimpulkan sales masih di outlet yang sudah lama ditinggal;
 * - `current`  — titik itu memang kejadian terakhir yang diketahui trip ini.
 */
export type MonitorPositionState = "planned" | "unknown" | "outdated" | "current";

export function monitorPositionState(monitor: TripMonitor): MonitorPositionState {
  if (monitor.status === "PLANNED") return "planned";
  if (!monitor.lastCheckIn) return "unknown";
  const { lastActivityAt } = monitor.summary;
  // Perbandingan string ISO-8601 aman: keduanya waktu naif ber-makna UTC dengan
  // presisi yang sama, jadi urutan leksikografisnya = urutan waktunya.
  if (lastActivityAt && lastActivityAt > monitor.lastCheckIn.checkInAt) return "outdated";
  return "current";
}

/** Satu titik peta — bentuk yang diterima `MonitorMapLoader`, ditulis ulang di sini
 *  supaya selector tetap murni dan tidak menarik komponen klien ke dalam test. */
export interface MonitorMapPoint {
  id: string;
  label: string;
  lat: number;
  lng: number;
  visited?: boolean;
}

/**
 * Outlet rute → titik peta, TERURUT sesuai rencana kunjungan.
 *
 * Outlet tanpa koordinat DIBUANG dari peta (dan hanya dari peta): `latitude`/`longitude`
 * boleh null karena outlet bisa disetujui tanpa pernah dipetakan, dan memaksanya jadi
 * angka berarti menaruh penanda di (0,0) — Teluk Guinea. Cacahnya tetap utuh di
 * `summary.routeOutletCount`, jadi layar bisa menyebut berapa yang tak bisa dipetakan
 * tanpa menghitung sendiri hal yang bukan haknya.
 */
export function monitorMapPoints(outlets: MonitorOutlet[]): MonitorMapPoint[] {
  return [...outlets]
    .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
    .filter((outlet) => outlet.latitude !== null && outlet.longitude !== null)
    .map((outlet) => ({
      id: outlet.outletId,
      label: `${outlet.sequenceOrder}. ${outlet.name}`,
      lat: outlet.latitude as number,
      lng: outlet.longitude as number,
      visited: outlet.visited,
    }));
}

/** Berapa outlet rute yang TIDAK bisa dipetakan — selisih yang wajib disebut layar,
 *  sebab peta yang kekurangan titik terbaca sebagai rute yang lebih pendek. */
export const unmappedOutletCount = (outlets: MonitorOutlet[]): number =>
  outlets.filter((outlet) => outlet.latitude === null || outlet.longitude === null).length;

/**
 * Check-in terakhir → titik sales.
 *
 * `outletName` null adalah keadaan NORMAL (penjualan walk-in tak menunjuk outlet mana
 * pun) — labelnya karena itu menyebut walk-in apa adanya, bukan "outlet tidak dikenal"
 * yang membuat titik yang benar terbaca sebagai data rusak.
 */
export function salesMapPoint(checkIn: LastCheckIn | null): MonitorMapPoint | null {
  if (!checkIn) return null;
  return {
    id: checkIn.activityId,
    label: checkIn.outletName ?? "Penjualan walk-in",
    lat: checkIn.latitude,
    lng: checkIn.longitude,
  };
}

/**
 * Lini masa pemantauan: TERBARU dulu — arah yang sama dengan `activitiesNewestFirst` di
 * halaman detail, dan sejak 2 Sep 2026 memang tidak ada lagi lini masa kunjungan yang
 * terbaca mundur di repo ini. Yang dicari di layar ini "sales sedang di mana barusan",
 * dan jawabannya tidak boleh berada di dasar daftar yang harus digulir tiap 30 detik.
 *
 * Tanpa penomoran, berbeda dari halaman detail: nomor perhentian menjawab "sudah sampai
 * mana perjalanannya", sedangkan di sini pertanyaan itu sudah dijawab kartu progres lewat
 * pecahan outlet — dan nomor kedua yang mengukur hal yang sama hanya bisa berselisih.
 */
export const sortMonitorActivitiesByNewest = (rows: MonitorActivity[]): MonitorActivity[] =>
  [...rows].sort((a, b) => b.checkInAt.localeCompare(a.checkInAt));

/** Dokumen: terbaru dulu, sama alasannya dengan lini masa di atas. */
export const sortMonitorDocumentsByNewest = (rows: MonitorDocument[]): MonitorDocument[] =>
  [...rows].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));

export const MONITOR_DOCUMENT_LABEL: Record<MonitorDocumentType, string> = {
  QUOTATION: "Serah-terima barang",
  INVOICE: "Tagihan",
  RECEIPT: "Kuitansi",
  FOC: "Barang gratis",
  SWAP: "Tukar barang",
};

/**
 * Apa ARTI `amount` pada tiap jenis dokumen.
 *
 * Wajib dipajang bersama angkanya: satu kolom "Nilai" untuk lima jenis dokumen membuat
 * pembacanya menjumlahkan subtotal slip, total tagihan, dan uang yang benar-benar
 * diterima menjadi satu angka yang tak berarti apa-apa. Angka yang sejenis sudah
 * dijumlahkan backend di `summary`, dan itulah satu-satunya penjumlahan yang sah di
 * layar ini.
 */
export const MONITOR_DOCUMENT_AMOUNT_LABEL: Record<MonitorDocumentType, string> = {
  QUOTATION: "Subtotal barang diserahkan",
  INVOICE: "Total ditagihkan",
  RECEIPT: "Total diterima",
  FOC: "Nilai barang gratis",
  SWAP: "Tanpa nilai uang",
};
