/** Fixtures transaksional, kunjungan & receivable BASE. */
import type {
  Activity,
  CustomerCreditBalance,
  Invoice,
  Receivable,
  Trip,
} from "@anekasnack/types";
import { IDS } from "./ids";

/**
 * Tanggal fixture RELATIF terhadap hari ini, sama seperti seed SQL (§9.10) yang
 * memakai `CURRENT_DATE - n`.
 *
 * Tanggal tetap (mis. "2026-06-13") akan membuat status piutang menua diam-diam:
 * semua tagihan pada akhirnya jadi OVERDUE, dan mode mock berhenti mewakili apa pun.
 * Yang diuji layar adalah "belum jatuh tempo vs sudah lewat 30 hari", jadi jaraknya
 * yang harus tetap, bukan tanggalnya.
 */
const NOW = new Date();

const shiftDays = (days: number): Date =>
  new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);

/** `YYYY-MM-DD` — bentuk `ISODate`. */
const dateAt = (days: number): string => shiftDays(days).toISOString().slice(0, 10);

/** `YYYY-MM-DDTHH:mm:ss` — bentuk `ISODateString` (naif, bermakna UTC). */
const timeAt = (days: number): string => shiftDays(days).toISOString().slice(0, 19);

export const mockActiveTrip: Trip = {
  id: IDS.tripAceh,
  routeId: IDS.routeAceh,
  salesUserId: IDS.userSales,
  vanLocationId: IDS.locVan,
  status: "IN_PROGRESS",
  plannedStartDate: dateAt(-20),
  plannedEndDate: dateAt(5),
  notes: "Trip Aceh berjalan",
  createdTz: "Asia/Jakarta",
};

/**
 * SELURUH trip, seperti seed V010 — sumber angka "Dipakai trip" pada daftar rute dan
 * dasar guard hapus di klaster mock.
 *
 * Sengaja berupa daftar meski isinya baru satu: layar menghitung BERAPA trip berjalan
 * memakai sebuah rute, dan menjawabnya dengan satu objek tunggal akan memaksa mock-store
 * mengarang aturan sendiri begitu trip kedua muncul.
 */
export const mockTrips: Trip[] = [mockActiveTrip];

/**
 * Sebarannya SENGAJA mencerminkan seed SQL §9.10 supaya kedua mode menunjukkan
 * keadaan yang sama:
 *
 *   outletSumber : lunas + sebagian(lewat tempo) + 2 belum bayar → OVERDUE
 *   outletGrosir : 1 belum bayar, belum jatuh tempo              → PENDING
 *   outletAmbun  : tanpa invoice, hanya saldo kredit             → PAID
 *   outletMaju   : tanpa transaksi apa pun                       → keadaan kosong
 *
 * Angkanya pun sama dengan seed SQL, sehingga selisih apa pun antara mode mock dan
 * mode backend langsung terbaca sebagai bug, bukan sebagai "datanya memang beda".
 */
export const mockOutstandingInvoices: Invoice[] = [
  {
    id: IDS.invA,
    docNo: "IN-000000-900001",
    tripId: IDS.tripAceh,
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    totalAmount: 310000,
    paidAmount: 310000,
    outstandingAmount: 0,
    status: "PAID",
    issuedAt: timeAt(-45),
    createdTz: "Asia/Jakarta",
    dueDate: dateAt(-31),
    items: [
      { productId: IDS.prodSanjai, productName: "Keripik Sanjai Balado 100g", qty: 20, unitPrice: 11000, subtotal: 220000 },
      { productId: IDS.prodKarak, productName: "Karak Kaliang 100g", qty: 10, unitPrice: 9000, subtotal: 90000 },
    ],
  },
  {
    // Jatuh tempo 36 hari lalu — inilah yang membuat outletnya OVERDUE (ambang 30 hari).
    id: IDS.invB,
    docNo: "IN-000000-900002",
    tripId: IDS.tripAceh,
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    totalAmount: 300000,
    paidAmount: 100000,
    outstandingAmount: 200000,
    status: "PARTIAL",
    issuedAt: timeAt(-50),
    createdTz: "Asia/Jakarta",
    dueDate: dateAt(-36),
    items: [
      { productId: IDS.prodRendang, productName: "Rendang Kering 250g", qty: 12, unitPrice: 25000, subtotal: 300000 },
    ],
  },
  {
    id: IDS.invC,
    docNo: "IN-000000-900003",
    tripId: IDS.tripAceh,
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    totalAmount: 66000,
    paidAmount: 0,
    outstandingAmount: 66000,
    status: "UNPAID",
    issuedAt: timeAt(-20),
    createdTz: "Asia/Jakarta",
    dueDate: dateAt(8),
    items: [
      { productId: IDS.prodSanjai, productName: "Keripik Sanjai Balado 100g", qty: 6, unitPrice: 11000, subtotal: 66000 },
    ],
  },
  {
    id: IDS.invD,
    docNo: "IN-000000-900004",
    tripId: IDS.tripAceh,
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    totalAmount: 135000,
    paidAmount: 0,
    outstandingAmount: 135000,
    status: "UNPAID",
    issuedAt: timeAt(-5),
    createdTz: "Asia/Jakarta",
    dueDate: dateAt(9),
    items: [
      { productId: IDS.prodKarak, productName: "Karak Kaliang 100g", qty: 15, unitPrice: 9000, subtotal: 135000 },
    ],
  },
  {
    id: IDS.invE,
    docNo: "IN-000000-900005",
    tripId: IDS.tripAceh,
    outletId: IDS.outletGrosir,
    outletName: "Grosir Payakumbuh Jaya",
    totalAmount: 92000,
    paidAmount: 0,
    outstandingAmount: 92000,
    status: "UNPAID",
    issuedAt: timeAt(-10),
    createdTz: "Asia/Jakarta",
    dueDate: dateAt(4),
    items: [
      { productId: IDS.prodKarak, productName: "Karak Kaliang 100g", qty: 8, unitPrice: 11500, subtotal: 92000 },
    ],
  },
];

