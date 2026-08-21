/** Fixtures transaksional, kunjungan & receivable BASE. */
import type {
  Activity,
  CargoShipment,
  Expense,
  Invoice,
  Receivable,
  StockTitip,
  TopupRequest,
  Trip,
  VanLoading,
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

/**
 * Nomor dokumen `PREFIX-MMyy-NNNNNN` — bentuk `DocumentNumberServiceImpl`.
 *
 * Urutannya mulai dari 900000 mengikuti akal-akalan seed backend (TECH_DEBT T-7):
 * dengan begitu `platform.document_sequences` tidak perlu di-seed, dan nomor yang
 * terbit dari service (mulai 000001) tak pernah bentrok dengan nomor fixture.
 *
 * Bulannya diturunkan dari tanggal dokumen yang RELATIF, bukan ditulis tetap —
 * fixture bertanggal relatif dengan nomor bulan tetap akan berselisih dengan dirinya
 * sendiri setiap pergantian bulan.
 */
const docNoAt = (prefix: string, days: number, seq: number): string => {
  const d = shiftDays(days);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(d.getUTCFullYear() % 100).padStart(2, "0");
  return `${prefix}-${mm}${yy}-${String(900_000 + seq).padStart(6, "0")}`;
};

export const mockActiveTrip: Trip = {
  id: IDS.tripAceh,
  routeId: IDS.routeAceh,
  routeName: "Rute Aceh",
  salesUserId: IDS.userSales,
  salesUserName: "Fajri Khairan Masti",
  vanLocationId: IDS.locVan,
  status: "IN_PROGRESS",
  plannedStartDate: dateAt(-20),
  plannedEndDate: dateAt(5),
  // Terisi karena vannya SUDAH dimuat — bukan karena ada aksi "Mulai trip".
  actualStartAt: timeAt(-20),
  actualEndAt: null,
  notes: "Trip Aceh berjalan",
  createdTz: "Asia/Jakarta",
};

/**
 * Trip `PLANNED` — vannya belum dimuat, karena itu `actualStartAt` null.
 *
 * Ada supaya transisi "muat van mengubah status SENDIRI ke IN_PROGRESS" (UC-O-16 Alt-A)
 * bisa dibuktikan di mode mock. Dengan satu trip yang sudah berjalan saja, satu-satunya
 * efek samping paling khas modul ini tak pernah bisa dicoba sebelum rilis.
 */
export const mockPlannedTrip: Trip = {
  id: IDS.tripSumbar,
  routeId: IDS.routeSumbar,
  routeName: "Rute Sumbar",
  salesUserId: IDS.userSales,
  salesUserName: "Fajri Khairan Masti",
  vanLocationId: IDS.locVan,
  status: "PLANNED",
  plannedStartDate: dateAt(7),
  plannedEndDate: dateAt(14),
  actualStartAt: null,
  actualEndAt: null,
  notes: null,
  createdTz: "Asia/Jakarta",
};

/**
 * SELURUH trip, seperti seed V010 — sumber angka "Dipakai trip" pada daftar rute dan
 * dasar guard hapus di klaster mock.
 *
 * Keduanya milik sales yang SAMA dan itu disengaja: aturannya "satu sales satu trip
 * BERJALAN" (UC-O-16 E1), bukan "satu trip". Menjadwalkan trip berikutnya tetap boleh,
 * dan fixture yang melarangnya akan membuat guard-nya tampak lebih ketat dari kenyataan.
 */
export const mockTrips: Trip[] = [mockActiveTrip, mockPlannedTrip];

/**
 * Muat van yang MELAHIRKAN `mockActiveTrip.actualStartAt`.
 *
 * Dua baris untuk produk yang SAMA (sanjai 100 + 78) — sengaja, sebab itulah bentuk
 * paling lazim di gudang dan sekaligus kasus yang harus menghasilkan SATU movement
 * agregat 178 pcs. Fixture berisi satu kardus per produk tak pernah bisa membuktikannya.
 */
export const mockVanLoadings: VanLoading[] = [
  {
    id: IDS.vanLoadingAceh,
    tripId: IDS.tripAceh,
    tripStatus: "IN_PROGRESS",
    sourceLocationId: IDS.locWarehouse,
    vanLocationId: IDS.locVan,
    loadedAt: timeAt(-20),
    notes: null,
    items: [
      { id: "72000000-0000-4000-8000-000000000001", packageLabel: "K-01", packageType: "KARDUS", productId: IDS.prodSanjai, condition: "GOOD", qty: 100, weightKg: 12.5 },
      { id: "72000000-0000-4000-8000-000000000002", packageLabel: "K-02", packageType: "KARDUS", productId: IDS.prodSanjai, condition: "GOOD", qty: 78, weightKg: 9.75 },
      { id: "72000000-0000-4000-8000-000000000003", packageLabel: "K-03", packageType: "KARDUS", productId: IDS.prodKarak, condition: "GOOD", qty: 60, weightKg: 8 },
    ],
    createdTz: "Asia/Jakarta",
  },
];

/**
 * Kiriman TANPA `topupRequestId` — cargo memang boleh dikirim tanpa diminta.
 *
 * Sengaja begitu supaya keadaan awal mode mock tidak menyiratkan bahwa cargo selalu
 * lahir dari permintaan top-up; `topupPending` di bawah dibiarkan belum terjawab agar
 * alur "buat cargo → status permintaan bergerak sendiri" bisa dicoba dari nol.
 */
export const mockCargoShipments: CargoShipment[] = [
  {
    id: IDS.cargoAceh,
    docNo: docNoAt("CG", -6, 1),
    tripId: IDS.tripAceh,
    topupRequestId: null,
    expedition: "Sentral Cargo",
    trackingNo: "SC-99812",
    destinationCity: "Banda Aceh",
    destinationLoket: "Loket Simpang Lima",
    shippedAt: timeAt(-6),
    estimatedArrivalAt: timeAt(-4),
    totalWeightKg: 21.25,
    status: "IN_TRANSIT",
    notes: null,
    items: [
      { id: "75000000-0000-4000-8000-000000000001", packageLabel: "C-01", packageType: "KARDUS", productId: IDS.prodKarak, condition: "GOOD", qty: 60, weightKg: 21.25 },
    ],
    createdTz: "Asia/Jakarta",
  },
];

/**
 * Kotak masuk gudang. Dua baris dengan status berbeda, dan keduanya perlu:
 * `PENDING` memasok banner antrean, `REJECTED` membuktikan alasan penolakan benar-benar
 * ditampilkan — bukan sekadar label status yang tak menjelaskan apa pun kepada sales.
 */
export const mockTopupRequests: TopupRequest[] = [
  {
    id: IDS.topupPending,
    tripId: IDS.tripAceh,
    requestedByUserId: IDS.userSales,
    requestedByUserName: "Fajri Khairan Masti",
    destination: "Loket Simpang Lima, Banda Aceh",
    notes: "Sanjai habis di outlet ketiga",
    status: "PENDING",
    rejectReason: null,
    cargoShipmentId: null,
    requestedAt: timeAt(-2),
    items: [
      { id: "77000000-0000-4000-8000-000000000001", productId: IDS.prodSanjai, productName: "Keripik Sanjai Balado 250g", qty: 120, fulfilledQty: 0 },
      { id: "77000000-0000-4000-8000-000000000002", productId: IDS.prodRendang, productName: "Rendang Kering 200g", qty: 40, fulfilledQty: 0 },
    ],
    createdTz: "Asia/Jakarta",
  },
  {
    id: IDS.topupRejected,
    tripId: IDS.tripAceh,
    requestedByUserId: IDS.userSales,
    requestedByUserName: "Fajri Khairan Masti",
    destination: "Loket Bireuen",
    notes: null,
    status: "REJECTED",
    rejectReason: "Stok gudang kosong, tunggu batch produksi Kamis",
    cargoShipmentId: null,
    requestedAt: timeAt(-9),
    items: [
      { id: "77000000-0000-4000-8000-000000000003", productId: IDS.prodTalas, productName: "Keripik Talas 250g", qty: 80, fulfilledQty: 0 },
    ],
    createdTz: "Asia/Jakarta",
  },
];

/**
 * Titipan yang terambil SEBAGIAN — 40 dari 100 — sehingga statusnya tetap `OPEN`.
 *
 * Keadaan inilah yang paling mudah dirender salah (dikira sudah selesai karena "ada
 * pengambilan"), dan yang harus tetap terlihat setelah tripnya ditutup (UC-O-17 Alt-A).
 */
export const mockStockTitips: StockTitip[] = [
  {
    id: IDS.titipLoket,
    tripId: IDS.tripAceh,
    sourceLocationId: IDS.locVan,
    titipLocationId: IDS.locTitipLoket,
    titipPlaceName: "Loket Sentral Bireuen",
    titipedAt: timeAt(-7),
    notes: "Van penuh, sisanya dititip",
    status: "OPEN",
    items: [
      { id: "79000000-0000-4000-8000-000000000001", packageLabel: "T-01", packageType: "PLASTIK", productId: IDS.prodRendang, productName: "Rendang Kering 200g", condition: "GOOD", qty: 100, pickedQty: 40, weightKg: 8 },
    ],
    createdTz: "Asia/Jakarta",
  },
];

/**
 * Biaya trip — TIGA kategori berbeda, supaya rekap `summary.byCategory` benar-benar
 * punya sesuatu untuk dipecah. Satu kategori saja membuat rekapnya terlihat benar
 * meski penjumlahannya salah.
 */
export const mockExpenses: Expense[] = [
  {
    id: IDS.expenseFuel,
    docNo: docNoAt("EX", -18, 1),
    tripId: IDS.tripAceh,
    category: "FUEL",
    amount: 250_000,
    photoUrl: null,
    spentAt: timeAt(-18),
    notes: "Isi solar di Bireuen",
    createdTz: "Asia/Jakarta",
  },
  {
    id: IDS.expenseFood,
    docNo: docNoAt("EX", -17, 2),
    tripId: IDS.tripAceh,
    category: "FOOD",
    amount: 85_000,
    photoUrl: null,
    spentAt: timeAt(-17),
    notes: null,
    createdTz: "Asia/Jakarta",
  },
  {
    id: IDS.expenseLodging,
    docNo: docNoAt("EX", -16, 3),
    tripId: IDS.tripAceh,
    category: "LODGING",
    amount: 180_000,
    photoUrl: null,
    spentAt: timeAt(-16),
    notes: "Penginapan 2 malam",
    createdTz: "Asia/Jakarta",
  },
];

/**
 * Sebarannya SENGAJA mencerminkan seed SQL §9.10 supaya kedua mode menunjukkan
 * keadaan yang sama:
 *
 *   outletSumber : lunas + sebagian(lewat tempo) + 2 belum bayar → OVERDUE
 *   outletGrosir : 1 belum bayar, belum jatuh tempo              → PENDING
 *   outletAmbun  : tanpa invoice (kunjungan tutup, tanpa dokumen)  → PAID
 *   outletMaju   : tanpa transaksi apa pun                       → keadaan kosong
 *
 * Angkanya pun sama dengan seed SQL, sehingga selisih apa pun antara mode mock dan
 * mode backend langsung terbaca sebagai bug, bukan sebagai "datanya memang beda".
 */
/**
 * Tipenya menuntut `paidAmount`/`outstandingAmount` TERISI, tidak sekadar `Invoice`:
 * fixture ini juga menjadi isi `/sync/pull` (§15.1), tempat kedua angka itu WAJIB —
 * ia masukan alokasi pembayaran offline. Baris tanpa sisa tagihan akan lolos di sini
 * lalu ditolak boundary sinkron, jauh dari tempat kekurangannya terlihat.
 */
export const mockOutstandingInvoices: (Invoice &
  Required<Pick<Invoice, "paidAmount" | "outstandingAmount">>)[] = [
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
 * Nilai AWAL saja — route mock menghitung ulang piutang dari daftar invoice, persis
 * seperti `ReceivableRepository.summarize`. Membaca angka tersimpan
 * akan membuat pembayaran di mode mock tidak mengubah apa pun, dan bug perhitungannya
 * baru terlihat setelah pindah ke backend.
 */
export const mockReceivables: Receivable[] = [
  {
    outletId: IDS.outletSumber,
    outletName: "Toko Sumber Rejeki",
    outstandingInvoiceCount: 3,
    outstandingAmount: 401000,
    oldestDueDate: dateAt(-36),
    status: "OVERDUE",
  },
];

// `mockCreditBalances` DIHAPUS 14 Agu 2026 bersama seluruh saldo kredit outlet.
// Fixture-nya dulu memperagakan "kelebihan bayar tanpa satu pun invoice" — keadaan yang
// tak punya jalan lahir setelah refund dicabut, dan yang membuat piutang di layar
// menyusut sebesar uang yang tak pernah ada.
