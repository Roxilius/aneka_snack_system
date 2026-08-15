/**
 * Fixtures stok BASE (ikut DTO backend `snack-stock`): saldo per (lokasi, kondisi),
 * pergerakan, batch produksi, dan BAHAN forecast (arus keluar — hasilnya diturunkan
 * mock-store, bukan disimpan di sini; alasannya di `mockProductOutflows`).
 *
 * Dirancang di sekitar SATU produk contoh — `prodKarakBesar` (Karak Kaliang 200g) — yang
 * juga muncul di peringatan "Stok Menipis" dashboard owner, supaya alurnya nyambung:
 * dashboard memperingatkan → klik → halaman detail menjelaskan sebab dan tindakannya.
 * Produk lain sengaja dibuat tipis; yang diuji layar detail adalah bentuk datanya.
 *
 * Kondisi mengikuti PRD §206: `GOOD` dan `OBBF` sama-sama LAYAK JUAL (OBBF hanya lewat
 * best-before, belum kedaluwarsa), sedangkan `SPOILED` tidak dihitung sebagai stok jual.
 */
import type { ProductionBatch, StockBalance, StockMovement, UUID } from "@anekasnack/types";
import { IDS } from "./ids";

// ── Waktu relatif (lihat `mockProductOutflows` untuk alasan pola ini) ─────────

/** Indonesia tak mengenal DST, jadi WIB selalu tepat 7 jam di depan UTC. */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Tengah malam WIB pada hari ke-`daysAgo` sebelum hari ini, sebagai `Date` yang
 * komponennya dibaca lewat `getUTC*` — bukan waktu UTC sungguhan.
 *
 * Tanggal ditentukan di WIB, bukan di zona mesin: CI berjalan UTC sedangkan mesin
 * pengembang WIB, dan "kemarin" di UTC bisa berarti "hari ini" di WIB. Kalau fixture
 * memakai zona mesin, cacah "Mutasi Hari Ini" akan berbeda di CI dan di laptop tanpa
 * ada yang menyentuh kode.
 */
function wibDay(daysAgo: number): Date {
  const wibNow = new Date(Date.now() + WIB_OFFSET_MS);
  return new Date(
    Date.UTC(wibNow.getUTCFullYear(), wibNow.getUTCMonth(), wibNow.getUTCDate() - daysAgo),
  );
}

/**
 * Timestamp naif ber-makna UTC untuk sebuah JAM DINDING WIB.
 *
 * Fixture ditulis memakai jam yang dibaca manusia ("06:30 WIB"), lalu dikonversi ke
 * bentuk simpan backend (naif, ber-makna UTC — DB_SCHEMA §1). "06:30 WIB hari ini"
 * karenanya lahir sebagai "…T23:30:00" bertanggal KEMARIN, dan itulah baris yang
 * membuktikan batas hari dihitung di WIB: pemeriksaan yang memakai tanggal UTC akan
 * melewatkannya.
 */
function wibAt(daysAgo: number, wibClock: string): string {
  const [hour = 0, minute = 0] = wibClock.split(":").map(Number);
  const midnight = wibDay(daysAgo).getTime() - WIB_OFFSET_MS;
  const wanted = midnight + hour * 3_600_000 + minute * 60_000;
  /*
   * DIJEPIT ke "tidak sesudah sekarang". Jam dinding di fixture ditulis sebagai jam
   * kerja ("06:30 WIB"), sedangkan test bisa dijalankan pukul 01:00 WIB — dan mutasi
   * bertanggal HARI INI pukul 06:30 pun belum terjadi. Tanpa jepitan ini seluruh
   * fixture hari-ini berada di masa depan setiap kali gate dijalankan sebelum jam
   * terakhir yang disebut, yang terbaca sebagai offset waktu yang terbalik.
   *
   * Batas bawahnya tengah malam WIB hari itu juga, supaya jepitan tak pernah menggeser
   * baris ke hari sebelumnya — justru pembagian hari WIB yang sedang diperagakan.
   */
  const ms = Math.max(midnight, Math.min(wanted, Date.now()));
  return new Date(ms).toISOString().slice(0, 19);
}

/** Tanggal kalender WIB (`YYYY-MM-DD`) — untuk field tanggal polos, bukan timestamp. */
function wibDate(daysAgo: number): string {
  return wibDay(daysAgo).toISOString().slice(0, 10);
}

/** Tanggal kadaluarsa: `monthsAhead` bulan setelah tanggal produksi. */
function wibDatePlusMonths(daysAgo: number, monthsAhead: number): string {
  const day = wibDay(daysAgo);
  return new Date(
    Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + monthsAhead, day.getUTCDate()),
  )
    .toISOString()
    .slice(0, 10);
}