/**
 * Kunjungan sales. `outletMaju` sengaja tanpa kunjungan — outlet yang masih menunggu
 * persetujuan memang belum boleh ditransaksikan, dan keadaan kosongnya perlu terlihat.
 */
export const mockActivities: Activity[] = [
  {
    id: IDS.actSumberBaru,
    tripId: IDS.tripAceh,
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    kind: "OUTLET_VISIT",
    serviceType: "NORMAL",
    salesUserId: IDS.userSales,
    salesUserName: "Fajri Khairan Masti",
    status: "COMPLETED",
    checkInAt: timeAt(-5),
    createdTz: "Asia/Jakarta",
    checkInLat: 5.5483,
    checkInLng: 95.3238,
    completedAt: timeAt(-5),
    notes: "Penjualan + tagih piutang",
    photos: [
      { id: IDS.photoSumber1, photoUrl: "https://cdn.anekasnack.local/seed/kunjungan-1a.jpg", caption: "Etalase depan", capturedAt: timeAt(-5) },
      { id: IDS.photoSumber2, photoUrl: "https://cdn.anekasnack.local/seed/kunjungan-1b.jpg", caption: "Stok di rak", capturedAt: timeAt(-5) },
    ],
  },
  {
    id: IDS.actSumberLama,
    tripId: IDS.tripAceh,
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    kind: "OUTLET_VISIT",
    serviceType: "NORMAL",
    salesUserId: IDS.userSales,
    salesUserName: "Fajri Khairan Masti",
    status: "COMPLETED",
    checkInAt: timeAt(-20),
    createdTz: "Asia/Jakarta",
    checkInLat: 5.5483,
    checkInLng: 95.3238,
    completedAt: timeAt(-20),
    notes: "Penjualan",
    photos: [
      { id: IDS.photoSumber3, photoUrl: "https://cdn.anekasnack.local/seed/kunjungan-2.jpg", caption: "Serah terima barang", capturedAt: timeAt(-20) },
    ],
  },
  {
    id: IDS.actGrosir,
    tripId: IDS.tripAceh,
    outletId: IDS.outletGrosir,
    outletName: "Grosir Payakumbuh Jaya",
    kind: "OUTLET_VISIT",
    serviceType: "NORMAL",
    salesUserId: IDS.userSales,
    salesUserName: "Fajri Khairan Masti",
    status: "COMPLETED",
    checkInAt: timeAt(-10),
    createdTz: "Asia/Jakarta",
    completedAt: timeAt(-10),
    notes: "Penjualan",
    photos: [],
  },
  {
    /**
     * Sales datang tapi toko tutup — kejadian lapangan yang justru perlu terlihat owner.
     *
     * `serviceType: "CLOSED"` dengan status COMPLETED, BUKAN status CANCELED seperti
     * fixture ini dulu ditulis: kunjungannya benar-benar terjadi dan sah, sedangkan
     * CANCELED bermakna "catatan ini keliru, tiadakan". Menyatukan keduanya membuat
     * owner tak bisa membedakan sales yang mendatangi toko tertutup — kerja yang patut
     * dihargai — dari sales yang salah input lalu membatalkan.
     */
    id: IDS.actAmbunBatal,
    tripId: IDS.tripAceh,
    outletId: IDS.outletAmbun,
    outletName: "Kios Ambun Pagi",
    kind: "OUTLET_VISIT",
    serviceType: "CLOSED",
    salesUserId: IDS.userSales,
    salesUserName: "Fajri Khairan Masti",
    status: "COMPLETED",
    checkInAt: timeAt(-12),
    createdTz: "Asia/Jakarta",
    completedAt: timeAt(-12),
    notes: "Toko tutup saat didatangi",
    photos: [],
  },
];

/**
 * Nilai AWAL saja — route mock menghitung ulang piutang dari daftar invoice + saldo
 * kredit, persis seperti `ReceivableRepository.summarize`. Membaca angka tersimpan
 * akan membuat pembayaran di mode mock tidak mengubah apa pun, dan bug perhitungannya
 * baru terlihat setelah pindah ke backend.
 */
export const mockReceivables: Receivable[] = [
  {
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    outstandingInvoiceCount: 3,
    outstandingAmount: 401000,
    creditBalance: 0,
    netReceivable: 401000,
    oldestDueDate: dateAt(-36),
    status: "OVERDUE",
  },
];

/** Kios Ambun Pagi: kelebihan bayar TANPA satu pun invoice — cabang saldo-kredit-saja. */
export const mockCreditBalances: CustomerCreditBalance[] = [
  { outletId: IDS.outletAmbun, balance: 50000, lastUpdatedAt: timeAt(-15) },
];
