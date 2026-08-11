/**
 * Fixtures stok BASE (ikut DTO backend `snack-stock`): saldo per (lokasi, kondisi),
 * pergerakan, batch produksi, dan forecast.
 *
 * Dirancang di sekitar SATU produk contoh — `prodKarakBesar` (Karak Kaliang 200g) — yang
 * juga muncul di peringatan "Stok Menipis" dashboard owner, supaya alurnya nyambung:
 * dashboard memperingatkan → klik → halaman detail menjelaskan sebab dan tindakannya.
 * Produk lain sengaja dibuat tipis; yang diuji layar detail adalah bentuk datanya.
 *
 * Kondisi mengikuti PRD §206: `GOOD` dan `OBBF` sama-sama LAYAK JUAL (OBBF hanya lewat
 * best-before, belum kedaluwarsa), sedangkan `SPOILED` tidak dihitung sebagai stok jual.
 */
import type {
  ProductForecast,
  ProductionBatch,
  StockBalance,
  StockMovement,
} from "@anekasnack/types";
import { IDS } from "./ids";

export const mockStockBalances: StockBalance[] = [
  {
    productId: IDS.prodKarakBesar,
    productName: "Karak Kaliang 200g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "GOOD",
    qty: 8,
    lastMovementAt: "2026-07-25T02:10:00",
  },
  {
    productId: IDS.prodKarakBesar,
    productName: "Karak Kaliang 200g",
    locationId: IDS.locVan,
    locationName: "Van Aceh",
    locationType: "VAN",
    condition: "GOOD",
    qty: 4,
    lastMovementAt: "2026-07-23T01:30:00",
  },
  {
    productId: IDS.prodKarakBesar,
    productName: "Karak Kaliang 200g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "SPOILED",
    qty: 3,
    lastMovementAt: "2026-07-21T04:00:00",
  },
  {
    productId: IDS.prodSanjai,
    productName: "Keripik Sanjai Balado 100g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "GOOD",
    qty: 220,
    lastMovementAt: "2026-07-24T03:00:00",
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
    lastMovementAt: "2026-07-20T03:00:00",
  },
  {
    productId: IDS.prodKarak,
    productName: "Karak Kaliang 100g",
    locationId: IDS.locWarehouse,
    locationName: "Gudang Utama",
    locationType: "WAREHOUSE",
    condition: "GOOD",
    qty: 46,
    lastMovementAt: "2026-07-22T03:00:00",
  },
];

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
    createdAt: "2026-07-25T02:10:00",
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
    createdAt: "2026-07-23T01:30:00",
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
    createdAt: "2026-07-21T04:00:00",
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
    createdAt: "2026-07-18T01:00:00",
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
    createdAt: "2026-07-24T03:00:00",
    createdTz: "Asia/Jakarta",
  },
];

export const mockProductionBatches: ProductionBatch[] = [
  {
    id: "b0000000-0000-4000-8000-000000000001",
    docNo: "PB-0726-000009",
    productId: IDS.prodKarakBesar,
    qty: 300,
    batchCode: "KK200-0718",
    productionDate: "2026-07-18",
    expiryDate: "2026-10-18",
    createdAt: "2026-07-18T01:00:00",
    createdTz: "Asia/Jakarta",
  },
  {
    id: "b0000000-0000-4000-8000-000000000002",
    docNo: "PB-0626-000031",
    productId: IDS.prodKarakBesar,
    qty: 250,
    batchCode: "KK200-0629",
    productionDate: "2026-06-29",
    expiryDate: "2026-09-29",
    createdAt: "2026-06-29T01:00:00",
    createdTz: "Asia/Jakarta",
  },
  {
    id: "b0000000-0000-4000-8000-000000000003",
    docNo: "PB-0726-000012",
    productId: IDS.prodSanjai,
    qty: 500,
    batchCode: "KSB100-0724",
    productionDate: "2026-07-24",
    expiryDate: null,
    createdAt: "2026-07-24T03:00:00",
    createdTz: "Asia/Jakarta",
  },
];

export const mockProductForecasts: ProductForecast[] = [
  {
    productId: IDS.prodKarakBesar,
    productName: "Karak Kaliang 200g",
    movingAverage30: 35,
    currentStock: 12,
    estimatedDaysCover: 0.34,
    reorderSuggestion: { qty: 500, urgency: "HIGH" },
  },
  {
    productId: IDS.prodSanjai,
    productName: "Keripik Sanjai Balado 100g",
    movingAverage30: 41.5,
    currentStock: 235,
    estimatedDaysCover: 5.7,
    reorderSuggestion: null,
  },
];