/**
 * Kode batch memuat tanggal produksinya (`KK200-0718`), jadi ia ikut diturunkan —
 * kode beku di atas tanggal yang bergerak akan menyebut hari yang salah.
 *
 * `docNo` SENGAJA tidak ikut: penomoran dokumen wewenang `DocumentNumberService`, dan
 * menirunya di fixture melahirkan aturan penomoran kedua. Di mode mock nomor dokumen
 * memang bisa menyebut bulan yang tidak cocok dengan tanggalnya.
 */
function batchCode(prefix: string, daysAgo: number): string {
  return `${prefix}-${wibDate(daysAgo).slice(5).replace("-", "")}`;
}

/**
 * Offset hari untuk peristiwa yang dipakai lebih dari satu fixture — batch produksi dan
 * pergerakan stok yang diterbitkannya HARUS menyebut hari yang sama, sebab
 * `/owner/products/[id]` memajang keduanya berdampingan.
 */
const BATCH_KARAK_BESAR_DAYS_AGO = 26;
const BATCH_KARAK_BESAR_LAMA_DAYS_AGO = 46;
const BATCH_SANJAI_DAYS_AGO = 0;

/**
 * Saldo per (lokasi, kondisi). `lastMovementAt` memakai offset yang sama dengan
 * pergerakan yang membentuknya — mock-store memperbaruinya setiap kali movement dicatat
 * (`recordMovement`), jadi nilai awal yang tertinggal di masa lalu akan membuat baris
 * yang belum tersentuh berselisih dengan riwayatnya sendiri.
 */
export const mockStockBalances: StockBalance[] = [
  {
    productId: IDS.prodKarakBesar,
    productName: "Karak Kaliang 200g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "GOOD",
    qty: 8,
    lastMovementAt: wibAt(0, "10:05"),
  },
  {
    productId: IDS.prodKarakBesar,
    productName: "Karak Kaliang 200g",
    locationId: IDS.locVan,
    locationName: "Van Aceh",
    locationType: "VAN",
    condition: "GOOD",
    qty: 4,
    lastMovementAt: wibAt(0, "08:20"),
  },
  {
    productId: IDS.prodKarakBesar,
    productName: "Karak Kaliang 200g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "SPOILED",
    qty: 3,
    lastMovementAt: wibAt(4, "11:00"),
  },
  {
    productId: IDS.prodSanjai,
    productName: "Keripik Sanjai Balado 100g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "GOOD",
    qty: 220,
    lastMovementAt: wibAt(BATCH_SANJAI_DAYS_AGO, "09:40"),
  },
  // OBBF ikut dihitung layak jual — baris ini yang membuktikannya di layar.
  {
    productId: IDS.prodSanjai,
    productName: "Keripik Sanjai Balado 100g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "OBBF",
    qty: 15,
    lastMovementAt: wibAt(9, "10:00"),
  },
  {
    productId: IDS.prodKarak,
    productName: "Karak Kaliang 100g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "GOOD",
    qty: 46,
    lastMovementAt: wibAt(7, "10:00"),
  },
];

/**
 * Pergerakan stok. Waktunya RELATIF hari ini, bukan tanggal absolut — alasan yang sama
 * dengan `mockProductOutflows`: fixture bertanggal tetap akan menua, dan kartu "Mutasi
 * Hari Ini" (§14.2) diam-diam jatuh ke 0/0/0 beberapa minggu kemudian tanpa ada yang
 * menyentuh kode.
 *
 * Tiga baris pertama sengaja jatuh di HARI INI dan masing-masing mewakili satu kolom
 * cacahan yang berbeda:
 *
 * - **06:30 WIB** — sengaja sebelum pukul 07:00, sehingga dalam UTC ia bertanggal
 *   KEMARIN. Baris inilah yang membuktikan batas hari dihitung di WIB; pemeriksaan
 *   yang memakai tanggal UTC akan melewatkannya dan `out` berkurang satu.
 * - **`TRANSFER`** ikut hari ini tetapi TIDAK dicacah: perpindahan antar lokasi
 *   internal bukan barang masuk maupun keluar (§14.2). Ia ada di sini supaya
 *   pengecualian itu punya baris yang membuktikannya, bukan sekadar tertulis.
 * - Selebihnya `IN` dan `ADJUSTMENT`, satu-satu.
 *
 * Jam dindingnya tetap (bukan "N jam lalu") supaya susunan ceritanya bisa dibaca. Yang
 * jamnya belum lewat tidak ikut dicacah — persis seperti backend, yang batas atas
 * rentangnya `now`, bukan akhir hari.
 */
export const mockStockMovements: StockMovement[] = [
  {
    id: "a0000000-0000-4000-8000-000000000001",
    docNo: "IN-0726-000132",
    productId: IDS.prodKarakBesar,
    fromLocationId: IDS.locVan,
    toLocationId: null,
    qty: 24,
    condition: "GOOD",
    movementType: "OUT",
    refType: "QUOTATION",
    refId: IDS.invA,
    notes: "Penjualan · Toko Sumber Rejeki",
    createdAt: wibAt(0, "06:30"),
    createdTz: "Asia/Jakarta",
  },
  {
    id: "a0000000-0000-4000-8000-000000000002",
    docNo: "TP-0726-000018",
    productId: IDS.prodKarakBesar,
    fromLocationId: IDS.locWarehouse,
    toLocationId: IDS.locVan,
    qty: 40,
    condition: "GOOD",
    movementType: "TRANSFER",
    refType: "VAN_LOADING",
    refId: IDS.tripAceh,
    notes: "Top-up van · permintaan sales",
    createdAt: wibAt(0, "08:20"),
    createdTz: "Asia/Jakarta",
  },
  {
    id: "a0000000-0000-4000-8000-000000000003",
    docNo: "OP-0726-000004",
    productId: IDS.prodKarakBesar,
    fromLocationId: IDS.locWarehouse,
    toLocationId: null,
    qty: 3,
    condition: "GOOD",
    movementType: "ADJUSTMENT",
    refType: "OPNAME_ADJUSTMENT",
    refId: null,
    notes: "Opname gudang · selisih kurang",
    createdAt: wibAt(0, "10:05"),
    createdTz: "Asia/Jakarta",
  },
  {
    id: "a0000000-0000-4000-8000-000000000004",
    docNo: "PB-0726-000009",
    productId: IDS.prodKarakBesar,
    fromLocationId: null,
    toLocationId: IDS.locWarehouse,
    qty: 300,
    condition: "GOOD",
    movementType: "IN",
    refType: "PRODUCTION",
    refId: "b0000000-0000-4000-8000-000000000001",
    notes: "Batch produksi masuk",
    createdAt: wibAt(BATCH_KARAK_BESAR_DAYS_AGO, "08:00"),
    createdTz: "Asia/Jakarta",
  },
  {
    id: "a0000000-0000-4000-8000-000000000005",
    docNo: "PB-0726-000012",
    productId: IDS.prodSanjai,
    fromLocationId: null,
    toLocationId: IDS.locWarehouse,
    qty: 500,
    condition: "GOOD",
    movementType: "IN",
    refType: "PRODUCTION",
    refId: "b0000000-0000-4000-8000-000000000003",
    notes: null,
    createdAt: wibAt(BATCH_SANJAI_DAYS_AGO, "09:40"),
    createdTz: "Asia/Jakarta",
  },
];

/**
 * Batch produksi. Tanggalnya diturunkan dari offset yang SAMA dengan pergerakan stok
 * yang diterbitkannya — `/owner/products/[id]` memajang riwayat mutasi dan daftar batch
 * berdampingan, jadi dua tanggal berbeda untuk satu peristiwa akan terbaca di layar.
 *
 * `batchCode` ikut diturunkan karena memuat tanggal; `docNo` tidak (lihat `batchCode()`).
 */
export const mockProductionBatches: ProductionBatch[] = [
  {
    id: "b0000000-0000-4000-8000-000000000001",
    docNo: "PB-0726-000009",
    productId: IDS.prodKarakBesar,
    qty: 300,
    batchCode: batchCode("KK200", BATCH_KARAK_BESAR_DAYS_AGO),
    productionDate: wibDate(BATCH_KARAK_BESAR_DAYS_AGO),
    expiryDate: wibDatePlusMonths(BATCH_KARAK_BESAR_DAYS_AGO, 3),
    createdAt: wibAt(BATCH_KARAK_BESAR_DAYS_AGO, "08:00"),
    createdTz: "Asia/Jakarta",
  },
  {
    id: "b0000000-0000-4000-8000-000000000002",
    docNo: "PB-0626-000031",
    productId: IDS.prodKarakBesar,
    qty: 250,
    batchCode: batchCode("KK200", BATCH_KARAK_BESAR_LAMA_DAYS_AGO),
    productionDate: wibDate(BATCH_KARAK_BESAR_LAMA_DAYS_AGO),
    expiryDate: wibDatePlusMonths(BATCH_KARAK_BESAR_LAMA_DAYS_AGO, 3),
    createdAt: wibAt(BATCH_KARAK_BESAR_LAMA_DAYS_AGO, "08:00"),
    createdTz: "Asia/Jakarta",
  },
  {
    id: "b0000000-0000-4000-8000-000000000003",
    docNo: "PB-0726-000012",
    productId: IDS.prodSanjai,
    qty: 500,
    batchCode: batchCode("KSB100", BATCH_SANJAI_DAYS_AGO),
    productionDate: wibDate(BATCH_SANJAI_DAYS_AGO),
    // Tanpa kadaluarsa — bukan kelalaian: produk kering tertentu memang tak diberi
    // batas, dan kartu batch harus bisa merender keadaan itu.
    expiryDate: null,
    createdAt: wibAt(BATCH_SANJAI_DAYS_AGO, "09:40"),
    createdTz: "Asia/Jakarta",
  },
];

/** Satu peristiwa barang KELUAR ke outlet — bahan mentah forecast, bukan hasilnya. */
export interface MockProductOutflow {
  productId: UUID;
  /** Selisih hari terhadap HARI INI, bukan tanggal absolut. Alasannya di bawah. */
  daysAgo: number;
  qty: number;
}

/**
 * Arus keluar per produk — pengganti `mockProductForecasts` yang dulu menyimpan hasil
 * yang SUDAH dihitung.
 *
 * Dua alasan bentuknya berubah:
 *
 * 1. **Baris tersimpan tidak bisa menjawab `?period=`.** Backend menghitung ulang untuk
 *    jendela 30/60/90 (`ForecastServiceImpl`), sedangkan fixture tetap membalas angka yang
 *    sama — pemilih periode di layar akan tampak rusak di mode mock, lalu hidup sendiri
 *    begitu env diisi. Mock-store kini MENURUNKAN forecast dari sini dengan rumus yang
 *    sama, pola `withRouteCounts` yang menghitung `tripCount` dari state.
 * 2. **Offset RELATIF, bukan tanggal absolut.** Tanggal absolut menua: fixture bertanggal
 *    Juli 2026 akan keluar dari jendela 30 hari beberapa minggu kemudian, dan seluruh
 *    layar diam-diam jatuh ke keadaan "belum ada penjualan" — kerusakan yang muncul tanpa
 *    ada yang menyentuh kode.
 *
 * Sengaja hanya tiga produk yang punya riwayat. Enam sisanya (`mockProducts`) tanpa entri
 * → rata-rata 0 → `estimatedDaysCover` 999, PERSIS keadaan yang dilihat siapa pun yang
 * menjalankan proyek ini dengan seed apa adanya. Keadaan itu bukan kasus pinggiran, jadi
 * ia harus bisa dilihat di mode mock juga.
 */
export const mockProductOutflows: MockProductOutflow[] = [
  // Karak Kaliang 200g — stok 12 (di bawah ambang 30) → selalu bersaran.
  // Rata-rata & cover: 30 hari → 3/hari, 4 hari · 60 → 4/hari, 3 hari · 90 → 5/hari, 2 hari.
  { productId: IDS.prodKarakBesar, daysAgo: 5, qty: 24 },
  { productId: IDS.prodKarakBesar, daysAgo: 12, qty: 18 },
  { productId: IDS.prodKarakBesar, daysAgo: 26, qty: 30 },
  { productId: IDS.prodKarakBesar, daysAgo: 44, qty: 120 },
  { productId: IDS.prodKarakBesar, daysAgo: 75, qty: 200 },

  // Keripik Sanjai Balado 100g — stok 235 (aman) → TANPA saran, dan itu disengaja:
  // baris tanpa `reorderSuggestion` tetap harus tampil, bukan disaring diam-diam.
  { productId: IDS.prodSanjai, daysAgo: 3, qty: 40 },
  { productId: IDS.prodSanjai, daysAgo: 18, qty: 45 },
  { productId: IDS.prodSanjai, daysAgo: 28, qty: 40 },
  { productId: IDS.prodSanjai, daysAgo: 50, qty: 90 },
  { productId: IDS.prodSanjai, daysAgo: 82, qty: 240 },

  // Karak Kaliang 100g — stok 46 (aman, ambang 30) → juga tanpa saran.
  { productId: IDS.prodKarak, daysAgo: 9, qty: 20 },
  { productId: IDS.prodKarak, daysAgo: 21, qty: 16 },
  { productId: IDS.prodKarak, daysAgo: 55, qty: 90 },
  { productId: IDS.prodKarak, daysAgo: 70, qty: 150 },
];
