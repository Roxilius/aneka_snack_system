import { describe, expect, it } from "vitest";
import { loginRequestSchema, loginResultSchema, roleDetailSchema, userSchema } from "./auth";
import {
  activitySchema,
  auditLogDetailSchema,
  auditLogPageSchema,
  auditLogSchema,
  cargoPickupPayloadSchema,
  cargoPickupSchema,
  cargoShipmentSchema,
  categorySchema,
  createExpensePayloadSchema,
  createTitipPayloadSchema,
  createTopupPayloadSchema,
  expenseListSchema,
  expenseSchema,
  focListSchema,
  focTransactionSchema,
  invoiceSchema,
  notificationFeedSchema,
  createOutletPayloadSchema,
  outletSchema,
  performanceExpenseSchema,
  performanceFocSchema,
  performanceInvoiceSchema,
  performanceTripSchema,
  salesPerformanceDetailSchema,
  salesPerformanceKpiSchema,
  salesPerformanceListSchema,
  salesPerformanceSchema,
  salesPerformanceSummarySchema,
  receivableAgingPageSchema,
  receivableAgingSchema,
  receivableSchema,
  receiptSchema,
  reportExportPageSchema,
  reportExportSchema,
  routeSchema,
  systemSettingSchema,
  systemSettingsSchema,
  lastCheckInSchema,
  monitorActivitySchema,
  monitorDocumentSchema,
  monitorOutletSchema,
  tripMonitorSchema,
  tripMonitorSummarySchema,
  salesDashboardSchema,
  salesSummarySchema,
  priceCodeItemSchema,
  priceCodeSchema,
  ownerDashboardSchema,
  productCreateSchema,
  productForecastSchema,
  productionBatchSchema,
  receiptCreateSchema,
  officeReceiptCreateSchema,
  stockBalanceSchema,
  stockLocationListSchema,
  stockLocationSchema,
  stockMovementSchema,
  stockTitipSchema,
  titipPickupPayloadSchema,
  titipPickupSchema,
  topupRequestSchema,
  tripClosureSchema,
  tripDetailSchema,
  tripSchema,
  stockOpnameSchema,
  vanLoadingSchema,
  warehouseDashboardSchema,
} from "./domain";
import { pageResponseSchema } from "./common";
import {
  collectPhotoValues,
  documentIdOf,
  payloadReferences,
  OUTBOX_PHOTO_FIELDS,
  photoKindOf,
  OUTBOX_PUSH_ORDER,
  outboxEntitySchema,
  outboxItemSchema,
  replacePhotoValues,
  stockDeltasOf,
} from "./outbox";
import { fileKindSchema, filePresignRequestSchema, filePresignResponseSchema } from "./files";
import {
  activityPhotosPayloadSchema,
  balanceStockDocumentSchema,
  balanceStockPayloadSchema,
  cancelActivityPayloadSchema,
  cancelActivityResponseSchema,
  checkInPayloadSchema,
  checkoutPayloadSchema,
  createQuotationPayloadSchema,
  createReceiptPayloadSchema,
  swapPayloadSchema,
} from "./domain";
import {
  syncInvoiceSchema,
  syncPriceCodeItemSchema,
  syncPullSchema,
  syncVisitBalanceSchema,
  syncVisitDocumentsSchema,
  syncVisitFocSchema,
  syncVisitQuotationSchema,
  syncVisitReceiptSchema,
  syncVisitSwapSchema,
} from "./sync";

describe("auth contracts", () => {
  it("platform default MOBILE", () => {
    const parsed = loginRequestSchema.parse({ email: "a@b.com", password: "secret1" });
    expect(parsed.platform).toBe("MOBILE");
  });

  it("WEB login result boleh tanpa token", () => {
    const r = loginResultSchema.safeParse({
      user: { id: "550e8400-e29b-41d4-a716-446655440000", email: "o@x.com", fullName: "O", role: { name: "OWNER", permissions: ["outlet:approve"] } },
    });
    expect(r.success).toBe(true);
  });
});

/**
 * Golden fixture — DISALIN dari backend yang berjalan, bukan ditulis dari ingatan.
 *
 * Dua jalur ini mengirim `permissions` dalam bentuk yang BERBEDA dan sengaja tidak
 * diseragamkan (`Role.permissions: string[] | Permission[]`). Fixture di bawah menjaga
 * agar keduanya tetap punya skemanya masing-masing: menyeragamkannya akan membuat
 * `/auth/me` lolos meski mengirim bentuk yang salah — dan payload itu sumber SELURUH
 * gating RBAC.
 */
describe("users & roles (§4.1–4.2) — golden fixture dari backend", () => {
  // UserResponse: Jackson menyerialkan komponen record yang null, jadi `phone` dan
  // `lastLoginAt` datang sebagai `null` — bukan field yang hilang.
  const userResponse = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    email: "owner@anekasnack.com",
    fullName: "Bapak Hasan",
    phone: null,
    role: { name: "OWNER", permissions: ["activity:cancel", "user:manage"] },
    isActive: true,
    lastLoginAt: null,
    createdAt: "2026-08-10T09:15:00",
  };

  it("UserResponse dengan phone & lastLoginAt null diterima", () => {
    expect(userSchema.safeParse(userResponse).success).toBe(true);
  });

  it("userSchema membawa isActive, lastLoginAt, dan createdAt", () => {
    const parsed = userSchema.parse(userResponse);
    expect(parsed.isActive).toBe(true);
    expect(parsed.lastLoginAt).toBeNull();
    expect(parsed.createdAt).toBe("2026-08-10T09:15:00");
  });

  it("userSchema tetap menuntut permissions berupa STRING (jalur auth §2.1/§2.3)", () => {
    const objectPermissions = {
      ...userResponse,
      role: {
        name: "OWNER",
        permissions: [{ id: "550e8400-e29b-41d4-a716-446655440001", resource: "user", action: "manage" }],
      },
    };
    expect(userSchema.safeParse(objectPermissions).success).toBe(false);
  });

  // RoleResponse (§4.2): permissions berupa OBJEK ber-`id` — id itulah yang dipakai
  // frontend untuk menyusun `permissionIds` pada PUT /roles/{id}/permissions.
  const roleResponse = {
    id: "550e8400-e29b-41d4-a716-446655440010",
    name: "OWNER",
    description: "Pemilik UMKM, full access",
    permissions: [
      {
        id: "550e8400-e29b-41d4-a716-446655440011",
        resource: "activity",
        action: "cancel",
        description: "Cancel activity",
      },
      // Deskripsi nullable di DDL (V002) — satu izin tanpa deskripsi tidak boleh
      // menjatuhkan seluruh daftar role.
      {
        id: "550e8400-e29b-41d4-a716-446655440012",
        resource: "user",
        action: "manage",
        description: null,
      },
    ],
  };

  it("RoleResponse dengan permission berupa objek diterima", () => {
    expect(roleDetailSchema.safeParse(roleResponse).success).toBe(true);
  });

  it("RoleResponse tanpa id ditolak — layar memakainya sebagai roleId", () => {
    const { id: _id, ...tanpaId } = roleResponse;
    expect(roleDetailSchema.safeParse(tanpaId).success).toBe(false);
  });

  it("roleDetailSchema menolak permissions berupa string (jalur /roles, bukan auth)", () => {
    const stringPermissions = { ...roleResponse, permissions: ["user:manage"] };
    expect(roleDetailSchema.safeParse(stringPermissions).success).toBe(false);
  });
});

describe("receiptCreate — validasi transfer (§8.5)", () => {
  const base = {
    outletId: "550e8400-e29b-41d4-a716-446655440000",
    selectedInvoiceIds: ["550e8400-e29b-41d4-a716-446655440001"],
  };
  it("transfer tanpa ref/bukti ditolak", () => {
    const r = receiptCreateSchema.safeParse({ ...base, cashAmount: 0, transferAmount: 50000 });
    expect(r.success).toBe(false);
  });
  it("transfer dengan ref + bukti diterima", () => {
    const r = receiptCreateSchema.safeParse({
      ...base,
      cashAmount: 0,
      transferAmount: 50000,
      transferRef: "BCA-1",
      evidenceUrls: ["https://x/p.jpg"],
    });
    expect(r.success).toBe(true);
  });
});

/**
 * `POST /receipts/office` (§8.5a, 15 Agu 2026) — skema BERDIRI SENDIRI, bukan
 * `receiptCreateSchema` yang dilonggarkan. Bedanya bukan kosmetik: jalur sales lahir dari
 * trip dan WAJIB berbukti, jalur kantor tak punya trip dan sengaja TANPA bukti unggahan.
 * Satu skema untuk keduanya berarti salah satu penjaga itu harus dicabut.
 */
describe("officeReceiptCreate — pembayaran ke rekening owner (§8.5a)", () => {
  const base = {
    outletId: "550e8400-e29b-41d4-a716-446655440000",
    selectedInvoiceIds: ["550e8400-e29b-41d4-a716-446655440001"],
    createdTz: "Asia/Jakarta",
  };

  it("transfer penuh dengan transferRef diterima", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      cashAmount: 0,
      transferAmount: 350000,
      transferRef: "TRF/BSI/260815/00871",
      notes: "Transfer ke rekening owner",
    });
    expect(r.success).toBe(true);
  });

  /** Owner kadang menerima sebagian tunai di kantor — campuran BUKAN kelainan. */
  it("campuran tunai + transfer diterima", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      cashAmount: 50000,
      transferAmount: 300000,
      transferRef: "TRF/BSI/260815/00872",
    });
    expect(r.success).toBe(true);
  });

  it("tunai murni tanpa transferRef diterima — tak ada yang bisa dirujuk", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      cashAmount: 120000,
      transferAmount: 0,
    });
    expect(r.success).toBe(true);
  });

  /** Aturan lintas-field #1: kuitansi bernilai nol tidak berarti apa-apa. */
  it("total bayar nol ditolak", () => {
    const r = officeReceiptCreateSchema.safeParse({ ...base, cashAmount: 0, transferAmount: 0 });
    expect(r.success).toBe(false);
  });

  /**
   * Aturan lintas-field #2. Ia SATU-SATUNYA jejak yang bisa dijanjikan jalur ini sampai
   * T-13 ada — transfer tanpa ref adalah uang masuk yang tak bisa dicocokkan ke mutasi
   * rekening mana pun, dan ketiadaannya baru terasa saat rekonsiliasi, bukan saat dicatat.
   */
  it("transfer tanpa transferRef ditolak", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      cashAmount: 0,
      transferAmount: 350000,
    });
    expect(r.success).toBe(false);
  });

  it("transferRef berisi spasi saja ditolak — kolom terisi yang tak merujuk apa pun", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      cashAmount: 0,
      transferAmount: 350000,
      transferRef: "   ",
    });
    expect(r.success).toBe(false);
  });

  it("createdTz wajib — tanpanya kuitansi mengaku dibuat di UTC (server berjalan UTC)", () => {
    const { createdTz: _abaikan, ...tanpaTz } = base;
    const r = officeReceiptCreateSchema.safeParse({
      ...tanpaTz,
      cashAmount: 120000,
      transferAmount: 0,
    });
    expect(r.success).toBe(false);
  });

  it("selectedInvoiceIds kosong ditolak — pelunasan tanpa yang dilunasi", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      selectedInvoiceIds: [],
      cashAmount: 120000,
      transferAmount: 0,
    });
    expect(r.success).toBe(false);
  });

  it("nominal negatif ditolak", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      cashAmount: -1,
      transferAmount: 120001,
      transferRef: "TRF/BSI/260815/00873",
    });
    expect(r.success).toBe(false);
  });

  /**
   * `tripId` sengaja TIDAK ADA di skema ini, bukan opsional — dan itu yang membuat jalur
   * ini terpisah. Backend (`CreateOfficeReceiptRequest`) menolaknya dengan alasan yang
   * sama: `tripId` opsional pada jalur sales akan membuat permintaan yang KEHILANGAN
   * `tripId` (bug klien, entri outbox rusak) diam-diam melahirkan kuitansi kantor alih-alih
   * ditolak. Zod membuang key tak dikenal secara diam-diam, jadi yang dijaga di sini adalah
   * `tripId` tidak ikut TERBAWA ke hasil parse — bukan bahwa payload-nya gagal.
   */
  it("tripId yang terlanjur dikirim TIDAK ikut terbawa ke hasil parse", () => {
    const r = officeReceiptCreateSchema.safeParse({
      ...base,
      cashAmount: 120000,
      transferAmount: 0,
      tripId: "550e8400-e29b-41d4-a716-446655440009",
    });
    expect(r.success).toBe(true);
    expect(r.success && "tripId" in r.data).toBe(false);
  });
});

/*
 * `walkInSale — full payment (§10.1)` DIHAPUS 26 Agu 2026 bersama skemanya. Penjualan
 * walk-in tak lagi punya payload sendiri: ia kunjungan ber-`kind = WALK_IN` yang memakai
 * rantai yang sama dengan kunjungan outlet, dan aturan "wajib lunas" pindah ke server
 * (`WALK_IN_PAYMENT_MISMATCH`, `WALK_IN_NOT_SETTLED`). Yang menggantikannya di berkas ini
 * adalah blok `checkInPayload — walk-in` dan pagar walk-in pada slip & kuitansi di bawah.
 */

describe("ownerDashboard — boundary §14.1", () => {
  const UUID_A = "550e8400-e29b-41d4-a716-446655440010";
  const base = {
    totalSales: 28500000,
    totalReceivables: 8400000,
    totalCashOnHand: 12500000,
    activeTrips: 2,
    topProducts: [
      { productId: UUID_A, productName: "Keripik Sanjai 100g", totalQty: 1250, totalRevenue: 15000000 },
    ],
    salesTrend: [{ date: "2026-07-25", amount: 2540000 }],
    lowStockCount: 3,
    lowStockItems: [{ productId: UUID_A, name: "Karak Kaliang 200g", qty: 12, threshold: 30 }],
    recentOrders: [
      {
        id: "550e8400-e29b-41d4-a716-446655440011",
        docNo: "IN-0726-000148",
        outletName: "Toko Sumber Rejeki",
        totalAmount: 1250000,
        issuedAt: "2026-07-25T06:58:00",
        createdTz: "Asia/Jakarta",
      },
    ],
    // Ditambahkan bersama UC-O-23 (K9). Maksimal 5 baris, urut menurun, hanya yang > 0.
    topSales: [
      { salesUserId: "550e8400-e29b-41d4-a716-446655440012", salesName: "Fajri Khairan Masti", totalSales: 863_500 },
    ],
  };

  it("payload lengkap diterima", () => {
    expect(ownerDashboardSchema.safeParse(base).success).toBe(true);
  });

  /**
   * `topSales` WAJIB hadir, dan array kosong adalah keadaan yang SAH (belum ada yang
   * menjual pada periode itu) — tapi field yang HILANG bukan. Keduanya sengaja
   * dibedakan: kartunya di layar menjelaskan sebab ia kosong, sedangkan payload tanpa
   * field ini berarti backend belum memasangnya, dan itu kerusakan yang harus terlihat
   * di boundary alih-alih terbaca sebagai "bulan yang sepi".
   */
  it("topSales boleh KOSONG tapi tidak boleh HILANG", () => {
    expect(ownerDashboardSchema.safeParse({ ...base, topSales: [] }).success).toBe(true);
    const { topSales: _dibuang, ...tanpaTopSales } = base;
    expect(ownerDashboardSchema.safeParse(tanpaTopSales).success).toBe(false);
  });

  /** Batang bernilai negatif mustahil: backend hanya menyertakan sales `totalSales > 0`. */
  it("topSales dengan totalSales negatif ditolak", () => {
    expect(
      ownerDashboardSchema.safeParse({
        ...base,
        topSales: [{ ...base.topSales[0], totalSales: -1 }],
      }).success,
    ).toBe(false);
  });

  it("salesComparison boleh absen — backend belum tentu mengirimnya", () => {
    expect(ownerDashboardSchema.safeParse({ ...base, salesComparison: null }).success).toBe(true);
  });

  it("penjualan TURUN tetap valid: deltaAmount & deltaPercent boleh negatif", () => {
    const r = ownerDashboardSchema.safeParse({
      ...base,
      salesComparison: {
        previousTotalSales: 31000000,
        deltaAmount: -2500000,
        deltaPercent: -8.1,
        direction: "DOWN",
      },
    });
    expect(r.success).toBe(true);
  });

  it("direction di luar enum ditolak", () => {
    const r = ownerDashboardSchema.safeParse({
      ...base,
      salesComparison: {
        previousTotalSales: 26300000,
        deltaAmount: 2200000,
        deltaPercent: 8,
        direction: "NAIK",
      },
    });
    expect(r.success).toBe(false);
  });

  it("field agregat wajib yang hilang ditolak (kontrak, bukan sekadar tampilan)", () => {
    const { totalCashOnHand: _omitted, ...tanpaKas } = base;
    expect(ownerDashboardSchema.safeParse(tanpaKas).success).toBe(false);
  });

  it("uang negatif pada total (bukan delta) tetap ditolak", () => {
    expect(ownerDashboardSchema.safeParse({ ...base, totalReceivables: -1 }).success).toBe(false);
  });
});

describe("stockOpname", () => {
  const base = {
    id: "550e8400-e29b-41d4-a716-446655440041",
    docNo: "OP-0826-000004",
    locationId: "550e8400-e29b-41d4-a716-446655440042",
    opnameDate: "2026-08-13",
    tripId: null,
    status: "COMPLETED",
    notes: null,
    items: [
      { productId: UUID_A, condition: "GOOD", systemQty: 12, actualQty: 10, discrepancy: -2 },
    ],
    createdTz: "Asia/Jakarta",
  };

  it("payload lengkap diterima", () => {
    const parsed = stockOpnameSchema.safeParse(base);
    expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
  });

  /**
   * Selisih KURANG adalah temuan yang paling penting dari sebuah opname — barang hilang.
   * Kontrak yang menolaknya akan menggagalkan seluruh layar tepat pada baris yang paling
   * perlu dilihat.
   */
  it("discrepancy negatif diterima", () => {
    const r = stockOpnameSchema.safeParse({
      ...base,
      items: [{ ...base.items[0], actualQty: 0, discrepancy: -12 }],
    });
    expect(r.success).toBe(true);
  });

  it("systemQty negatif diterima — saldo bisa minus sebelum dikoreksi", () => {
    const r = stockOpnameSchema.safeParse({
      ...base,
      items: [{ ...base.items[0], systemQty: -3, discrepancy: 13 }],
    });
    expect(r.success).toBe(true);
  });

  /** Hitungan FISIK tidak mungkin negatif — yang minus hanya catatan sistem. */
  it("actualQty negatif ditolak", () => {
    const r = stockOpnameSchema.safeParse({
      ...base,
      items: [{ ...base.items[0], actualQty: -1 }],
    });
    expect(r.success).toBe(false);
  });

  it("opname tanpa item tetap valid — lokasi kosong yang terbukti kosong", () => {
    expect(stockOpnameSchema.safeParse({ ...base, items: [] }).success).toBe(true);
  });

  /**
   * `StockOpnameResponse` backend belum mengembalikan keduanya. Kontrak longgar supaya
   * layar tidak menjanjikan data yang tak pernah datang, dan tidak pecah bila kelak ada.
   */
  it("tripId & notes boleh absen sama sekali", () => {
    const { tripId: _t, notes: _n, ...tanpaKeduanya } = base;
    expect(stockOpnameSchema.safeParse(tanpaKeduanya).success).toBe(true);
  });

  it("status di luar enum ditolak", () => {
    expect(stockOpnameSchema.safeParse({ ...base, status: "SELESAI" }).success).toBe(false);
  });

  it("kondisi di luar enum ditolak", () => {
    const r = stockOpnameSchema.safeParse({
      ...base,
      items: [{ ...base.items[0], condition: "BAGUS" }],
    });
    expect(r.success).toBe(false);
  });
});

describe("warehouseDashboard", () => {
  const movement = {
    id: "550e8400-e29b-41d4-a716-446655440031",
    productId: UUID_A,
    productName: "Karak Kaliang 200g",
    qty: 24,
    movementType: "OUT",
    refType: "QUOTATION",
    createdAt: "2026-08-13T02:10:00",
    createdTz: "Asia/Jakarta",
  };

  const base = {
    totalProducts: 18,
    totalStockValue: 245000000,
    todayMovements: { in: 8, out: 15, adjustment: 1 },
    lowStockItems: [{ productId: UUID_A, name: "Karak Kaliang 200g", qty: 12, threshold: 30 }],
    recentMovements: [movement],
  };

  it("payload lengkap diterima", () => {
    expect(warehouseDashboardSchema.safeParse(base).success).toBe(true);
  });

  it("gudang kosong tetap valid — nol bukan kegagalan", () => {
    const kosong = {
      ...base,
      totalProducts: 0,
      totalStockValue: 0,
      todayMovements: { in: 0, out: 0, adjustment: 0 },
      lowStockItems: [],
      recentMovements: [],
    };
    expect(warehouseDashboardSchema.safeParse(kosong).success).toBe(true);
  });

  it("cacah mutasi negatif ditolak — ia banyaknya kejadian, bukan selisih", () => {
    const r = warehouseDashboardSchema.safeParse({
      ...base,
      todayMovements: { in: -1, out: 15, adjustment: 1 },
    });
    expect(r.success).toBe(false);
  });

  it("todayMovements yang tidak lengkap ditolak, bukan diisi nol diam-diam", () => {
    const r = warehouseDashboardSchema.safeParse({
      ...base,
      todayMovements: { in: 8, out: 15 },
    });
    expect(r.success).toBe(false);
  });

  it("nilai stok negatif ditolak", () => {
    expect(warehouseDashboardSchema.safeParse({ ...base, totalStockValue: -1 }).success).toBe(
      false,
    );
  });

  /**
   * `recentMovements` sengaja BUKAN `stockMovementSchema`: §14.2 mengirim bentuk yang
   * lebih ramping (tanpa lokasi, kondisi, catatan, docNo). Memakai skema penuh di sini
   * membuat kontrak menuntut field yang backend memang tidak pernah kirim.
   */
  it("bentuk ramping §14.2 diterima tanpa field milik stockMovement penuh", () => {
    const r = warehouseDashboardSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(stockMovementSchema.safeParse(movement).success).toBe(false);
  });

  it("qty mutasi boleh negatif — penyesuaian opname memang bisa mengurangi", () => {
    const r = warehouseDashboardSchema.safeParse({
      ...base,
      recentMovements: [
        {
          ...movement,
          qty: -6,
          movementType: "ADJUSTMENT",
          refType: "OPNAME_ADJUSTMENT",
        },
      ],
    });
    expect(r.success).toBe(true);
  });

  it("createdTz wajib — kartunya memajang JAM, dan jam tanpa zona tidak punya arti", () => {
    const { createdTz: _omitted, ...tanpaZona } = movement;
    const r = warehouseDashboardSchema.safeParse({ ...base, recentMovements: [tanpaZona] });
    expect(r.success).toBe(false);
  });
});

describe("salesDashboard — boundary §14.3 (UC-S-04)", () => {
  /**
   * Invarian rute: `outletsVisited + outletsToVisit === routeOutletCount`. Fixture ini
   * memegangnya (3 + 5 = 8) supaya test yang melanggarnya harus melakukannya SECARA
   * SENGAJA dan terbaca begitu.
   *
   * `outletsVisitedToday` (2) sengaja BUKAN bagian dari persamaan itu: ia mencacah
   * himpunan lain (distinct hari ini, tanpa dibatasi rute).
   */
  const base = {
    activeTrip: {
      id: "550e8400-e29b-41d4-a716-446655440051",
      routeName: "Rute Aceh",
      status: "IN_PROGRESS",
      currentDay: 3,
      totalDays: 14,
    },
    totalSales: 850000,
    totalCollected: 610000,
    cashOnHand: 450000,
    totalExpense: 175000,
    outstandingReceivablesOutlets: 2400000,
    newDebt: 240000,
    outletsVisited: 3,
    outletsVisitedToday: 2,
    routeOutletCount: 8,
    outletsToVisit: 5,
  };

  it("payload lengkap diterima", () => {
    const parsed = salesDashboardSchema.safeParse(base);
    expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
  });

  /**
   * `?period=` sudah DIHAPUS dari endpoint ini, jadi tak ada lagi field yang berubah arti
   * bersamanya. Sisa kunci lama tidak boleh diam-diam ikut lolos sebagai bagian kontrak:
   * skema `z.object` memang membuang kunci asing, dan test ini yang memastikan yang
   * terbuang adalah kunci lamanya, bukan penggantinya.
   */
  it("field lama yang DIBUANG tidak lagi menjadi bagian kontrak", () => {
    const parsed = salesDashboardSchema.parse({
      ...base,
      topProductsByMe: [{ productId: UUID_A, productName: "X", totalQty: 1, totalRevenue: 1 }],
      recentOrders: [{ id: UUID_A, docNo: "IN-1", outletName: "Y", totalAmount: 1, issuedAt: "2026-08-15T03:10:00", createdTz: "Asia/Jakarta" }],
      myOutstandingReceivables: 999,
    });
    expect(parsed).not.toHaveProperty("topProductsByMe");
    expect(parsed).not.toHaveProperty("recentOrders");
    expect(parsed).not.toHaveProperty("myOutstandingReceivables");
    expect(parsed.outstandingReceivablesOutlets).toBe(2400000);
  });

  /**
   * Sales yang tidak sedang bertrip tetap membuka layar ini — dan yang dicarinya justru
   * `outstandingReceivablesOutlets`, yang TIDAK ikut berhenti bersama tripnya. Kontrak
   * yang menuntut `activeTrip` akan menggagalkan seluruh dashboard persis di keadaan itu.
   */
  it("activeTrip null diterima — sales tanpa trip berjalan, angka trip nol", () => {
    const r = salesDashboardSchema.safeParse({
      ...base,
      activeTrip: null,
      totalSales: 0,
      totalCollected: 0,
      cashOnHand: 0,
      totalExpense: 0,
      newDebt: 0,
      outletsVisited: 0,
      outletsVisitedToday: 0,
      routeOutletCount: 0,
      outletsToVisit: 0,
    });
    expect(r.success).toBe(true);
  });

  /** Trip tanpa `plannedEndDate`. `null` BUKAN 0 — "hari 3 dari 0" kalimat yang mustahil. */
  it("totalDays null diterima — trip tanpa rencana selesai", () => {
    const r = salesDashboardSchema.safeParse({
      ...base,
      activeTrip: { ...base.activeTrip, totalDays: null },
    });
    expect(r.success).toBe(true);
  });

  /** 0 = belum berangkat (hari ini < plannedStartDate), bukan data hilang. */
  it("currentDay 0 diterima — trip yang belum berangkat", () => {
    const r = salesDashboardSchema.safeParse({
      ...base,
      activeTrip: { ...base.activeTrip, status: "PLANNED", currentDay: 0 },
    });
    expect(r.success).toBe(true);
  });

  it("field wajib yang hilang ditolak (kontrak, bukan sekadar tampilan)", () => {
    const { outstandingReceivablesOutlets: _piutang, ...tanpaPiutang } = base;
    expect(salesDashboardSchema.safeParse(tanpaPiutang).success).toBe(false);

    const { outletsVisited: _dikunjungi, ...tanpaKunjungan } = base;
    expect(salesDashboardSchema.safeParse(tanpaKunjungan).success).toBe(false);

    const { activeTrip: _trip, ...tanpaTrip } = base;
    expect(salesDashboardSchema.safeParse(tanpaTrip).success).toBe(false);
  });

  /**
   * Ketiganya BARU (15→19 Agu 2026). Absennya harus ditolak, bukan diperlakukan sebagai
   * nol: backend yang belum memasang `cashOnHand` akan membuat layar melaporkan "Rp 0
   * uang tunai di tangan" kepada sales yang kantongnya penuh, dan itu angka yang dipakai
   * memutuskan setoran.
   */
  it("field baru wajib hadir — cashOnHand, newDebt, outletsVisitedToday", () => {
    for (const kunci of ["cashOnHand", "newDebt", "outletsVisitedToday"] as const) {
      const { [kunci]: _dibuang, ...tanpa } = base;
      expect(salesDashboardSchema.safeParse(tanpa).success).toBe(false);
    }
  });

  it("uang negatif ditolak — termasuk piutang, yang tak mengenal saldo kredit", () => {
    expect(salesDashboardSchema.safeParse({ ...base, totalCollected: -1 }).success).toBe(false);
    expect(salesDashboardSchema.safeParse({ ...base, cashOnHand: -1 }).success).toBe(false);
    expect(salesDashboardSchema.safeParse({ ...base, newDebt: -1 }).success).toBe(false);
    expect(
      salesDashboardSchema.safeParse({ ...base, outstandingReceivablesOutlets: -1 }).success,
    ).toBe(false);
  });

  it("cacah outlet negatif ditolak — himpunan tak beranggota negatif", () => {
    expect(salesDashboardSchema.safeParse({ ...base, outletsToVisit: -1 }).success).toBe(false);
    expect(salesDashboardSchema.safeParse({ ...base, outletsVisitedToday: -1 }).success).toBe(
      false,
    );
  });

  /**
   * Invarian `outletsVisited + outletsToVisit === routeOutletCount` dipegang BACKEND dan
   * SENGAJA tidak ditegakkan skema. Test ini mengunci keputusan itu: respons yang
   * melanggarnya tetap lolos boundary, sebab dashboard yang gagal muat seluruhnya di
   * tangan sales yang sedang di jalan lebih merugikan daripada satu pecahan yang ganjil —
   * dan yang ganjil itu terlihat, sedangkan layar kosong tidak menjelaskan apa pun.
   */
  it("invarian rute TIDAK ditegakkan skema — ia tanggung jawab backend", () => {
    const r = salesDashboardSchema.safeParse({ ...base, outletsVisited: 3, outletsToVisit: 99 });
    expect(r.success).toBe(true);
  });

  /**
   * `outletsVisitedToday` mencacah himpunan LAIN (tanpa dibatasi rute), jadi ia boleh
   * melampaui `routeOutletCount` — sales yang seharian melayani walk-in di luar rute.
   * Menolaknya berarti menuntut penyebut yang memang bukan penyebutnya.
   */
  it("outletsVisitedToday boleh melampaui routeOutletCount — himpunannya berbeda", () => {
    const r = salesDashboardSchema.safeParse({ ...base, routeOutletCount: 8, outletsVisitedToday: 12 });
    expect(r.success).toBe(true);
  });

  it("status trip di luar enum ditolak", () => {
    const r = salesDashboardSchema.safeParse({
      ...base,
      activeTrip: { ...base.activeTrip, status: "BERJALAN" },
    });
    expect(r.success).toBe(false);
  });
});

describe("notificationFeed", () => {
  const item = {
    id: "550e8400-e29b-41d4-a716-446655440020",
    type: "LOW_STOCK",
    title: "Stok menipis",
    body: null,
    isRead: false,
    createdAt: "2026-07-25T06:00:00",
  };

  it("feed valid", () => {
    expect(notificationFeedSchema.safeParse({ unreadCount: 3, items: [item] }).success).toBe(true);
  });

  it("type di luar katalog notifikasi ditolak", () => {
    const r = notificationFeedSchema.safeParse({
      unreadCount: 1,
      items: [{ ...item, type: "PROMO" }],
    });
    expect(r.success).toBe(false);
  });

  it("unreadCount negatif ditolak", () => {
    expect(notificationFeedSchema.safeParse({ unreadCount: -1, items: [] }).success).toBe(false);
  });
});

describe("productCreate & outbox", () => {
  it("product create minimal valid", () => {
    const r = productCreateSchema.safeParse({
      sku: "KSB-100G",
      name: "Keripik",
      categoryId: "550e8400-e29b-41d4-a716-446655440000",
      basePrice: 12000,
      unit: "pcs",
    });
    expect(r.success).toBe(true);
  });
  it("outbox item butuh idempotencyKey UUID", () => {
    const r = outboxItemSchema.safeParse({
      clientId: "550e8400-e29b-41d4-a716-446655440000",
      entity: "RECEIPT",
      endpoint: "/api/receipts",
      method: "POST",
      idempotencyKey: "not-a-uuid",
      payload: {},
      createdAt: "2026-05-27T10:00:00",
    });
    expect(r.success).toBe(false);
  });
});

/**
 * Golden fixture layar Produk (§4.3–4.4, §9, §11, §14.4). Bentuknya disalin apa adanya
 * dari DTO backend — `CategoryResponse`, `StockBalanceResponse`, `StockMovementResponse`,
 * `ProductionBatchResponse`, `ForecastProductResponse` — sehingga setiap penyimpangan
 * kontrak gagal di sini, bukan di layar detail produk yang merakit lima sumber sekaligus.
 */
const UUID_A = "550e8400-e29b-41d4-a716-446655440000";
const UUID_B = "550e8400-e29b-41d4-a716-446655440001";

describe("kontrak layar Produk", () => {
  it("category — description boleh null (kolom nullable di DB)", () => {
    const base = { id: UUID_A, name: "Keripik", skuPrefix: "KRP" };
    expect(categorySchema.safeParse({ ...base, description: null }).success).toBe(true);
    expect(categorySchema.safeParse(base).success).toBe(true);
  });

  /**
   * `skuPrefix` WAJIB — kolomnya NOT NULL di DB dan ia yang menentukan kode SKU otomatis
   * (§4.4). Membuatnya opsional akan membuat form produk diam-diam kehilangan mode
   * otomatis untuk kategori yang responsnya kebetulan tidak lengkap.
   */
  it("category — skuPrefix wajib ada", () => {
    expect(categorySchema.safeParse({ id: UUID_A, name: "Keripik" }).success).toBe(false);
  });

  it("stockBalance — golden dari StockBalanceResponse", () => {
    const r = stockBalanceSchema.safeParse({
      productId: UUID_A,
      productName: "Karak Kaliang 200g",
      locationId: UUID_B,
      locationName: "Gudang Utama",
      locationType: "WAREHOUSE",
      condition: "GOOD",
      qty: 8,
      lastMovementAt: "2026-07-25T09:12:00",
    });
    expect(r.success).toBe(true);
  });

  /**
   * Saldo minus adalah hasil sah dari opname selisih kurang (§5.4) — dikunci di sini
   * karena `rupiahSchema`-style nonnegative() akan menolaknya dan membuat kartu stok
   * gagal muat persis pada produk yang paling perlu ditindak.
   */
  it("stockBalance — qty negatif DITERIMA", () => {
    const r = stockBalanceSchema.safeParse({
      productId: UUID_A,
      locationId: UUID_B,
      condition: "SPOILED",
      qty: -3,
    });
    expect(r.success).toBe(true);
  });

  it("stockBalance — kondisi di luar GOOD/OBBF/SPOILED ditolak", () => {
    const r = stockBalanceSchema.safeParse({
      productId: UUID_A,
      locationId: UUID_B,
      condition: "DAMAGED",
      qty: 1,
    });
    expect(r.success).toBe(false);
  });

  /**
   * Amplop `GET /stock/balances?locationId=` — bentuk yang dibaca layar "Muatan van" di
   * mobile (19 Agu 2026). Dikunci di sini karena mobile MEN-CACHE hasilnya ke SQLite:
   * respons yang bentuknya bergeser tidak akan sekadar menggagalkan satu layar, ia akan
   * membuat sales berdiri di depan outlet tanpa daftar isi vannya.
   *
   * Perhatikan `productName` yang OPSIONAL di `stockBalanceSchema`: layar wajib punya
   * cadangan, sebab baris tanpa nama produk lolos kontrak ini dengan sah.
   */
  it("stockBalance — amplop halaman /stock/balances diterima", () => {
    const r = pageResponseSchema(stockBalanceSchema).safeParse({
      content: [
        { productId: UUID_A, productName: "Karak Kaliang 200g", locationId: UUID_B, condition: "GOOD", qty: 4 },
        { productId: UUID_A, locationId: UUID_B, condition: "OBBF", qty: 2 },
      ],
      metadata: {
        page: 0,
        size: 200,
        totalElements: 2,
        totalPages: 1,
        first: true,
        last: true,
        empty: false,
      },
    });
    expect(r.success ? [] : r.error.issues).toEqual([]);
  });

  it("stockMovement — golden; lokasi asal null saat barang masuk produksi", () => {
    const r = stockMovementSchema.safeParse({
      id: UUID_A,
      productId: UUID_B,
      fromLocationId: null,
      toLocationId: UUID_A,
      qty: 300,
      condition: "GOOD",
      movementType: "IN",
      refType: "PRODUCTION",
      refId: UUID_B,
      notes: null,
      createdAt: "2026-07-18T08:00:00",
      createdTz: "Asia/Jakarta",
    });
    expect(r.success).toBe(true);
  });

  /**
   * `docNo` belum dikirim backend. Skema harus menerima payload TANPA field itu, kalau
   * tidak seluruh kartu pergerakan gagal validasi begitu env diarahkan ke Spring Boot.
   */
  it("stockMovement — payload tanpa docNo tetap valid", () => {
    const r = stockMovementSchema.safeParse({
      id: UUID_A,
      productId: UUID_B,
      qty: 24,
      condition: "GOOD",
      movementType: "OUT",
      refType: "QUOTATION",
      createdAt: "2026-07-25T02:10:00",
      createdTz: "Asia/Makassar",
    });
    expect(r.success).toBe(true);
    expect(r.success && r.data.docNo).toBeUndefined();
  });

  it("stockMovement — refType di luar katalog ditolak", () => {
    const r = stockMovementSchema.safeParse({
      id: UUID_A,
      productId: UUID_B,
      qty: 1,
      condition: "GOOD",
      movementType: "IN",
      refType: "PEMBELIAN",
      createdAt: "2026-07-18T08:00:00",
    });
    expect(r.success).toBe(false);
  });

  it("productionBatch — expiryDate boleh null (produk tanpa kedaluwarsa)", () => {
    const r = productionBatchSchema.safeParse({
      id: UUID_A,
      docNo: "PB-0726-000009",
      productId: UUID_B,
      qty: 300,
      batchCode: "B-0718",
      productionDate: "2026-07-18",
      expiryDate: null,
      createdAt: "2026-07-18T08:00:00",
      createdTz: "Asia/Jakarta",
    });
    expect(r.success).toBe(true);
  });

  it("productForecast — reorderSuggestion opsional, urgency terbatas tiga nilai", () => {
    const base = {
      productId: UUID_A,
      productName: "Karak Kaliang 200g",
      movingAverage30: 35,
      currentStock: 12,
      estimatedDaysCover: 0,
    };
    expect(productForecastSchema.safeParse({ ...base, reorderSuggestion: null }).success).toBe(true);
    expect(
      productForecastSchema.safeParse({ ...base, reorderSuggestion: { qty: 500, urgency: "HIGH" } })
        .success,
    ).toBe(true);
    expect(
      productForecastSchema.safeParse({ ...base, reorderSuggestion: { qty: 500, urgency: "URGENT" } })
        .success,
    ).toBe(false);
  });

  /**
   * Test ini DIBALIK 12 Agu 2026. Sebelumnya ia menuntut pecahan DITERIMA, dengan alasan
   * "keduanya rata-rata, bukan uang — memaksakan integer akan membulatkan 0,3 hari jadi
   * 0 hari". Alasan itu gugur begitu `ForecastServiceImpl` dibaca: backend sudah
   * membulatkan di sumbernya (`Math.ceil` untuk rata-rata, pembagian integer untuk
   * daysCover), jadi "0,3 hari" tidak pernah bisa dikirimnya — yang dikirim memang 0.
   *
   * Yang dilindungi kontrak longgar itu, akhirnya, bukan backend melainkan fixture mock
   * berdesimal: layar mode mock memajang "0,34 hari" yang mustahil muncul di mode
   * backend nyata, dan beda perilaku itu baru ketahuan saat env diisi.
   */
  it("productForecast — angka pecahan DITOLAK (BE sudah membulatkan di sumbernya)", () => {
    const base = {
      productId: UUID_A,
      productName: "X",
      movingAverage30: 35,
      currentStock: 12,
      estimatedDaysCover: 6,
    };
    expect(productForecastSchema.safeParse(base).success).toBe(true);
    expect(productForecastSchema.safeParse({ ...base, movingAverage30: 35.4 }).success).toBe(false);
    expect(productForecastSchema.safeParse({ ...base, estimatedDaysCover: 0.34 }).success).toBe(
      false,
    );
  });

  /**
   * Golden fixture keadaan BAKU instalasi baru — bukan kasus pinggiran.
   *
   * Tanpa satu pun penjualan tercatat, SELURUH produk membalas bentuk ini: rata-rata 0,
   * stok 0, dan `estimatedDaysCover` = `DAYS_COVER_CAP` (999). Angka 999 itu SENTINEL,
   * bukan "aman untuk 2,7 tahun" — dikunci di sini supaya layar yang memajangnya apa
   * adanya gagal di test, bukan di depan owner.
   */
  it("productForecast — sentinel instalasi baru (rata-rata 0, cover 999) sah", () => {
    const r = productForecastSchema.safeParse({
      productId: UUID_A,
      productName: "Keripik Sanjai Balado 100g",
      movingAverage30: 0,
      currentStock: 0,
      estimatedDaysCover: 999,
      reorderSuggestion: { qty: 50, urgency: "HIGH" },
    });
    expect(r.success).toBe(true);
    expect(r.success && r.data.estimatedDaysCover).toBe(999);
  });
});

/**
 * Golden fixture Price Code (§4.6). Bentuknya disalin apa adanya dari
 * `PriceCodeResponse`/`PriceCodeItemResponse`, sehingga penyimpangan kontrak gagal di
 * sini — bukan di halaman `/owner/pricing/{id}` yang menyunting harga puluhan produk
 * sekaligus dan baru menunjukkan gejalanya setelah Simpan.
 */
describe("kontrak Price Code (§4.6)", () => {
  const priceCode = {
    id: UUID_A,
    code: "A",
    name: "Harga Grosir",
    description: null,
    isActive: true,
    itemCount: 3,
    outletCount: 2,
    createdAt: "2026-03-01T08:00:00",
  };

  it("daftar — golden dari PriceCodeResponse tanpa items", () => {
    expect(priceCodeSchema.safeParse(priceCode).success).toBe(true);
  });

  /**
   * `items` hanya terisi pada GET /price-codes/{id}. Membuatnya WAJIB akan membuat
   * seluruh daftar gagal validasi, dan gejalanya adalah layar kosong — bukan pesan
   * yang menunjuk field mana pun.
   */
  it("items opsional — daftar sengaja tidak membawanya", () => {
    const withItems = priceCodeSchema.safeParse({
      ...priceCode,
      items: [
        {
          priceCodeId: UUID_A,
          priceCodeCode: "A",
          priceCodeName: "Harga Grosir",
          productId: UUID_B,
          productSku: "KKL-100G",
          productName: "Karak Kaliang 100g",
          price: 9000,
        },
      ],
    });
    expect(withItems.success).toBe(true);
  });

  /**
   * Agregat WAJIB ada dan integer: keduanya dihitung backend (conventions.md §1).
   * Membiarkannya opsional membuka pintu bagi layar untuk menghitung sendiri dari
   * `items.length`, yang hanya tahu isi satu halaman.
   */
  it("itemCount/outletCount wajib — bukan turunan yang boleh absen", () => {
    const { itemCount: _i, ...tanpaItemCount } = priceCode;
    expect(priceCodeSchema.safeParse(tanpaItemCount).success).toBe(false);

    const { outletCount: _o, ...tanpaOutletCount } = priceCode;
    expect(priceCodeSchema.safeParse(tanpaOutletCount).success).toBe(false);
  });

  const item = {
    priceCodeId: UUID_A,
    priceCodeCode: "A",
    priceCodeName: "Harga Grosir",
    productId: UUID_B,
    productSku: "KKL-100G",
    productName: "Karak Kaliang 100g",
    price: 9000,
  };

  it("item — golden dari PriceCodeItemResponse", () => {
    expect(priceCodeItemSchema.safeParse(item).success).toBe(true);
  });

  /** Harga NOL sah (barang promo); negatif tidak — CHECK (price >= 0) di V001. */
  it("item — harga 0 diterima, negatif ditolak", () => {
    expect(priceCodeItemSchema.safeParse({ ...item, price: 0 }).success).toBe(true);
    expect(priceCodeItemSchema.safeParse({ ...item, price: -1 }).success).toBe(false);
  });

  /** Uang = integer Rupiah. Desimal yang lolos di sini akan tersimpan ke DB apa adanya. */
  it("item — harga desimal ditolak", () => {
    expect(priceCodeItemSchema.safeParse({ ...item, price: 9000.5 }).success).toBe(false);
  });
});

describe("outletSchema — assignment price code (§4.6)", () => {
  const outlet = {
    id: UUID_A,
    name: "Toko Sumber Rejeki",
    address: "Jl. Cut Nyak Dien No. 12",
    city: "Banda Aceh",
    provinceId: UUID_B,
    provinceName: "Aceh",
    status: "ACTIVE" as const,
  };

  /**
   * Outlet TANPA price code adalah keadaan sah — seluruh produknya memakai harga dasar.
   * Kalau skema ini pernah menjadikannya wajib, outlet buatan sales (yang memang lahir
   * tanpa code) akan hilang dari daftar sebagai "respons melanggar kontrak".
   */
  it("priceCodeId boleh absen maupun null", () => {
    expect(outletSchema.safeParse(outlet).success).toBe(true);
    expect(
      outletSchema.safeParse({ ...outlet, priceCodeId: null, priceCodeName: null }).success,
    ).toBe(true);
  });

  it("priceCodeId terisi ikut membawa namanya", () => {
    const r = outletSchema.safeParse({
      ...outlet,
      priceCodeId: UUID_B,
      priceCodeName: "Harga Grosir",
    });
    expect(r.success && r.data.priceCodeName).toBe("Harga Grosir");
  });

  it("priceCodeId bukan UUID ditolak", () => {
    expect(outletSchema.safeParse({ ...outlet, priceCodeId: "A" }).success).toBe(false);
  });

  /**
   * `PENDING_APPROVAL` DICABUT 2 Sep 2026. Menerimanya berarti respons backend lama —
   * atau baris cache yang tertinggal di perangkat — lolos sebagai status yang tak satu pun
   * layar tahu cara menggambarnya.
   */
  it("status yang sudah dicabut tidak diterima", () => {
    expect(outletSchema.safeParse({ ...outlet, status: "PENDING_APPROVAL" }).success).toBe(
      false,
    );
  });
});

/**
 * Payload `POST /outlets` dari perangkat sales (UC-S-05, 2 Sep 2026).
 *
 * Skema TULIS, berbeda dari `outletSchema` yang membaca respons: yang ini memvalidasi
 * apa yang DIKIRIM perangkat, dan ia satu-satunya pagar yang berdiri sebelum entri masuk
 * outbox. Sesudah tersimpan, satu-satunya yang menemukan cacatnya adalah server — lima
 * percobaan kemudian, jauh dari layar yang bisa memperbaikinya.
 */
describe("createOutletPayloadSchema — pendaftaran outlet dari lapangan (UC-S-05)", () => {
  const payload = {
    id: UUID_A,
    name: "Kedai Buah Pak Umar",
    address: "Jl. Lintas Bireuen-Takengon KM 12",
    city: "Bireuen",
    provinceId: UUID_B,
  };

  it("bentuk minimal diterima — tanpa trip, tanpa golongan harga, tanpa koordinat", () => {
    expect(createOutletPayloadSchema.safeParse(payload).success).toBe(true);
  });

  /**
   * Id datang dari KLIEN (pola J8) dan karena itu WAJIB: tanpanya outlet yang baru
   * didaftarkan offline tak bisa ditunjuk dokumen kunjungan mana pun sampai entri
   * antreannya terkirim — padahal sales masih berdiri di depan tokonya.
   */
  it("id wajib dan harus UUID", () => {
    const { id: _abaikan, ...tanpaId } = payload;
    expect(createOutletPayloadSchema.safeParse(tanpaId).success).toBe(false);
    expect(createOutletPayloadSchema.safeParse({ ...payload, id: "outlet-1" }).success).toBe(
      false,
    );
  });

  /** Status tidak pernah dikirim klien — server yang menetapkan `ACTIVE`. */
  it("status ditolak bila ikut dikirim", () => {
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, status: "ACTIVE" }).success,
    ).toBe(false);
  });

  /** Isian yang kosong-berisi-spasi bukan isian yang terisi. */
  it("name/address/city/provinceId wajib dan tidak boleh kosong", () => {
    for (const field of ["name", "address", "city"] as const) {
      expect(createOutletPayloadSchema.safeParse({ ...payload, [field]: "" }).success).toBe(
        false,
      );
      expect(createOutletPayloadSchema.safeParse({ ...payload, [field]: "   " }).success).toBe(
        false,
      );
    }
    const { provinceId: _abaikan, ...tanpaProvinsi } = payload;
    expect(createOutletPayloadSchema.safeParse(tanpaProvinsi).success).toBe(false);
  });

  /**
   * GPS yang gagal mengunci adalah KEADAAN, bukan galat — form tetap boleh dikirim.
   * Sales berdiri di daerah tanpa sinyal; menolak pendaftaran karena tak ada titik
   * berarti tokonya tidak tercatat sama sekali.
   */
  it("koordinat boleh absen maupun null, tapi di luar rentang ditolak", () => {
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, latitude: null, longitude: null })
        .success,
    ).toBe(true);
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, latitude: 5.55, longitude: 96.55 })
        .success,
    ).toBe(true);
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, latitude: 91, longitude: 96.55 })
        .success,
    ).toBe(false);
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, latitude: 5.55, longitude: -181 })
        .success,
    ).toBe(false);
  });

  /** Batas panjangnya MENGIKUTI DDL — yang lolos di sini akan 500 di PostgreSQL. */
  it("batas panjang DDL ditegakkan", () => {
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, name: "X".repeat(201) }).success,
    ).toBe(false);
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, city: "X".repeat(101) }).success,
    ).toBe(false);
    expect(
      createOutletPayloadSchema.safeParse({ ...payload, contactPhone: "0".repeat(21) }).success,
    ).toBe(false);
  });

  /** `tripId` menempelkan outlet ke rute trip berjalan; absennya sah (daftar di luar trip). */
  it("tripId opsional tapi harus UUID bila diisi", () => {
    expect(createOutletPayloadSchema.safeParse({ ...payload, tripId: UUID_B }).success).toBe(
      true,
    );
    expect(createOutletPayloadSchema.safeParse({ ...payload, tripId: "trip" }).success).toBe(
      false,
    );
  });
});

/**
 * Golden fixture halaman detail outlet (§4.5, §7, §8, §13). Bentuknya disalin apa
 * adanya dari `InvoiceResponse`, `ActivityResponse`, `ReceivableResponse`,
 * `SalesSummaryResponse`, dan `RouteResponse`.
 *
 * Aturan yang paling mahal bila salah di sini: field yang backend kirim sebagai
 * `null` WAJIB `.nullish()`, bukan `.optional()`. Bug itu sudah pernah terjadi pada
 * `priceCodeSchema.items` — mode mock hijau, mode backend nyata menjatuhkan seluruh
 * halaman ke /login tanpa pesan yang menunjuk penyebabnya.
 */
describe("kontrak halaman detail outlet", () => {
  it("invoice — outlet & tempo boleh null (walk-in, tunai, outlet terhapus)", () => {
    const base = {
      id: UUID_A,
      docNo: "IN-000000-900004",
      tripId: UUID_B,
      totalAmount: 135000,
      paidAmount: 0,
      outstandingAmount: 135000,
      status: "UNPAID" as const,
      createdTz: "Asia/Makassar",
    };
    expect(invoiceSchema.safeParse({ ...base, outletId: UUID_B, outletName: "Toko" }).success).toBe(true);
    expect(
      invoiceSchema.safeParse({
        ...base,
        outletId: null,
        outletName: null,
        issuedAt: null,
        dueDate: null,
        items: null,
      }).success,
    ).toBe(true);
  });

  /**
   * `createdTz` WAJIB — berbeda dari `outletId`/`issuedAt` di atas yang boleh null.
   *
   * Kalau ia dibuat opsional, dokumen tanpa zona akan lolos lalu dirender dengan
   * `formatDate(iso, undefined)`, yang jatuh ke WIB TANPA gejala apa pun. Itu persis
   * cacat yang baru dilunasi, kembali lagi sebagai keheningan — jadi penolakannya
   * dikunci di sini, bukan dipercayakan pada backend yang selalu mengirim.
   */
  it("invoice — TANPA createdTz ditolak, bukan diam-diam jatuh ke WIB", () => {
    const base = {
      id: UUID_A,
      docNo: "IN-000000-900004",
      tripId: UUID_B,
      totalAmount: 135000,
      status: "UNPAID" as const,
    };
    expect(invoiceSchema.safeParse(base).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...base, createdTz: "" }).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...base, createdTz: "Asia/Jayapura" }).success).toBe(true);
  });

  /** Nama produk hilang saat produknya dihapus — barisnya TIDAK boleh ikut hilang. */
  it("invoice — item tanpa nama produk tetap sah", () => {
    const r = invoiceSchema.safeParse({
      id: UUID_A,
      docNo: "IN-000000-900004",
      tripId: UUID_B,
      totalAmount: 9000,
      status: "PAID" as const,
      createdTz: "Asia/Jakarta",
      items: [{ productId: UUID_B, productName: null, qty: 1, unitPrice: 9000, subtotal: 9000 }],
    });
    expect(r.success).toBe(true);
  });

  const activity = {
    id: UUID_A,
    tripId: UUID_B,
    kind: "OUTLET_VISIT" as const,
    serviceType: "NORMAL" as const,
    outletId: UUID_B,
    outletName: "Toko Sumber Rejeki",
    salesUserId: UUID_A,
    salesUserName: "Fajri Khairan Masti",
    status: "COMPLETED" as const,
    checkInAt: "2026-08-05T10:12:00",
    createdTz: "Asia/Makassar",
  };

  it("activity — golden dari ActivityResponse", () => {
    expect(activitySchema.safeParse(activity).success).toBe(true);
  });

  /**
   * GPS boleh gagal terkunci (R-06) dan nama sales boleh hilang. Menolak keduanya
   * berarti riwayat kunjungan gagal muat justru pada baris yang paling perlu ditinjau.
   */
  it("activity — koordinat & nama sales boleh null", () => {
    const r = activitySchema.safeParse({
      ...activity,
      checkInLat: null,
      checkInLng: null,
      salesUserName: null,
      photos: null,
    });
    expect(r.success).toBe(true);
  });

  it("activity — status di luar STARTED/COMPLETED/CANCELED ditolak", () => {
    expect(activitySchema.safeParse({ ...activity, status: "DONE" }).success).toBe(false);
  });

  it("activity — kunjungan batal membawa alasannya", () => {
    const r = activitySchema.safeParse({
      ...activity,
      status: "CANCELED" as const,
      canceledAt: "2026-08-05T10:17:00",
      cancelReason: "Salah pilih outlet",
    });
    expect(r.success && r.data.cancelReason).toBe("Salah pilih outlet");
  });

  /**
   * Outlet tutup BUKAN pembatalan: ia hasil kunjungan yang sah dan benar-benar terjadi,
   * jadi `serviceType: "CLOSED"` berpasangan dengan status COMPLETED — bukan CANCELED,
   * yang bermakna "catatan ini keliru, tiadakan". Golden ini menjaga pasangan itu.
   */
  it("activity — outlet tutup = CLOSED + COMPLETED, bukan CANCELED", () => {
    const r = activitySchema.safeParse({
      ...activity,
      serviceType: "CLOSED" as const,
      status: "COMPLETED" as const,
      completedAt: "2026-08-05T10:14:00",
    });
    expect(r.success && r.data.serviceType).toBe("CLOSED");
  });

  /** Walk-in adalah activity juga, dan satu-satunya yang ber-outletId null. */
  it("activity — walk-in tanpa outletId diterima", () => {
    const r = activitySchema.safeParse({
      ...activity,
      kind: "WALK_IN" as const,
      outletId: null,
      outletName: null,
    });
    expect(r.success && r.data.kind).toBe("WALK_IN");
  });

  it("activity — serviceType di luar NORMAL/CLOSED ditolak", () => {
    expect(activitySchema.safeParse({ ...activity, serviceType: "REST" }).success).toBe(false);
  });

  /**
   * `PAID` WAJIB diterima: outlet yang lunas — dan yang belum pernah bertransaksi —
   * memang membalas status itu. Tanpanya setiap outlet sehat gagal validasi.
   */
  it("receivable — status PAID diterima", () => {
    const r = receivableSchema.safeParse({
      outletId: UUID_A,
      outletName: "Kedai Uni Ros",
      outstandingInvoiceCount: 0,
      outstandingAmount: 0,
      oldestDueDate: null,
      status: "PAID",
    });
    expect(r.success).toBe(true);
  });

  it("salesSummary — periode wajib ikut, angka wajib integer", () => {
    expect(salesSummarySchema.safeParse({ totalAmount: 201000, invoiceCount: 2, days: 30 }).success).toBe(true);
    // Tanpa `days`, layar akan mengarang periodenya sendiri.
    expect(salesSummarySchema.safeParse({ totalAmount: 201000, invoiceCount: 2 }).success).toBe(false);
    expect(salesSummarySchema.safeParse({ totalAmount: 201000.5, invoiceCount: 2, days: 30 }).success).toBe(false);
  });

  it("route — susunan outlet berurutan, urutan mulai dari 1", () => {
    const r = routeSchema.safeParse({
      id: UUID_A,
      name: "Rute Aceh",
      description: null,
      outletCount: 1,
      tripCount: 0,
      outlets: [{ outletId: UUID_B, outletName: "Toko Sumber Rejeki", sequenceOrder: 3 }],
    });
    expect(r.success).toBe(true);
    expect(
      routeSchema.safeParse({
        id: UUID_A,
        name: "Rute Aceh",
        outletCount: 1,
        tripCount: 0,
        outlets: [{ outletId: UUID_B, sequenceOrder: 0 }],
      }).success,
    ).toBe(false);
  });
});

/**
 * Golden fixture umur piutang (FR-AR-04, UC-O-20). Bentuknya disalin apa adanya dari
 * `ReceivableAgingResponse` + `ReceivableAgingSummaryResponse`.
 *
 * Yang dijaga di sini bukan sekadar bentuk, melainkan PERBEDAANNYA dari `receivableSchema`
 * di atas: daftar ini daftar PEKERJAAN — outlet tanpa piutang tidak menjadi baris, jadi
 * `PAID` mustahil muncul, dan `outletId` tak pernah kosong. Keduanya mudah "diperbaiki"
 * belakangan oleh kontributor yang mengira kedua skema seharusnya seragam.
 */
describe("kontrak umur piutang (FR-AR-04)", () => {
  const aging = {
    outletId: UUID_A,
    outletName: "Toko Sumber Rejeki",
    outstandingInvoiceCount: 3,
    outstandingAmount: 4_750_000,
    oldestDueDate: "2026-06-02",
    daysOverdue: 73,
    status: "OVERDUE" as const,
    // Σ ember = outstandingAmount (invarian backend): 900k + 1.35jt + 2.5jt = 4.75jt.
    aging: { days0To30: 900_000, days31To60: 1_350_000, days61To90: 2_500_000, over90: 0 },
  };

  const metadataSatu = {
    page: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
    first: true,
    last: true,
    empty: false,
  };

  it("aging — golden dari ReceivableAgingResponse", () => {
    const r = receivableAgingSchema.safeParse(aging);
    expect(r.success && r.data.aging.days61To90).toBe(2_500_000);
  });

  /**
   * Tiga hal yang boleh hilang tanpa membuat barisnya hilang: nama outlet (outletnya sudah
   * dihapus, piutangnya tidak), tanggal tempo terlama, dan `daysOverdue` (belum ada yang
   * jatuh tempo). Menolak salah satunya berarti daftar tagihan gagal muat justru pada baris
   * yang paling perlu ditagih.
   */
  it("aging — outletName/oldestDueDate/daysOverdue boleh null", () => {
    const r = receivableAgingSchema.safeParse({
      ...aging,
      outletName: null,
      oldestDueDate: null,
      daysOverdue: null,
      status: "PENDING" as const,
    });
    expect(r.success).toBe(true);
  });

  /**
   * INTI perbedaan dari `receivableSchema`, dan satu-satunya penjaga bahwa daftar-pekerjaan
   * tak diam-diam berubah menjadi daftar-semua-outlet: outlet yang lunas TIDAK menjadi baris
   * di sini, jadi `PAID` mustahil terbit dari endpoint ini.
   */
  it("aging — status PAID DITOLAK, berbeda dari receivableSchema", () => {
    expect(receivableAgingSchema.safeParse({ ...aging, status: "PAID" }).success).toBe(false);
    // Pembanding: skema per-outlet §13.1 justru WAJIB menerimanya.
    expect(
      receivableSchema.safeParse({
        outletId: UUID_A,
        outstandingInvoiceCount: 0,
        outstandingAmount: 0,
        status: "PAID",
      }).success,
    ).toBe(true);
  });

  /**
   * `outletId` WAJIB — walk-in tak pernah berutang (quotation → invoice → receipt sekali
   * jalan), jadi baris tanpa outlet menandakan backend menggabungkan dua hal yang berbeda.
   */
  it("aging — baris tanpa outletId ditolak", () => {
    const { outletId: _dibuang, ...tanpaOutlet } = aging;
    expect(receivableAgingSchema.safeParse(tanpaOutlet).success).toBe(false);
    expect(receivableAgingSchema.safeParse({ ...aging, outletId: null }).success).toBe(false);
  });

  /**
   * `total_amount - paid_amount` pada invoice UNPAID/PARTIAL tak pernah negatif, jadi ember
   * bernilai minus berarti hitungan backend rusak — dan itu harus gagal validasi alih-alih
   * tampil sebagai "piutang negatif" yang mustahil ditindaklanjuti siapa pun.
   */
  it("aging — nilai ember negatif ditolak", () => {
    expect(
      receivableAgingSchema.safeParse({ ...aging, aging: { ...aging.aging, over90: -1 } }).success,
    ).toBe(false);
    expect(receivableAgingSchema.safeParse({ ...aging, outstandingAmount: -1 }).success).toBe(false);
  });

  /**
   * Amplopnya BUKAN `PageResponse` polos: rekapnya dihitung atas SELURUH hasil filter, dan
   * mengambilnya lewat permintaan terpisah membuat layar bisa memajang halaman dan total
   * dari dua keadaan yang berbeda.
   */
  it("agingPage — content & summary berdampingan dalam satu amplop", () => {
    const parsed = receivableAgingPageSchema.parse({
      content: { content: [aging], metadata: metadataSatu },
      summary: {
        outletCount: 1,
        totalOutstanding: 4_750_000,
        days0To30: 900_000,
        days31To60: 1_350_000,
        days61To90: 2_500_000,
        over90: 0,
      },
    });
    expect(parsed.summary.totalOutstanding).toBe(4_750_000);
    expect(parsed.content.content).toHaveLength(1);
  });
});

/**
 * Golden fixture performance per sales (UC-O-23, §2.1–2.2). Bentuknya disalin apa adanya
 * dari `SalesPerformanceResponse` / `SalesPerformanceSummaryResponse` /
 * `SalesPerformanceDetailResponse`.
 *
 * Tiga hal yang dijaga di sini justru karena masing-masing terlihat seperti kelalaian
 * yang pantas "dirapikan" oleh kontributor berikutnya:
 *
 * 1. `marginTrip` BOLEH negatif — ia `totalSales − expenseTotal`, dan selama pencatatan
 *    penjualan belum ada (T-2) hampir setiap barisnya minus. Menyeragamkannya ke
 *    `rupiahSchema` membuat layar gagal muat persis pada data yang ada sekarang.
 * 2. `avgActivityDurationMinutes` null ≠ 0, dan ia ADA di baris tapi TIDAK di rekap.
 * 3. Amplopnya `{content, summary}` tanpa `metadata` — ini peringkat, bukan halaman.
 */
describe("kontrak performance per sales (UC-O-23)", () => {
  const performa = {
    salesUserId: UUID_A,
    salesName: "Fajri Khairan Masti",
    tripCount: 1,
    totalSales: 863_500,
    invoiceCount: 6,
    outletVisited: 4,
    focValue: 85_000,
    expenseTotal: 0,
    marginTrip: 863_500,
    avgActivityDurationMinutes: 40,
    outstandingReceivable: 285_000,
  };

  const rekap = {
    salesCount: 2,
    periodFrom: "2026-08-01",
    periodTo: "2026-08-15",
    totalSales: 863_500,
    invoiceCount: 6,
    outletVisited: 4,
    focValue: 85_000,
    expenseTotal: 0,
    marginTrip: 863_500,
    outstandingReceivable: 285_000,
  };

  it("baris — golden dari SalesPerformanceResponse", () => {
    const r = salesPerformanceSchema.safeParse(performa);
    expect(r.success && r.data.outstandingReceivable).toBe(285_000);
  });

  /**
   * INTI skema ini, dan jebakan yang sama persis dengan `salesComparisonSchema.deltaAmount`:
   * sales yang mengeluarkan biaya tanpa (atau sebelum) menjual menghasilkan margin NEGATIF,
   * dan itu keadaan normal — bukan hitungan backend yang rusak. `rupiahSchema` di sini akan
   * menolak baris yang paling perlu dilihat owner.
   */
  it("marginTrip NEGATIF diterima — biaya tanpa penjualan adalah keadaan normal (T-2)", () => {
    const r = salesPerformanceSchema.safeParse({
      ...performa,
      totalSales: 0,
      invoiceCount: 0,
      expenseTotal: 150_000,
      marginTrip: -150_000,
    });
    expect(r.success).toBe(true);
    // Pembanding: uang yang TIDAK boleh negatif tetap ditolak di baris yang sama.
    expect(salesPerformanceSchema.safeParse({ ...performa, expenseTotal: -1 }).success).toBe(false);
    expect(salesPerformanceSchema.safeParse({ ...performa, totalSales: -1 }).success).toBe(false);
    expect(salesPerformanceSchema.safeParse({ ...performa, outstandingReceivable: -1 }).success).toBe(false);
  });

  /**
   * `null` = TIDAK ADA satu pun kunjungan yang selesai; `0` = kunjungan yang selesai
   * seketika. Dua keadaan berbeda, dan menyamakannya membuat sales yang tak pernah
   * check-in terbaca seolah bekerja secepat kilat.
   */
  it("avgActivityDurationMinutes null diterima, dan null ≠ 0", () => {
    expect(salesPerformanceSchema.safeParse({ ...performa, avgActivityDurationMinutes: null }).success).toBe(true);
    const nol = salesPerformanceSchema.safeParse({ ...performa, avgActivityDurationMinutes: 0 });
    expect(nol.success && nol.data.avgActivityDurationMinutes).toBe(0);
  });

  /**
   * `.nullable()` dan BUKAN `.nullish()`: record Java-nya tanpa `@JsonInclude(NON_NULL)`,
   * jadi kuncinya selalu terkirim. Payload yang tak membawanya berasal dari DTO lain —
   * keadaan yang harus terlihat di boundary, bukan diam-diam diterima sebagai "tak ada
   * kunjungan".
   */
  it("avgActivityDurationMinutes yang HILANG ditolak — kuncinya selalu dikirim backend", () => {
    const { avgActivityDurationMinutes: _dibuang, ...tanpaDurasi } = performa;
    expect(salesPerformanceSchema.safeParse(tanpaDurasi).success).toBe(false);
  });

  /**
   * Baris ini adalah SATU orang: tanpa `salesUserId` ia tak bisa ditautkan ke drill-down
   * mana pun, dan tabel peringkat berubah menjadi daftar angka tanpa pemilik.
   */
  it("baris tanpa salesUserId ditolak", () => {
    const { salesUserId: _dibuang, ...tanpaId } = performa;
    expect(salesPerformanceSchema.safeParse(tanpaId).success).toBe(false);
    expect(salesPerformanceSchema.safeParse({ ...performa, salesUserId: null }).success).toBe(false);
  });

  /**
   * Rekap sengaja TIDAK memuat `avgActivityDurationMinutes` — rata-rata dari rata-rata
   * bukan rata-rata. Yang dijaga di sini adalah SISANYA tetap lengkap: `salesCount`,
   * rentang tanggal, dan keenam agregatnya.
   */
  it("rekap — golden, dan periodFrom/periodTo adalah tanggal WIB yang benar-benar dipakai", () => {
    const r = salesPerformanceSummarySchema.safeParse(rekap);
    expect(r.success && r.data.periodTo).toBe("2026-08-15");
    expect(salesPerformanceSummarySchema.safeParse({ ...rekap, marginTrip: -150_000 }).success).toBe(true);
    const { salesCount: _dibuang, ...tanpaCacah } = rekap;
    expect(salesPerformanceSummarySchema.safeParse(tanpaCacah).success).toBe(false);
  });

  /**
   * Amplopnya `{ content, summary }` **tanpa `metadata`** — beda dari
   * `receivableAgingPageSchema` yang membungkus `PageResponse`. Daftar ini peringkat atas
   * seluruh sales aktif; peringkat yang terpotong halaman bukan peringkat. Membungkusnya
   * dengan `pageResponseSchema` "biar seragam" akan menolak setiap respons backend.
   */
  it("daftar — content & summary berdampingan, TANPA metadata paginasi", () => {
    const parsed = salesPerformanceListSchema.parse({ content: [performa], summary: rekap });
    expect(parsed.content).toHaveLength(1);
    expect(parsed.summary.salesCount).toBe(2);
    // Bentuk ber-`PageResponse` justru yang salah di sini.
    expect(
      salesPerformanceListSchema.safeParse({
        content: { content: [performa], metadata: { page: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true, empty: false } },
        summary: rekap,
      }).success,
    ).toBe(false);
  });

  /** Sales yang seluruh angkanya nol TETAP menjadi baris (K7) — itu justru temuan yang dicari. */
  it("sales tanpa aktivitas tetap baris yang sah", () => {
    const r = salesPerformanceListSchema.safeParse({
      content: [
        {
          salesUserId: UUID_B,
          salesName: "Sales Baru",
          tripCount: 0,
          totalSales: 0,
          invoiceCount: 0,
          outletVisited: 0,
          focValue: 0,
          expenseTotal: 0,
          marginTrip: 0,
          avgActivityDurationMinutes: null,
          outstandingReceivable: 0,
        },
      ],
      summary: { ...rekap, salesCount: 1 },
    });
    expect(r.success).toBe(true);
  });
});

/**
 * Golden fixture drill-down performance (UC-O-23 §2.2). Empat daftar dengan aturan yang
 * berbeda-beda, dan yang paling mahal bila salah: `outletName` di sini STRING BIASA —
 * server sudah memutuskan `"Walk-in"` (invoice tanpa outlet) atau `"—"` (outlet dihapus).
 * Membuatnya nullable "biar seragam dengan `invoiceSchema`" memindahkan keputusan label
 * itu ke layar, dan dua layar akan memutuskannya berbeda.
 */
describe("kontrak drill-down performance (UC-O-23 §2.2)", () => {
  const trip = {
    tripId: UUID_A,
    routeId: UUID_B,
    routeName: "Rute Aceh",
    status: "IN_PROGRESS" as const,
    plannedStartDate: "2026-07-26",
    actualStartAt: "2026-07-26T01:00:00Z",
    actualEndAt: null,
    createdTz: "Asia/Jakarta",
    totalSales: 863_500,
    invoiceCount: 6,
    expenseTotal: 0,
    marginTrip: 863_500,
  };

  const detail = {
    salesUserId: UUID_A,
    salesName: "Fajri Khairan Masti",
    periodFrom: "2026-08-01",
    periodTo: "2026-08-15",
    kpi: {
      tripCount: 1,
      totalSales: 863_500,
      invoiceCount: 6,
      outletVisited: 4,
      focValue: 85_000,
      expenseTotal: 0,
      marginTrip: 863_500,
      avgActivityDurationMinutes: 40,
      outstandingReceivable: 285_000,
    },
    trips: [trip],
    invoices: [
      {
        id: "550e8400-e29b-41d4-a716-446655440020",
        docNo: "IN-0826-900004",
        outletName: "Toko Sumber Rejeki",
        totalAmount: 135_000,
        paidAmount: 0,
        status: "UNPAID" as const,
        issuedAt: "2026-08-07T02:10:00Z",
        createdTz: "Asia/Jakarta",
      },
    ],
    focTransactions: [
      {
        id: "550e8400-e29b-41d4-a716-446655440021",
        docNo: "FC-0826-900001",
        outletName: "Toko Sumber Rejeki",
        reason: "SAMPLE" as const,
        totalValue: 45_000,
        givenAt: "2026-08-07T02:30:00Z",
        createdTz: "Asia/Jakarta",
      },
    ],
    expenses: [
      {
        id: "550e8400-e29b-41d4-a716-446655440022",
        docNo: "EX-0826-900001",
        category: "FUEL" as const,
        amount: 150_000,
        spentAt: "2026-08-07T01:00:00Z",
        createdTz: "Asia/Jakarta",
      },
    ],
  };

  it("detail — golden dari SalesPerformanceDetailResponse", () => {
    const r = salesPerformanceDetailSchema.safeParse(detail);
    expect(r.success && r.data.kpi.marginTrip).toBe(863_500);
  });

  /** Trip yang belum ditutup (dan yang belum berangkat) tetap masuk daftar. */
  it("trip — actualStartAt/actualEndAt boleh null", () => {
    expect(
      performanceTripSchema.safeParse({ ...trip, status: "PLANNED", actualStartAt: null, actualEndAt: null }).success,
    ).toBe(true);
  });

  /**
   * `marginTrip` per trip mengikuti aturan yang sama dengan baris daftar: BOLEH negatif.
   * Trip yang biayanya sudah keluar sebelum invoice pertama terbit adalah keadaan normal.
   */
  it("trip — marginTrip negatif diterima, expenseTotal negatif tidak", () => {
    expect(performanceTripSchema.safeParse({ ...trip, totalSales: 0, invoiceCount: 0, expenseTotal: 150_000, marginTrip: -150_000 }).success).toBe(true);
    expect(performanceTripSchema.safeParse({ ...trip, expenseTotal: -1 }).success).toBe(false);
  });

  /**
   * `routeName` WAJIB — berbeda dari `tripSchema.routeName` yang `.nullish()`. Server
   * mengirim `"—"` saat rutenya hilang, jadi null di sini menandakan pelabelan yang
   * terlewat, bukan rute yang hilang.
   */
  it("trip — routeName wajib (server sudah melabelinya \"—\")", () => {
    expect(performanceTripSchema.safeParse({ ...trip, routeName: "—" }).success).toBe(true);
    expect(performanceTripSchema.safeParse({ ...trip, routeName: null }).success).toBe(false);
    const { routeName: _dibuang, ...tanpaNama } = trip;
    expect(performanceTripSchema.safeParse(tanpaNama).success).toBe(false);
  });

  /** Status trip di luar enum ditolak — sumbernya `TRIP_STATUSES`, bukan string bebas. */
  it("trip — status di luar enum ditolak", () => {
    expect(performanceTripSchema.safeParse({ ...trip, status: "SELESAI" }).success).toBe(false);
  });

  /** Invoice walk-in tetap satu baris utuh; labelnya datang dari server, bukan dari null. */
  it("invoice — outletName \"Walk-in\" adalah string biasa, null ditolak", () => {
    const walkIn = { ...detail.invoices[0], outletName: "Walk-in" };
    expect(performanceInvoiceSchema.safeParse(walkIn).success).toBe(true);
    expect(performanceInvoiceSchema.safeParse({ ...detail.invoices[0], outletName: null }).success).toBe(false);
  });

  /** Status invoice di luar enum ditolak; `paidAmount` negatif mustahil dan harus gagal. */
  it("invoice — status di luar enum & paidAmount negatif ditolak", () => {
    expect(performanceInvoiceSchema.safeParse({ ...detail.invoices[0], status: "BELUM_BAYAR" }).success).toBe(false);
    expect(performanceInvoiceSchema.safeParse({ ...detail.invoices[0], paidAmount: -1 }).success).toBe(false);
  });

  /** Alasan FOC & kategori biaya keduanya katalog tertutup — nilai karangan harus gagal. */
  it("foc & expense — enum karangan ditolak", () => {
    expect(performanceFocSchema.safeParse({ ...detail.focTransactions[0], reason: "GRATISAN" }).success).toBe(false);
    expect(performanceExpenseSchema.safeParse({ ...detail.expenses[0], category: "BENSIN" }).success).toBe(false);
  });

  /** Biaya bernilai nol bukan pengeluaran — backend menolaknya (`@Positive`), begitu pula di sini. */
  it("expense — amount nol/negatif ditolak", () => {
    expect(performanceExpenseSchema.safeParse({ ...detail.expenses[0], amount: 0 }).success).toBe(false);
    expect(performanceExpenseSchema.safeParse({ ...detail.expenses[0], amount: -1 }).success).toBe(false);
  });

  /**
   * Sales tanpa aktivitas pada periode itu TETAP punya halaman: keempat daftarnya kosong,
   * bukan absen. Array yang hilang berarti backend memotong respons, dan itu harus
   * terlihat di boundary alih-alih dirender sebagai halaman yang sepi.
   */
  it("detail — keempat daftar boleh kosong tapi tidak boleh hilang", () => {
    expect(
      salesPerformanceDetailSchema.safeParse({ ...detail, trips: [], invoices: [], focTransactions: [], expenses: [] })
        .success,
    ).toBe(true);
    const { invoices: _dibuang, ...tanpaInvoices } = detail;
    expect(salesPerformanceDetailSchema.safeParse(tanpaInvoices).success).toBe(false);
  });

  /**
   * KPI drill-down harus setuju dengan baris daftar: `avgActivityDurationMinutes` nullable,
   * `marginTrip` boleh negatif. Dua tempat yang wajib sama adalah dua tempat yang bisa
   * berbeda, jadi keduanya diuji.
   */
  it("kpi — nullable & margin negatif mengikuti aturan baris daftar", () => {
    expect(salesPerformanceKpiSchema.safeParse({ ...detail.kpi, avgActivityDurationMinutes: null }).success).toBe(true);
    expect(salesPerformanceKpiSchema.safeParse({ ...detail.kpi, marginTrip: -150_000 }).success).toBe(true);
    expect(salesPerformanceKpiSchema.safeParse({ ...detail.kpi, focValue: -1 }).success).toBe(false);
  });
});

/**
 * Golden fixture layar Rute (§4.7). Bentuknya disalin apa adanya dari `RouteResponse`
 * setelah ia bertambah `outletCount`/`tripCount`.
 *
 * Yang paling mahal bila salah di sini: kedua agregat itu WAJIB. Membuatnya opsional
 * membuka pintu bagi layar untuk diam-diam jatuh ke `outlets.length` — angka yang hanya
 * tahu isi satu halaman, dan yang untuk trip bahkan tidak ada di payload sama sekali.
 */
describe("kontrak layar Rute (§4.7)", () => {
  const route = {
    id: UUID_A,
    name: "Rute Aceh",
    description: "Sumbar - Sumut - Aceh, ~14 hari",
    outletCount: 2,
    tripCount: 1,
    outlets: [
      { outletId: UUID_B, outletName: "Toko Sumber Rejeki", sequenceOrder: 1 },
      { outletId: UUID_A, outletName: "Kedai Uni Ros", sequenceOrder: 2 },
    ],
  };

  it("route — golden dari RouteResponse", () => {
    expect(routeSchema.safeParse(route).success).toBe(true);
  });

  /**
   * Rute KOSONG sah sejak `@NotEmpty` dibuang dari `AssignRouteOutletsRequest`:
   * mengeluarkan seluruh outlet adalah perintah yang sah, dan hasilnya harus bisa
   * dibaca layar — bukan gagal validasi tepat setelah pengguna menyimpannya.
   */
  it("route — rute tanpa outlet sama sekali tetap sah", () => {
    const r = routeSchema.safeParse({
      ...route,
      description: null,
      outletCount: 0,
      tripCount: 0,
      outlets: [],
    });
    expect(r.success).toBe(true);
  });

  /** Outlet terhapus: yang hilang hanya NAMANYA — urutannya tetap ada. */
  it("route — outletName null tidak menjatuhkan barisnya", () => {
    const r = routeSchema.safeParse({
      ...route,
      outlets: [{ outletId: UUID_B, outletName: null, sequenceOrder: 1 }],
    });
    expect(r.success).toBe(true);
  });

  it("route — agregat WAJIB ada, dan tak boleh pecahan atau negatif", () => {
    const { outletCount: _oc, ...tanpaOutletCount } = route;
    expect(routeSchema.safeParse(tanpaOutletCount).success).toBe(false);

    const { tripCount: _tc, ...tanpaTripCount } = route;
    expect(routeSchema.safeParse(tanpaTripCount).success).toBe(false);

    expect(routeSchema.safeParse({ ...route, tripCount: 1.5 }).success).toBe(false);
    expect(routeSchema.safeParse({ ...route, outletCount: -1 }).success).toBe(false);
  });
});

/**
 * Golden fixture modul TRIP (§6, §12) — DISALIN dari record response backend, bukan
 * ditulis dari ingatan. Setiap kasus mewakili keadaan yang benar-benar bisa keluar dari
 * `snack-trip`, termasuk yang paling mudah dikira rusak: ringkasan bernilai nol, titip
 * yang bertahan melewati penutupan trip, dan packing list yang memuat produk sama dua kali.
 */
describe("kontrak modul Trip (§6.1)", () => {
  const trip = {
    id: "70000000-0000-4000-8000-000000000001",
    routeId: "50000000-0000-4000-8000-000000000001",
    routeName: "Rute Aceh",
    salesUserId: "10000000-0000-4000-8000-000000000003",
    salesUserName: "Fajri Khairan Masti",
    vanLocationId: "60000000-0000-4000-8000-000000000002",
    status: "IN_PROGRESS",
    plannedStartDate: "2026-08-10",
    plannedEndDate: "2026-08-16",
    actualStartAt: "2026-08-10T01:20:00",
    actualEndAt: null,
    notes: null,
    createdTz: "Asia/Jakarta",
  };

  it("trip — golden dari TripResponse", () => {
    expect(tripSchema.parse(trip).status).toBe("IN_PROGRESS");
  });

  /**
   * Keduanya dilengkapi backend lewat `RouteClient`/`UserClient` secara batch, dan
   * backend sendiri menulis "boleh null bila rujukannya sudah tidak ada". Layar
   * menampilkan id-nya sebagai cadangan — barisnya tetap muncul, tidak hilang.
   */
  it("trip — routeName & salesUserName boleh null tanpa menjatuhkan barisnya", () => {
    expect(tripSchema.safeParse({ ...trip, routeName: null, salesUserName: null }).success).toBe(true);
  });

  /**
   * `PLANNED` berarti van belum dimuat, dan status itulah yang membuat `actualStartAt`
   * null — bukan data yang hilang. Trip berpindah ke IN_PROGRESS sebagai AKIBAT muat van
   * (UC-O-16 Alt-A), jadi keadaan ini baku, bukan pinggiran.
   */
  it("trip — PLANNED tanpa waktu aktual sama sekali tetap sah", () => {
    const r = tripSchema.safeParse({
      ...trip,
      status: "PLANNED",
      actualStartAt: null,
      plannedEndDate: undefined,
    });
    expect(r.success).toBe(true);
  });

  it("trip — status di luar PLANNED/IN_PROGRESS/CLOSED ditolak", () => {
    expect(tripSchema.safeParse({ ...trip, status: "BERJALAN" }).success).toBe(false);
  });

  it("trip — TANPA createdTz ditolak, bukan diam-diam jatuh ke WIB", () => {
    const { createdTz: _tz, ...tanpaTz } = trip;
    expect(tripSchema.safeParse(tanpaTz).success).toBe(false);
  });

  const summary = {
    totalSales: 0,
    totalCashCollected: 0,
    totalTransferCollected: 0,
    totalOutstandingReceivable: 0,
    totalExpense: 250_000,
    expectedDeposit: -250_000,
  };

  it("tripDetail — golden dari TripDetailResponse", () => {
    expect(tripDetailSchema.parse({ ...trip, summary }).summary.totalExpense).toBe(250_000);
  });

  /**
   * Keadaan BAKU hari ini, bukan pinggiran: sisi tulis modul penjualan belum ada
   * (TECH_DEBT T-2), jadi empat angka pertama SELALU 0 sementara `totalExpense` sudah
   * hidup. Kontrak yang menolaknya membuat seluruh layar detail trip gagal muat.
   */
  it("tripDetail — ringkasan penjualan nol diterima apa adanya", () => {
    const r = tripDetailSchema.safeParse({
      ...trip,
      summary: { ...summary, totalExpense: 0, expectedDeposit: 0 },
    });
    expect(r.success).toBe(true);
  });

  /**
   * `expectedDeposit = totalCashCollected − totalExpense`, dan selama penjualan belum
   * tercatat hasilnya NEGATIF: sales sudah mengeluarkan uang, belum menyetor apa pun.
   * Karena itu ia tidak boleh memakai `rupiahSchema` yang nonnegative.
   */
  it("tripDetail — expectedDeposit boleh negatif", () => {
    const r = tripDetailSchema.safeParse({
      ...trip,
      summary: { ...summary, totalCashCollected: 100_000, expectedDeposit: -150_000 },
    });
    expect(r.success).toBe(true);
  });

  it("tripDetail — uang pecahan ditolak (integer Rupiah)", () => {
    const r = tripDetailSchema.safeParse({ ...trip, summary: { ...summary, totalExpense: 250_000.5 } });
    expect(r.success).toBe(false);
  });

  it("tripDetail — summary WAJIB ada, bukan turunan yang boleh absen", () => {
    expect(tripDetailSchema.safeParse(trip).success).toBe(false);
  });

  const kardus = {
    id: "72000000-0000-4000-8000-000000000001",
    packageLabel: "K-01",
    packageType: "KARDUS",
    productId: "30000000-0000-4000-8000-000000000001",
    qty: 100,
    condition: "GOOD",
    weightKg: 12.5,
  };

  const vanLoading = {
    id: "71000000-0000-4000-8000-000000000001",
    tripId: trip.id,
    tripStatus: "IN_PROGRESS",
    sourceLocationId: "60000000-0000-4000-8000-000000000001",
    vanLocationId: trip.vanLocationId,
    loadedAt: "2026-08-10T01:20:00",
    notes: null,
    items: [kardus, { ...kardus, id: "72000000-0000-4000-8000-000000000002", packageLabel: "K-02", qty: 78, weightKg: 9.75 }],
    createdTz: "Asia/Jakarta",
  };

  /**
   * DUA baris untuk produk yang SAMA — dan itu sah. Packing list adalah daftar kemasan,
   * bukan ledger stok; stok menerima SATU movement agregat 178 pcs. Kontrak yang memaksa
   * produk unik akan menolak dokumen yang paling lazim di gudang.
   */
  it("vanLoading — dua kardus produk sama diterima sebagai dua baris", () => {
    const parsed = vanLoadingSchema.parse(vanLoading);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0]!.productId).toBe(parsed.items[1]!.productId);
  });

  it("vanLoading — label & berat opsional (keduanya catatan logistik)", () => {
    const r = vanLoadingSchema.safeParse({
      ...vanLoading,
      items: [{ packageType: "LOOSE", productId: kardus.productId, qty: 5, condition: "GOOD" }],
    });
    expect(r.success).toBe(true);
  });

  it("vanLoading — qty nol ditolak: kemasan kosong bukan baris packing list", () => {
    expect(vanLoadingSchema.safeParse({ ...vanLoading, items: [{ ...kardus, qty: 0 }] }).success).toBe(false);
  });

  it("vanLoading — packageType di luar KARDUS/PLASTIK/LOOSE ditolak", () => {
    expect(vanLoadingSchema.safeParse({ ...vanLoading, items: [{ ...kardus, packageType: "DUS" }] }).success).toBe(false);
  });

  it("tripClosure — golden dari TripClosureResponse; cashDeposited boleh nol", () => {
    const parsed = tripClosureSchema.parse({
      id: "73000000-0000-4000-8000-000000000001",
      docNo: "TR-0826-000001",
      tripId: trip.id,
      totalSales: 0,
      totalCashCollected: 0,
      totalTransferCollected: 0,
      totalOutstandingReceivable: 0,
      totalExpense: 250_000,
      cashDeposited: 0,
      closedAt: "2026-08-16T09:00:00",
      createdTz: "Asia/Jakarta",
    });
    expect(parsed.docNo).toBe("TR-0826-000001");
  });
});

describe("kontrak Cargo & Top-up (§6.2–§6.3)", () => {
  const shipment = {
    id: "74000000-0000-4000-8000-000000000001",
    docNo: "CG-0826-000001",
    tripId: "70000000-0000-4000-8000-000000000001",
    topupRequestId: null,
    expedition: "Sentral Cargo",
    trackingNo: "SC-99812",
    destinationCity: "Banda Aceh",
    destinationLoket: "Loket Simpang Lima",
    shippedAt: "2026-08-12T02:00:00",
    estimatedArrivalAt: "2026-08-14T02:00:00",
    totalWeightKg: 42.5,
    status: "IN_TRANSIT",
    notes: null,
    items: [
      {
        id: "75000000-0000-4000-8000-000000000001",
        packageLabel: "C-01",
        packageType: "KARDUS",
        productId: "30000000-0000-4000-8000-000000000002",
        qty: 60,
        condition: "GOOD",
        weightKg: 21.25,
      },
    ],
    createdTz: "Asia/Jakarta",
  };

  it("cargo — golden dari CargoShipmentResponse", () => {
    expect(cargoShipmentSchema.parse(shipment).status).toBe("IN_TRANSIT");
  });

  /**
   * Status `ARRIVED` dibuang 19 Jul 2026: gudang tak punya cara mengetahui kapan barang
   * tiba di loket, sehingga status itu akan selalu diisi tebakan. Kontrak ikut menolaknya
   * supaya ia tidak diam-diam kembali lewat fixture mock.
   */
  it("cargo — status ARRIVED DITOLAK, hanya IN_TRANSIT/PICKED_UP/CANCELED", () => {
    expect(cargoShipmentSchema.safeParse({ ...shipment, status: "ARRIVED" }).success).toBe(false);
    expect(cargoShipmentSchema.safeParse({ ...shipment, status: "PICKED_UP" }).success).toBe(true);
  });

  it("cargo — berat pecahan DITERIMA (kilogram, bukan rupiah)", () => {
    expect(cargoShipmentSchema.safeParse({ ...shipment, totalWeightKg: 0.75 }).success).toBe(true);
  });

  it("cargo — kiriman tanpa resi & tanpa top-up tetap sah", () => {
    const r = cargoShipmentSchema.safeParse({
      ...shipment,
      trackingNo: undefined,
      topupRequestId: null,
      estimatedArrivalAt: null,
    });
    expect(r.success).toBe(true);
  });

  /**
   * Kiriman yang masih di jalan tidak membawa satu pun jejak pengambilan. Ketiganya
   * absen, bukan nol atau array kosong: `receivedItems: []` akan terbaca "sudah diambil,
   * tidak menerima apa pun" — kebalikan dari maksudnya.
   */
  it("cargo — kiriman BELUM diambil: pickedAt/pickupNotes/receivedItems absen", () => {
    const parsed = cargoShipmentSchema.parse(shipment);
    expect(parsed.pickedAt).toBeUndefined();
    expect(parsed.pickupNotes).toBeUndefined();
    expect(parsed.receivedItems).toBeUndefined();
  });

  /**
   * Kiriman yang diambil SEBELUM jumlah terima mulai disimpan: pengambilannya tercatat,
   * tapi angkanya memang tak pernah ada. Null harus lolos supaya kartu bisa mengaku
   * tidak tahu alih-alih memajang isi surat jalan sebagai jumlah terima.
   */
  it("cargo — sudah diambil tanpa rincian terima (data lama) tetap sah", () => {
    const r = cargoShipmentSchema.safeParse({
      ...shipment,
      status: "PICKED_UP",
      pickedAt: "2026-08-14T04:30:00",
      pickupNotes: null,
      receivedItems: null,
    });
    expect(r.success).toBe(true);
  });

  const terima = (qty: number, shippedQty: number) => ({
    productId: "30000000-0000-4000-8000-000000000002",
    condition: "GOOD",
    qty,
    shippedQty,
    variance: qty - shippedQty,
  });

  it("cargo — diambil dengan selisih KURANG (variance negatif)", () => {
    const parsed = cargoShipmentSchema.parse({
      ...shipment,
      status: "PICKED_UP",
      pickedAt: "2026-08-14T04:30:00",
      pickupNotes: "Satu kardus basah, isinya kurang",
      receivedItems: [terima(50, 60)],
    });
    expect(parsed.receivedItems?.[0]?.variance).toBe(-10);
  });

  /**
   * Lebih-terima diizinkan (sumbernya human error gudang, dan sales tidak boleh
   * terhalang mencatat apa yang benar-benar diterimanya), jadi `variance` positif harus
   * lolos — `rupiahSchema`/`positiveIntSchema` yang menolak negatif tak boleh dipakai
   * di sini.
   */
  it("cargo — diambil dengan selisih LEBIH (variance positif)", () => {
    const parsed = cargoShipmentSchema.parse({
      ...shipment,
      status: "PICKED_UP",
      pickedAt: "2026-08-14T04:30:00",
      pickupNotes: null,
      receivedItems: [terima(65, 60)],
    });
    expect(parsed.receivedItems?.[0]?.variance).toBe(5);
  });

  /**
   * `qty: 0` adalah bentuk yang SAH — dikirim, tidak diterima sama sekali. Menolaknya
   * membuang justru selisih terbesar: "50 dari 60" lolos sementara "0 dari 60" hilang,
   * dan tak ada yang terlihat salah.
   */
  it("cargo — baris qty 0 (dikirim, tidak diterima) LOLOS", () => {
    const parsed = cargoShipmentSchema.parse({
      ...shipment,
      status: "PICKED_UP",
      pickedAt: "2026-08-14T04:30:00",
      pickupNotes: null,
      receivedItems: [terima(0, 60)],
    });
    expect(parsed.receivedItems?.[0]).toMatchObject({ qty: 0, shippedQty: 60, variance: -60 });
  });

  it("cargo — qty negatif tetap DITOLAK: nol bukan izin untuk minus", () => {
    const r = cargoShipmentSchema.safeParse({
      ...shipment,
      status: "PICKED_UP",
      receivedItems: [{ ...terima(0, 60), qty: -1 }],
    });
    expect(r.success).toBe(false);
  });

  const topupItem = {
    id: "77000000-0000-4000-8000-000000000001",
    productId: "30000000-0000-4000-8000-000000000001",
    productName: "Keripik Sanjai 250g",
    qty: 120,
    fulfilledQty: 0,
  };

  const topup = {
    id: "76000000-0000-4000-8000-000000000001",
    tripId: "70000000-0000-4000-8000-000000000001",
    requestedByUserId: "10000000-0000-4000-8000-000000000003",
    requestedByUserName: "Fajri Khairan Masti",
    destination: "Loket Simpang Lima, Banda Aceh",
    notes: "Sanjai habis di outlet ketiga",
    status: "PENDING",
    rejectReason: null,
    cargoShipmentId: null,
    requestedAt: "2026-08-12T01:00:00",
    items: [topupItem],
    createdTz: "Asia/Jakarta",
  };

  it("topup — golden dari TopupRequestResponse", () => {
    expect(topupRequestSchema.parse(topup).status).toBe("PENDING");
  });

  /**
   * `fulfilledQty` WAJIB, termasuk saat masih 0: ia dipajang berdampingan dengan `qty`
   * supaya "terpenuhi sebagian" terbaca sebagai ANGKA, bukan sekadar label status. Kalau
   * boleh absen, permintaan yang baru masuk akan menampilkan "— dari 120".
   */
  it("topup — fulfilledQty wajib meski masih nol", () => {
    const { fulfilledQty: _f, ...tanpa } = topupItem;
    expect(topupRequestSchema.safeParse({ ...topup, items: [tanpa] }).success).toBe(false);
  });

  it("topup — terpenuhi sebagian membawa cargo yang menjawabnya", () => {
    const parsed = topupRequestSchema.parse({
      ...topup,
      status: "PARTIALLY_FULFILLED",
      cargoShipmentId: "74000000-0000-4000-8000-000000000001",
      items: [{ ...topupItem, fulfilledQty: 60 }],
    });
    expect(parsed.cargoShipmentId).not.toBeNull();
  });

  it("topup — ditolak membawa alasannya", () => {
    const parsed = topupRequestSchema.parse({
      ...topup,
      status: "REJECTED",
      rejectReason: "Stok gudang kosong",
    });
    expect(parsed.rejectReason).toBe("Stok gudang kosong");
  });

  it("topup — status di luar katalog ditolak", () => {
    expect(topupRequestSchema.safeParse({ ...topup, status: "DIPROSES" }).success).toBe(false);
  });
});

describe("kontrak Titip & Biaya (§6.4, §12)", () => {
  const titipItem = {
    id: "79000000-0000-4000-8000-000000000001",
    packageLabel: "T-01",
    packageType: "PLASTIK",
    productId: "30000000-0000-4000-8000-000000000003",
    productName: "Rendang Kering 200g",
    condition: "GOOD",
    qty: 100,
    pickedQty: 40,
    weightKg: 8,
  };

  const titip = {
    id: "78000000-0000-4000-8000-000000000001",
    tripId: "70000000-0000-4000-8000-000000000001",
    sourceLocationId: "60000000-0000-4000-8000-000000000002",
    titipLocationId: "60000000-0000-4000-8000-000000000004",
    titipPlaceName: "Loket Sentral Bireuen",
    titipedAt: "2026-08-13T04:30:00",
    notes: null,
    status: "OPEN",
    items: [titipItem],
    createdTz: "Asia/Jakarta",
  };

  it("titip — golden dari StockTitipResponse", () => {
    expect(stockTitipSchema.parse(titip).titipPlaceName).toBe("Loket Sentral Bireuen");
  });

  /**
   * Diambil SEBAGIAN → status tetap OPEN. Ini bukan transisi sekejap: sisanya bertahan
   * melewati penutupan trip (UC-O-17 Alt-A), sebab barang perusahaan yang masih berada
   * di tempat orang lain tidak boleh hilang dari daftar hanya karena tripnya selesai.
   */
  it("titip — pickedQty sebagian dengan status OPEN adalah keadaan sah", () => {
    const parsed = stockTitipSchema.parse(titip);
    expect(parsed.status).toBe("OPEN");
    expect(parsed.items[0]!.qty - (parsed.items[0]!.pickedQty ?? 0)).toBe(60);
  });

  it("titip — pickedQty boleh absen (belum pernah diambil)", () => {
    const { pickedQty: _p, ...tanpa } = titipItem;
    expect(stockTitipSchema.safeParse({ ...titip, items: [tanpa] }).success).toBe(true);
  });

  it("titip — pickedQty negatif ditolak", () => {
    expect(stockTitipSchema.safeParse({ ...titip, items: [{ ...titipItem, pickedQty: -1 }] }).success).toBe(false);
  });

  it("titip — status di luar OPEN/PICKED_UP ditolak", () => {
    expect(stockTitipSchema.safeParse({ ...titip, status: "CLOSED" }).success).toBe(false);
  });

  const expense = {
    id: "7a000000-0000-4000-8000-000000000001",
    docNo: "EX-0826-000001",
    tripId: "70000000-0000-4000-8000-000000000001",
    category: "FUEL",
    amount: 250_000,
    photoUrl: null,
    spentAt: "2026-08-11T03:15:00",
    notes: "Isi solar di Bireuen",
    createdTz: "Asia/Jakarta",
  };

  const metadataKosong = {
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
    empty: true,
  };

  it("expense — golden dari ExpenseResponse", () => {
    expect(expenseSchema.parse(expense).category).toBe("FUEL");
  });

  it("expense — amount nol ditolak: biaya harus punya nilai", () => {
    expect(expenseSchema.safeParse({ ...expense, amount: 0 }).success).toBe(false);
  });

  it("expense — kategori di luar tujuh nilai katalog ditolak", () => {
    expect(expenseSchema.safeParse({ ...expense, category: "BENSIN" }).success).toBe(false);
  });

  /**
   * Amplopnya BUKAN `PageResponse` polos: §12.2 menuntut rekap kategori MENYERTAI
   * daftarnya, dan rekap itu dihitung atas SELURUH hasil filter — bukan atas halaman
   * yang sedang tampil.
   */
  it("expenseList — content & summary berdampingan dalam satu amplop", () => {
    const parsed = expenseListSchema.parse({
      content: {
        content: [expense],
        metadata: { ...metadataKosong, totalElements: 1, totalPages: 1, empty: false },
      },
      summary: { totalAmount: 250_000, byCategory: { FUEL: 250_000 } },
    });
    expect(parsed.summary.byCategory.FUEL).toBe(250_000);
  });

  /**
   * `byCategory` PARSIAL — backend hanya menyertakan kategori yang benar-benar punya
   * pengeluaran, jadi trip tanpa biaya penginapan tak membawa kunci `LODGING` sama
   * sekali. Kontrak yang menuntut ketujuh kunci akan menolak hampir semua trip nyata.
   */
  it("expenseList — trip tanpa biaya: byCategory kosong, bukan tujuh kunci bernilai nol", () => {
    const r = expenseListSchema.safeParse({
      content: { content: [], metadata: metadataKosong },
      summary: { totalAmount: 0, byCategory: {} },
    });
    expect(r.success).toBe(true);
  });

  it("expenseList — kunci byCategory di luar katalog ditolak", () => {
    const r = expenseListSchema.safeParse({
      content: { content: [], metadata: metadataKosong },
      summary: { totalAmount: 0, byCategory: { BENSIN: 1000 } },
    });
    expect(r.success).toBe(false);
  });
});

describe("kontrak lokasi stok (§5.5)", () => {
  const van = {
    id: "60000000-0000-4000-8000-000000000002",
    type: "VAN",
    name: "Van Sales A",
    ownerUserId: "10000000-0000-4000-8000-000000000003",
    isActive: true,
  };

  it("lokasi — golden dari StockLocationResponse", () => {
    expect(stockLocationSchema.parse(van).type).toBe("VAN");
  });

  /** `ownerUserId` hanya terisi bila bertipe VAN — gudang & lokasi titip tak punya pemilik. */
  it("lokasi — gudang tanpa ownerUserId tetap sah", () => {
    const r = stockLocationSchema.safeParse({
      id: "60000000-0000-4000-8000-000000000001",
      type: "WAREHOUSE",
      name: "Gudang Utama Padang Panjang",
      ownerUserId: null,
      isActive: true,
    });
    expect(r.success).toBe(true);
  });

  /** Daftarnya `List` polos, bukan halaman — instalasi ini hanya punya dua baris lokasi. */
  it("lokasi — daftar berupa array polos, bukan PageResponse", () => {
    expect(stockLocationListSchema.parse([van])).toHaveLength(1);
  });

  it("lokasi — isActive WAJIB: dropdown van harus bisa menyembunyikan van nonaktif", () => {
    const { isActive: _a, ...tanpa } = van;
    expect(stockLocationSchema.safeParse(tanpa).success).toBe(false);
  });
});

/**
 * Outbox setelah §6 masuk (13 Agu 2026) — enum & urutan push.
 *
 * Enum ini TERTUTUP dan divalidasi sebelum enqueue, jadi nilai yang absen bukan sekadar
 * "belum didukung": mutasinya secara harfiah tidak bisa diantrekan, dan itulah yang
 * dulu menahan seluruh sisi lapangan §6 dari mode offline.
 */
describe("outbox §6 — entity & urutan push (§15.3)", () => {
  const BARU = ["TOPUP_REQUEST", "CARGO_PICKUP", "TITIP", "TITIP_PICKUP"] as const;

  it.each(BARU)("%s diterima enum outbox", (entity) => {
    expect(outboxEntitySchema.safeParse(entity).success).toBe(true);
  });

  it("entity di luar katalog tetap ditolak — enum ini penjaga, bukan daftar saran", () => {
    expect(outboxEntitySchema.safeParse("TITIP_RETURN").success).toBe(false);
  });

  it("OUTBOX_PUSH_ORDER memuat SETIAP nilai enum, tanpa kecuali", () => {
    // Entity yang absen dari urutan tidak hilang saat push — `push-outbox` menaruhnya
    // paling belakang — tetapi urutannya jadi kebetulan, bukan keputusan. Untuk dokumen
    // yang saling menunjuk, kebetulan itu berarti 404 permanen.
    expect([...OUTBOX_PUSH_ORDER].sort()).toEqual([...outboxEntitySchema.options].sort());
  });

  it("OUTBOX_PUSH_ORDER tidak memuat duplikat", () => {
    expect(new Set(OUTBOX_PUSH_ORDER).size).toBe(OUTBOX_PUSH_ORDER.length);
  });

  /** Dokumen turunan tak boleh mendahului induknya — 404 permanen, bukan gangguan sesaat. */
  it("TITIP_PICKUP berada SESUDAH TITIP", () => {
    expect(OUTBOX_PUSH_ORDER.indexOf("TITIP_PICKUP")).toBeGreaterThan(
      OUTBOX_PUSH_ORDER.indexOf("TITIP"),
    );
  });

  it("CARGO_PICKUP berada SESUDAH TOPUP_REQUEST", () => {
    expect(OUTBOX_PUSH_ORDER.indexOf("CARGO_PICKUP")).toBeGreaterThan(
      OUTBOX_PUSH_ORDER.indexOf("TOPUP_REQUEST"),
    );
  });

  /**
   * Aturan stok, dan inilah yang paling mudah dirusak saat menambah entity berikutnya:
   * barang harus tercatat MASUK van sebelum dokumen penjualan mengurangi van yang sama,
   * dan titip (keluar van) menyusul sesudahnya. Terbalik, penjualan yang sah di lapangan
   * ditolak 422 STOCK_INSUFFICIENT hanya karena urutan pengirimannya.
   */
  it("stok masuk van mendahului penjualan, titip menyusul sesudahnya", () => {
    const at = (e: (typeof OUTBOX_PUSH_ORDER)[number]) => OUTBOX_PUSH_ORDER.indexOf(e);
    expect(at("CARGO_PICKUP")).toBeLessThan(at("QUOTATION"));
    expect(at("TITIP")).toBeGreaterThan(at("RECEIPT"));
  });
});

describe("kontrak pengambilan cargo & titipan (§6.2, §6.4)", () => {
  const cargoPickup = {
    id: "7a000000-0000-4000-8000-000000000001",
    shipmentId: "76000000-0000-4000-8000-000000000001",
    shipmentStatus: "PICKED_UP",
    vanLocationId: "60000000-0000-4000-8000-000000000002",
    pickedAt: "2026-08-13T03:00:00",
    notes: null,
    receivedItems: [
      {
        productId: "30000000-0000-4000-8000-000000000001",
        qty: 178,
        condition: "GOOD",
        shippedQty: 178,
        variance: 0,
      },
    ],
    createdTz: "Asia/Jakarta",
  };

  it("cargo pickup — golden dari CargoPickupResponse", () => {
    expect(cargoPickupSchema.parse(cargoPickup).shipmentStatus).toBe("PICKED_UP");
  });

  /**
   * Respons pickup membawa GABUNGAN kunci surat jalan dan hitungan sales, jadi ia bisa
   * memuat baris yang tidak pernah dikirim sales — termasuk `qty: 0` untuk barang yang
   * dikirim tapi tak diterima sama sekali.
   */
  it("cargo pickup — baris qty 0 ikut terbawa di respons", () => {
    const parsed = cargoPickupSchema.parse({
      ...cargoPickup,
      receivedItems: [
        ...cargoPickup.receivedItems,
        {
          productId: "30000000-0000-4000-8000-000000000002",
          qty: 0,
          condition: "GOOD",
          shippedQty: 24,
          variance: -24,
        },
      ],
    });
    expect(parsed.receivedItems).toHaveLength(2);
    expect(parsed.receivedItems[1]?.variance).toBe(-24);
  });

  /** `ARRIVED` dibuang 19 Jul 2026 dan tak boleh kembali lewat pintu belakang mana pun. */
  it("cargo pickup — status ARRIVED tetap ditolak", () => {
    expect(cargoPickupSchema.safeParse({ ...cargoPickup, shipmentStatus: "ARRIVED" }).success).toBe(
      false,
    );
  });

  const titipPickup = {
    titipId: "78000000-0000-4000-8000-000000000001",
    titipStatus: "OPEN",
    vanLocationId: "60000000-0000-4000-8000-000000000002",
    pickedAt: "2026-08-13T06:00:00",
    notes: null,
    items: [
      {
        titipItemId: "79000000-0000-4000-8000-000000000001",
        productId: "30000000-0000-4000-8000-000000000003",
        qty: 100,
        pickedQty: 40,
        remainingQty: 60,
      },
    ],
    createdTz: "Asia/Jakarta",
  };

  /**
   * Ambil sebagian → dokumennya TETAP `OPEN`. Ini bentuk yang benar, bukan keadaan
   * sekejap: sisanya bertahan melewati penutupan trip (UC-O-17 Alt-A).
   */
  it("titip pickup — sebagian, dokumen tetap OPEN", () => {
    const parsed = titipPickupSchema.parse(titipPickup);
    expect(parsed.titipStatus).toBe("OPEN");
    expect(parsed.items[0]?.remainingQty).toBe(60);
  });

  it("titip pickup — remainingQty nol tetap sah, negatif tidak", () => {
    const habis = { ...titipPickup, items: [{ ...titipPickup.items[0], remainingQty: 0 }] };
    expect(titipPickupSchema.safeParse(habis).success).toBe(true);
    const minus = { ...titipPickup, items: [{ ...titipPickup.items[0], remainingQty: -1 }] };
    expect(titipPickupSchema.safeParse(minus).success).toBe(false);
  });
});

/**
 * Payload mutasi lapangan — divalidasi SEBELUM masuk outbox.
 *
 * Nilainya bukan kerapian: begitu payload tersimpan di antrean, satu-satunya yang
 * menemukan cacatnya adalah server — 5× percobaan kemudian, jauh dari layar yang bisa
 * memperbaikinya. Menolak di titik pencatatan berarti orang yang tahu jawabannya masih
 * berdiri di depan barangnya.
 */
describe("payload mutasi lapangan sales (§15.3)", () => {
  const TRIP = "70000000-0000-4000-8000-000000000001";
  const PRODUK = "30000000-0000-4000-8000-000000000001";
  const VAN = "60000000-0000-4000-8000-000000000002";
  const TZ = "Asia/Jakarta";

  it("biaya — payload minimal sah tanpa spentAt & notes", () => {
    const r = createExpensePayloadSchema.safeParse({
      tripId: TRIP,
      category: "FUEL",
      amount: 150_000,
      createdTz: TZ,
    });
    expect(r.success).toBe(true);
  });

  /** Backend `@Positive`: biaya bernilai nol bukan pengeluaran. */
  it("biaya — amount nol ditolak", () => {
    expect(
      createExpensePayloadSchema.safeParse({
        tripId: TRIP,
        category: "FUEL",
        amount: 0,
        createdTz: TZ,
      }).success,
    ).toBe(false);
  });

  /**
   * `createdTz` wajib di SETIAP payload — server berjalan di UTC (`UtcTimeZoneVerifier`),
   * jadi zona yang dibaca di sana membuat dokumen tampil 7 jam meleset dari kejadiannya.
   */
  it("biaya — tanpa createdTz ditolak", () => {
    expect(
      createExpensePayloadSchema.safeParse({ tripId: TRIP, category: "FUEL", amount: 1000 }).success,
    ).toBe(false);
  });

  it("top-up — items kosong ditolak: permintaan tanpa barang tak berarti bagi gudang", () => {
    expect(
      createTopupPayloadSchema.safeParse({ tripId: TRIP, items: [], createdTz: TZ }).success,
    ).toBe(false);
  });

  it("top-up — destination lebih dari 200 karakter ditolak (@Size backend)", () => {
    expect(
      createTopupPayloadSchema.safeParse({
        tripId: TRIP,
        destination: "x".repeat(201),
        items: [{ productId: PRODUK, qty: 120 }],
        createdTz: TZ,
      }).success,
    ).toBe(false);
  });

  it("ambil cargo — receivedItems kosong ditolak", () => {
    expect(cargoPickupPayloadSchema.safeParse({ receivedItems: [], createdTz: TZ }).success).toBe(
      false,
    );
  });

  const titipItem = {
    packageLabel: "T-01",
    packageType: "PLASTIK",
    productId: PRODUK,
    condition: "GOOD",
    qty: 50,
    weightKg: 4,
  };

  it("titip — payload lengkap dengan titipPlace sah", () => {
    const r = createTitipPayloadSchema.safeParse({
      tripId: TRIP,
      sourceLocationId: VAN,
      titipPlace: { name: "Warung Bu Sri", type: "OTHER" },
      items: [titipItem],
      createdTz: TZ,
    });
    expect(r.success).toBe(true);
  });

  /**
   * Dua baris untuk produk yang SAMA adalah bentuk yang benar (dua kardus), dan
   * pengagregasiannya jadi movement per (produk, kondisi) urusan backend. Kontrak yang
   * menuntut keunikan akan menolak dokumen yang benar — jebakan #7 brief §6.
   */
  it("titip — dua baris produk sama diterima, bukan dianggap duplikat", () => {
    const r = createTitipPayloadSchema.safeParse({
      tripId: TRIP,
      sourceLocationId: VAN,
      titipPlace: { name: "Loket Sentral Bireuen", type: "LOKET" },
      items: [titipItem, { ...titipItem, packageLabel: "T-02", qty: 30 }],
      createdTz: TZ,
    });
    expect(r.success).toBe(true);
  });

  it("titip — jenis tempat di luar katalog ditolak", () => {
    expect(
      createTitipPayloadSchema.safeParse({
        tripId: TRIP,
        sourceLocationId: VAN,
        titipPlace: { name: "Warung Bu Sri", type: "WARUNG" },
        items: [titipItem],
        createdTz: TZ,
      }).success,
    ).toBe(false);
  });

  /**
   * Menunjuk `titipItemId`, BUKAN `productId`: satu produk boleh punya beberapa baris
   * titip, sehingga produk saja tidak cukup untuk tahu baris mana yang berkurang.
   */
  it("ambil titipan — payload memakai titipItemId, dan productId saja ditolak", () => {
    const sah = titipPickupPayloadSchema.safeParse({
      titipId: "78000000-0000-4000-8000-000000000001",
      items: [{ titipItemId: "79000000-0000-4000-8000-000000000001", qty: 40 }],
      createdTz: TZ,
    });
    expect(sah.success).toBe(true);

    const salah = titipPickupPayloadSchema.safeParse({
      titipId: "78000000-0000-4000-8000-000000000001",
      items: [{ productId: PRODUK, qty: 40 }],
      createdTz: TZ,
    });
    expect(salah.success).toBe(false);
  });
});

/**
 * FOC (§10.A) — dibuka 14 Agu 2026. Ketiga test di bawah menjaga hal yang TIDAK terlihat
 * di layar mana pun: bentuk yang diterima dari backend nyata.
 */
describe("FOC", () => {
  const PRODUK = "30000000-0000-4000-8000-000000000001";
  const TZ = "Asia/Jakarta";
  const FOC = {
    id: "80000000-0000-4000-8000-000000000001",
    docNo: "FC-0826-900001",
    activityId: "81000000-0000-4000-8000-000000000001",
    outletId: "82000000-0000-4000-8000-000000000001",
    outletName: "Toko Sumber Rejeki",
    tripId: "83000000-0000-4000-8000-000000000001",
    isWalkIn: false,
    recipientName: null,
    reason: "SAMPLE",
    totalValue: 22000,
    notes: "Contoh produk baru",
    items: [{ productId: PRODUK, productName: "Karak Kaliang 100g", qty: 2, unitPrice: 11000 }],
    photos: [{ id: "84000000-0000-4000-8000-000000000001", photoUrl: "https://x/y.jpg" }],
    givenAt: "2026-08-06T03:10:00",
    givenByUserId: "85000000-0000-4000-8000-000000000001",
    givenByUserName: "Fajri Khairan Masti",
    createdTz: TZ,
  };

  it("FOC outlet lengkap diterima", () => {
    expect(focTransactionSchema.safeParse(FOC).success).toBe(true);
  });

  /**
   * FOC walk-in TIDAK punya outlet — DDL-nya memaksa `outlet_id IS NULL`
   * (`foc_walk_in_or_outlet`). Menuntut `outletId` di sini akan menolak setiap FOC yang
   * diberikan ke pembeli di depan van, dan layar melihatnya sebagai backend rusak.
   */
  it("FOC walk-in tanpa outlet tetap diterima", () => {
    const walkIn = {
      ...FOC,
      isWalkIn: true,
      outletId: null,
      outletName: null,
      recipientName: "Ibu Ratna",
    };
    expect(focTransactionSchema.safeParse(walkIn).success).toBe(true);
  });

  it("alasan di luar katalog ditolak", () => {
    expect(focTransactionSchema.safeParse({ ...FOC, reason: "GRATISAN" }).success).toBe(false);
  });

  /**
   * `byReason` PARSIAL. Zod 4 memperlakukan `z.record` berkunci enum sebagai EKSAUSTIF,
   * jadi tanpa `partialRecord` periode yang tak punya kompensasi keluhan — yakni hampir
   * semua periode — akan gagal validasi dan laporannya kosong tanpa alasan yang terlihat.
   */
  it("rekap boleh memuat sebagian alasan saja, tapi alasan karangan ditolak", () => {
    const amplop = {
      content: { content: [FOC], metadata: { page: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true, empty: false } },
      summary: { totalValue: 22000, totalTransactions: 1, byReason: { SAMPLE: 22000 } },
    };
    expect(focListSchema.safeParse(amplop).success).toBe(true);

    const karangan = {
      ...amplop,
      summary: { ...amplop.summary, byReason: { GRATISAN: 1000 } },
    };
    expect(focListSchema.safeParse(karangan).success).toBe(false);
  });
});

/**
 * Kuitansi (§8.5) — dibuka 14 Agu 2026. Yang dijaga di sini adalah bentuk-bentuk yang
 * paling mudah diketatkan keliru: kuitansi multi-invoice, kuitansi walk-in (tanpa outlet),
 * dan sejak 15 Agu 2026 kuitansi KANTOR (tanpa trip) — masing-masing kehilangan satu field
 * yang di bentuk lain selalu terisi, jadi ketiganya persis yang akan ditolak oleh skema
 * yang ditulis dari satu contoh saja.
 */
describe("Receipt", () => {
  const TZ = "Asia/Jakarta";
  const RC = {
    id: "90000000-0000-4000-8000-000000000001",
    docNo: "OR-0726-900001",
    outletId: "91000000-0000-4000-8000-000000000001",
    outletName: "Toko Sumber Rejeki",
    tripId: "92000000-0000-4000-8000-000000000001",
    isWalkIn: false,
    totalAmount: 66000,
    cashAmount: 66000,
    transferAmount: 0,
    transferRef: null,
    notes: "Pelunasan tunai di outlet",
    receivedAt: "2026-07-26T04:00:00",
    receivedByUserId: "93000000-0000-4000-8000-000000000001",
    receivedByUserName: "Fajri Khairan Masti",
    status: "ACTIVE",
    voidedAt: null,
    voidedByUserName: null,
    voidReason: null,
    allocations: [
      {
        invoiceId: "94000000-0000-4000-8000-000000000001",
        invoiceDocNo: "IN-0726-900003",
        allocatedAmount: 66000,
        invoiceStatus: "PAID",
      },
    ],
    createdTz: TZ,
  };

  it("kuitansi tunai atas satu invoice diterima", () => {
    expect(receiptSchema.safeParse(RC).success).toBe(true);
  });

  /**
   * SATU kuitansi boleh melunasi BEBERAPA invoice — sales menagih sekali di outlet yang
   * punya beberapa tagihan berjalan. Skema yang menuntut tepat satu alokasi akan menolak
   * justru penagihan yang paling lazim.
   */
  it("kuitansi dengan BANYAK alokasi diterima", () => {
    const multi = {
      ...RC,
      totalAmount: 410000,
      cashAmount: 310000,
      transferAmount: 100000,
      transferRef: "TRF/BSI/240612/00871",
      allocations: [
        { invoiceId: "94000000-0000-4000-8000-000000000002", allocatedAmount: 310000, invoiceStatus: "PAID" },
        { invoiceId: "94000000-0000-4000-8000-000000000003", allocatedAmount: 100000, invoiceStatus: "PARTIAL" },
      ],
    };
    expect(receiptSchema.safeParse(multi).success).toBe(true);
  });

  /** Walk-in: `outletId` null — DDL memaksanya, dan menuntutnya akan menolak seluruh
   * penjualan di depan van. */
  it("kuitansi walk-in tanpa outlet diterima", () => {
    const walkIn = { ...RC, isWalkIn: true, outletId: null, outletName: null };
    expect(receiptSchema.safeParse(walkIn).success).toBe(true);
  });

  /**
   * `VOID` TETAP lolos skema. Kuitansi yang dibatalkan tidak dihapus — jejaknya justru
   * bagian yang harus bertahan; yang mengabaikannya adalah perhitungan uang, bukan daftar.
   */
  it("kuitansi VOID diterima beserta alasannya", () => {
    const voided = {
      ...RC,
      status: "VOID",
      voidedAt: "2026-07-27T02:00:00",
      voidedByUserName: "Rosneti",
      voidReason: "Salah input nominal",
    };
    expect(receiptSchema.safeParse(voided).success).toBe(true);
  });

  /**
   * Kuitansi KANTOR (`POST /receipts/office`, 15 Agu 2026): outlet membayar langsung ke
   * rekening owner, jadi tak ada trip yang menerimanya dan `receipts.trip_id` null.
   *
   * Skema yang masih menuntut `tripId` tidak menggagalkan satu field — ia menjatuhkan
   * SELURUH halaman riwayat pembayaran begitu satu baris kantor muncul di dalamnya,
   * dengan pesan yang menuduh backend melanggar kontrak.
   */
  it("kuitansi KANTOR tanpa trip diterima", () => {
    const office = { ...RC, tripId: null, notes: "Transfer ke rekening owner" };
    expect(receiptSchema.safeParse(office).success).toBe(true);
  });

  /**
   * Uang = integer Rupiah TAK-NEGATIF. Nominal negatif yang lolos boundary akan
   * mengurangi piutang alih-alih menambah pelunasan, dan salahnya tak terlihat di layar
   * mana pun — angkanya tetap tampil rapi, hanya nilainya yang terbalik. Pembatalan
   * punya jalurnya sendiri (`status: VOID`), bukan kuitansi bernilai minus.
   */
  it.each(["totalAmount", "cashAmount", "transferAmount"] as const)(
    "%s negatif ditolak",
    (field) => {
      expect(receiptSchema.safeParse({ ...RC, [field]: -1 }).success).toBe(false);
    },
  );

  it("alokasi bernilai negatif ditolak", () => {
    const negatif = {
      ...RC,
      allocations: [{ ...RC.allocations[0], allocatedAmount: -66000 }],
    };
    expect(receiptSchema.safeParse(negatif).success).toBe(false);
  });

  it("status di luar katalog ditolak", () => {
    expect(receiptSchema.safeParse({ ...RC, status: "DIBATALKAN" }).success).toBe(false);
  });
});

/**
 * Golden fixture bundel `GET /sync/pull` (§15.1, T-3).
 *
 * Ini SATU-SATUNYA respons yang menentukan apakah sales bisa bekerja seharian tanpa
 * sinyal: bila bundelnya ditolak boundary, perangkat tidak punya katalog, harga, outlet,
 * maupun daftar tagihan — dan gejalanya baru muncul di lapangan. Karena itu yang dikunci
 * di sini bukan hanya "payload benar diterima", tapi juga bentuk-bentuk yang SAH tapi
 * mudah dikira rusak (koleksi kosong, tanpa trip, outlet tanpa price code).
 */
describe("syncPull — bundel offline sales (§15.1)", () => {
  const UUID_TRIP = "550e8400-e29b-41d4-a716-446655440080";
  const UUID_ROUTE = "550e8400-e29b-41d4-a716-446655440081";
  const UUID_OUTLET = "550e8400-e29b-41d4-a716-446655440082";
  const UUID_CODE = "550e8400-e29b-41d4-a716-446655440083";
  const UUID_PROV = "550e8400-e29b-41d4-a716-446655440084";
  const UUID_INV = "550e8400-e29b-41d4-a716-446655440085";
  const UUID_CAT = "550e8400-e29b-41d4-a716-446655440086";

  const product = {
    id: UUID_A,
    sku: "KSB-100G",
    name: "Keripik Sanjai Balado 100g",
    categoryId: UUID_CAT,
    basePrice: 11000,
    unit: "pcs",
    lowStockThreshold: 30,
    isActive: true,
  };

  const outlet = {
    id: UUID_OUTLET,
    name: "Toko Sumber Rejeki",
    address: "Jl. Cut Nyak Dien No. 12",
    city: "Banda Aceh",
    provinceId: UUID_PROV,
    status: "ACTIVE" as const,
    priceCodeId: UUID_CODE,
  };

  const priceCodeItem = { priceCodeId: UUID_CODE, productId: UUID_A, price: 10000 };

  const invoice = {
    id: UUID_INV,
    docNo: "IN-0826-000012",
    tripId: UUID_TRIP,
    outletId: UUID_OUTLET,
    totalAmount: 300000,
    paidAmount: 100000,
    outstandingAmount: 200000,
    status: "PARTIAL" as const,
    issuedAt: "2026-08-05T03:10:00",
    createdTz: "Asia/Jakarta",
    dueDate: "2026-09-04",
  };

  const receivable = {
    outletId: UUID_OUTLET,
    outstandingInvoiceCount: 1,
    outstandingAmount: 200000,
    oldestDueDate: "2026-09-04",
    status: "PENDING" as const,
  };

  const base = {
    syncedAt: "2026-08-15T08:00:00",
    products: [product],
    outletsAssigned: [outlet],
    priceCodeItems: [priceCodeItem],
    walkInPriceCodeId: UUID_CODE,
    provinces: [{ id: UUID_B, name: "Aceh" }],
    priceCodeOptions: [{ id: UUID_CODE, code: "A", name: "Harga Grosir" }],
    activeTrip: { id: UUID_TRIP, routeId: UUID_ROUTE, outletsInRoute: [UUID_OUTLET] },
    outstandingInvoices: [invoice],
    receivables: [receivable],
    visitDocuments: { quotations: [], balances: [], receipts: [], foc: [], swaps: [] },
  };

  it("payload lengkap diterima", () => {
    const parsed = syncPullSchema.safeParse(base);
    expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
  });

  /** Sales antara dua trip tetap menyinkronkan katalog, harga, dan piutangnya. */
  it("activeTrip null diterima", () => {
    expect(syncPullSchema.safeParse({ ...base, activeTrip: null }).success).toBe(true);
  });

  /**
   * Outlet TANPA price code adalah keadaan sah — seluruh produknya memakai `basePrice`
   * (§4.6 aturan 3), dan outlet yang dibuat sales di lapangan memang lahir tanpa code.
   * Menolaknya berarti perangkat kehilangan seluruh bundel karena satu outlet baru.
   */
  it("outlet dengan priceCodeId null (maupun absen) diterima", () => {
    expect(
      syncPullSchema.safeParse({ ...base, outletsAssigned: [{ ...outlet, priceCodeId: null }] })
        .success,
    ).toBe(true);

    const { priceCodeId: _tanpaCode, ...outletPolos } = outlet;
    expect(syncPullSchema.safeParse({ ...base, outletsAssigned: [outletPolos] }).success).toBe(
      true,
    );
  });

  /**
   * Instalasi baru, atau sales yang belum dipetakan ke rute mana pun. Koleksi kosong
   * BUKAN kegagalan — dan bundel yang ditolak akan terbaca sebagai "sinkron gagal",
   * yang membuat sales menunggu sesuatu yang tak akan pernah datang.
   */
  it("seluruh koleksi kosong diterima", () => {
    const kosong = {
      syncedAt: "2026-08-15T08:00:00",
      products: [],
      outletsAssigned: [],
      priceCodeItems: [],
      /*
       * `null` bukan kegagalan: owner boleh menghapus atau menonaktifkan price code walk-in,
       * dan baik server maupun perangkat menjawabnya dengan `product.basePrice` (§4.6
       * aturan 3). Menolak bundelnya berarti sales kehilangan SELURUH sinkronnya karena satu
       * daftar harga yang tak dipakainya hari itu.
       */
      walkInPriceCodeId: null,
      provinces: [],
      priceCodeOptions: [],
      activeTrip: null,
      outstandingInvoices: [],
      receivables: [],
      visitDocuments: { quotations: [], balances: [], receipts: [], foc: [], swaps: [] },
    };
    expect(syncPullSchema.safeParse(kosong).success).toBe(true);
  });

  /**
   * Kosong ≠ hilang. Koleksi yang ABSEN berarti backend belum memasang bagian itu, dan
   * cache perangkat akan diam-diam tetap memakai isi sinkron sebelumnya — harga lama
   * yang terpakai berhari-hari tanpa satu pun gejala.
   */
  it.each([
    "syncedAt",
    "products",
    "outletsAssigned",
    "priceCodeItems",
    /*
     * `walkInPriceCodeId` WAJIB HADIR walau nilainya boleh null (26 Agu 2026) — `nullable`,
     * bukan `nullish`. Bedanya bukan kerapian: field yang ABSEN berarti backend belum
     * memasang bagian itu, dan perangkat lalu menjual di van seharga harga dasar tanpa satu
     * pun gejala. `null` yang eksplisit adalah JAWABAN ("memang tidak ada"), sedangkan absen
     * adalah pertanyaan yang tak pernah ditanyakan.
     */
    "walkInPriceCodeId",
    /*
     * Keduanya WAJIB HADIR walau boleh KOSONG (2 Sep 2026). Bedanya menentukan: larik
     * kosong berarti "memang tak ada golongan harga aktif", sedangkan field yang ABSEN
     * berarti backend belum memasang bagian itu — dan perangkat lalu memajang form outlet
     * baru dengan pemilih provinsi yang kosong selamanya, tanpa satu pun gejala bahwa yang
     * rusak adalah sinkronnya.
     */
    "provinces",
    "priceCodeOptions",
    "activeTrip",
    "outstandingInvoices",
    "receivables",
  ] as const)("field wajib %s yang HILANG ditolak", (field) => {
    const { [field]: _dibuang, ...tanpaField } = base;
    expect(syncPullSchema.safeParse(tanpaField).success).toBe(false);
  });

  /**
   * Bentuk LAMA (`outletProductPrices`, harga rata per outlet×produk) tidak boleh lolos
   * diam-diam: zod membuang key tak dikenal, jadi tanpa `priceCodeItems` yang wajib,
   * backend versi lama akan tampak "berhasil" dengan daftar harga kosong — dan seluruh
   * penjualan lapangan jatuh ke harga dasar.
   */
  it("payload bentuk LAMA (outletProductPrices) ditolak", () => {
    const { priceCodeItems: _diganti, ...tanpaItems } = base;
    const lama = {
      ...tanpaItems,
      outletProductPrices: [{ outletId: UUID_OUTLET, productId: UUID_A, price: 10000 }],
    };
    expect(syncPullSchema.safeParse(lama).success).toBe(false);
  });

  /**
   * Saldo kredit outlet DICABUT 14 Agu 2026 (V011 §3.9). Kalau backend lama masih
   * mengirimnya, ia harus MENGUAP di boundary — bukan ikut terbawa ke cache, tempat
   * piutang di perangkat akan menyusut sebesar uang yang tak punya jalan lahir.
   */
  it("customerCreditBalances yang terlanjur dikirim tidak ikut terbawa", () => {
    const r = syncPullSchema.safeParse({
      ...base,
      customerCreditBalances: [{ outletId: UUID_OUTLET, creditBalance: 50000 }],
    });
    expect(r.success).toBe(true);
    expect(r.success && "customerCreditBalances" in r.data).toBe(false);
  });

  describe("priceCodeItems (§4.6)", () => {
    it("harga 0 diterima — barang promo, `price >= 0` di V001", () => {
      expect(syncPriceCodeItemSchema.safeParse({ ...priceCodeItem, price: 0 }).success).toBe(true);
    });

    it("harga negatif ditolak", () => {
      expect(syncPriceCodeItemSchema.safeParse({ ...priceCodeItem, price: -1 }).success).toBe(
        false,
      );
      expect(
        syncPullSchema.safeParse({
          ...base,
          priceCodeItems: [{ ...priceCodeItem, price: -1 }],
        }).success,
      ).toBe(false);
    });

    it("harga desimal ditolak — uang = integer Rupiah", () => {
      expect(syncPriceCodeItemSchema.safeParse({ ...priceCodeItem, price: 9000.5 }).success).toBe(
        false,
      );
    });

    it.each(["priceCodeId", "productId", "price"] as const)(
      "field wajib %s yang hilang ditolak",
      (field) => {
        const { [field]: _dibuang, ...tanpaField } = priceCodeItem;
        expect(syncPriceCodeItemSchema.safeParse(tanpaField).success).toBe(false);
      },
    );

    /**
     * Bentuknya sengaja RAMPING — label produk & price code tidak ikut. Kalau ia
     * menumpang `priceCodeItemSchema` (§4.6) yang menuntut `productSku`/`productName`,
     * seluruh sinkron gagal atas field yang backend memang tidak kirim di jalur ini.
     */
    it("tidak menuntut label yang dituntut priceCodeItemSchema penuh", () => {
      expect(syncPriceCodeItemSchema.safeParse(priceCodeItem).success).toBe(true);
      expect(priceCodeItemSchema.safeParse(priceCodeItem).success).toBe(false);
    });
  });

  describe("outstandingInvoices", () => {
    /**
     * Penyimpangan yang paling penting dari `invoiceSchema`: di sana kedua angka ini
     * OPSIONAL. Di sini wajib — daftar ini masukan alokasi pembayaran offline, dan
     * invoice tanpa sisa tagihan membuat sales tak bisa menerima setoran sama sekali.
     * Test ini sekaligus membuktikan divergensinya nyata, bukan sekadar diniatkan.
     */
    it("paidAmount & outstandingAmount WAJIB — beda dari invoiceSchema domain", () => {
      const { paidAmount: _p, outstandingAmount: _o, ...tanpaAngka } = invoice;
      expect(syncInvoiceSchema.safeParse(tanpaAngka).success).toBe(false);
      // Skema domain menerima payload yang SAMA — itulah sebabnya sync tak menumpangnya.
      expect(invoiceSchema.safeParse(tanpaAngka).success).toBe(true);
    });

    it("outstandingAmount negatif ditolak", () => {
      expect(
        syncPullSchema.safeParse({
          ...base,
          outstandingInvoices: [{ ...invoice, outstandingAmount: -1 }],
        }).success,
      ).toBe(false);
      expect(syncInvoiceSchema.safeParse({ ...invoice, paidAmount: -1 }).success).toBe(false);
    });

    it("outstandingAmount 0 diterima — invoice yang baru saja lunas ikut terkirim", () => {
      const lunas = {
        ...invoice,
        paidAmount: 300000,
        outstandingAmount: 0,
        status: "PAID" as const,
      };
      expect(syncInvoiceSchema.safeParse(lunas).success).toBe(true);
    });

    /** Warisan dari `invoiceSchema`, dan justru yang paling mahal bila hilang (§8). */
    it("createdTz wajib — jam tanpa zona tak punya arti di WIB/WITA/WIT", () => {
      const { createdTz: _tanpaZona, ...tanpaTz } = invoice;
      expect(syncInvoiceSchema.safeParse(tanpaTz).success).toBe(false);
    });

    it("dueDate & issuedAt boleh null — invoice tunai tanpa tempo", () => {
      expect(
        syncInvoiceSchema.safeParse({ ...invoice, dueDate: null, issuedAt: null }).success,
      ).toBe(true);
    });

    it("status di luar katalog ditolak", () => {
      expect(syncInvoiceSchema.safeParse({ ...invoice, status: "BELUM_BAYAR" }).success).toBe(
        false,
      );
    });

    /**
     * `items` & `outletName` IKUT — bentuknya mengikuti `InvoiceResponse` backend.
     * Keduanya sempat dibuang dengan alasan "perangkat sudah meng-cache produk dan
     * outlet", dan itu keliru: struk yang dicetak ulang harus menyebut harga SAAT
     * invoice terbit (bukan harga katalog hari ini), dan invoice atas outlet yang
     * kemudian dihapus akan kehilangan namanya sama sekali.
     */
    it("items & outletName ikut terbawa ke hasil parse", () => {
      const r = syncInvoiceSchema.safeParse({
        ...invoice,
        outletName: "Toko Sumber Rejeki",
        items: [{ productId: UUID_A, productName: "Keripik", qty: 1, unitPrice: 11000 }],
      });
      expect(r.success).toBe(true);
      expect(r.success && r.data.items).toHaveLength(1);
      expect(r.success && r.data.outletName).toBe("Toko Sumber Rejeki");
    });

    /**
     * Walk-in tak punya outlet, dan invoice atas outlet terhapus kehilangan namanya —
     * keduanya baris yang SAH. Menolaknya berarti membuang seluruh bundel sinkron.
     */
    it("outletName null & items absen tetap diterima", () => {
      expect(syncInvoiceSchema.safeParse({ ...invoice, outletName: null }).success).toBe(true);
      expect(syncInvoiceSchema.safeParse(invoice).success).toBe(true);
    });
  });

  describe("receivables", () => {
    it("outstandingAmount negatif ditolak — tak ada saldo kredit sejak V011 §3.9", () => {
      expect(
        syncPullSchema.safeParse({
          ...base,
          receivables: [{ ...receivable, outstandingAmount: -1 }],
        }).success,
      ).toBe(false);
    });

    it.each(["outletId", "outstandingInvoiceCount", "outstandingAmount", "status"] as const)(
      "field wajib %s yang hilang ditolak",
      (field) => {
        const { [field]: _dibuang, ...tanpaField } = receivable;
        expect(syncPullSchema.safeParse({ ...base, receivables: [tanpaField] }).success).toBe(
          false,
        );
      },
    );

    /** Outlet lunas ikut terkirim supaya kartu piutang di perangkat bisa kembali ke nol. */
    it("status PAID dengan nilai nol diterima", () => {
      const lunas = {
        ...receivable,
        outstandingInvoiceCount: 0,
        outstandingAmount: 0,
        oldestDueDate: null,
        status: "PAID" as const,
      };
      expect(syncPullSchema.safeParse({ ...base, receivables: [lunas] }).success).toBe(true);
    });
  });
});

/**
 * Penyimpanan berkas (§17, 21 Agu 2026) — melunasi TECH_DEBT T-13/T-17.
 *
 * Backend tidak pernah menerima berkas: klien meminta izin unggah, meng-PUT langsung ke
 * penyimpanan, lalu mengirim URL hasilnya di body dokumen. Yang divalidasi di sini adalah
 * kedua ujung percakapan itu.
 */
describe("presign berkas (§17.1)", () => {
  const permintaan = {
    kind: "FOC" as const,
    tripId: "3b7e4a11-0000-4000-8000-000000000001",
    contentTypes: ["image/jpeg"],
  };

  it("permintaan yang lengkap diterima", () => {
    expect(filePresignRequestSchema.safeParse(permintaan).success).toBe(true);
  });

  it("jenis di luar katalog ditolak — awalan key bagian dari kontrak, bukan penamaan folder", () => {
    expect(filePresignRequestSchema.safeParse({ ...permintaan, kind: "INVOICE" }).success).toBe(
      false,
    );
  });

  it("contentTypes kosong ditolak — izin unggah untuk nol berkas selalu bug klien", () => {
    expect(filePresignRequestSchema.safeParse({ ...permintaan, contentTypes: [] }).success).toBe(
      false,
    );
  });

  /**
   * `tripId` ikut ke dalam key DAN dicocokkan server saat URL-nya dikirim balik, jadi izin
   * tanpa trip adalah izin yang tak pernah bisa dipertanggungjawabkan.
   */
  it("tripId wajib UUID", () => {
    expect(filePresignRequestSchema.safeParse({ ...permintaan, tripId: "trip-1" }).success).toBe(
      false,
    );
  });

  /**
   * `BRANDING` (logo UMKM, §18) adalah satu-satunya jenis TANPA trip — ia tidak lahir dari
   * perjalanan mana pun. Skema karena itu tak bisa lagi menuntut `tripId` hadir; yang
   * menegakkan "wajib ada untuk jenis lain, wajib kosong untuk yang ini" adalah SERVER,
   * sebab aturannya bergantung pada `kind` dan pesannya harus bisa menyebut jenis mana yang
   * salah. Uji ini menahan skema agar tidak diketatkan kembali dan menolak permintaan logo
   * sebelum sempat sampai ke server.
   */
  it("BRANDING diterima tanpa tripId", () => {
    const logo = { kind: "BRANDING" as const, contentTypes: ["image/png"] };
    expect(filePresignRequestSchema.safeParse(logo).success).toBe(true);
  });

  it("BRANDING ada di katalog jenis", () => {
    expect(fileKindSchema.safeParse("BRANDING").success).toBe(true);
  });

  const izin = {
    uploadUrl: "http://localhost:9000/anekasnack/foc/3b7e/2026-08-21/abc.jpg?X-Amz-Signature=x",
    publicUrl: "http://localhost:9000/anekasnack/foc/3b7e/2026-08-21/abc.jpg",
    key: "foc/3b7e/2026-08-21/abc.jpg",
    expiresAt: "2026-08-21T13:15:00Z",
  };

  it("respons yang lengkap diterima", () => {
    expect(
      filePresignResponseSchema.safeParse({ uploads: [izin], maxSizeBytes: 5242880 }).success,
    ).toBe(true);
  });

  /**
   * `publicUrl` justru yang tersimpan permanen di kolom bukti; tanpanya klien hanya punya
   * URL yang mati dalam hitungan menit, dan dokumennya akan menyimpan alamat kosong.
   */
  it.each(["uploadUrl", "publicUrl", "key", "expiresAt"] as const)(
    "field wajib %s yang hilang ditolak",
    (field) => {
      const { [field]: _dibuang, ...tanpa } = izin;
      expect(
        filePresignResponseSchema.safeParse({ uploads: [tanpa], maxSizeBytes: 5242880 }).success,
      ).toBe(false);
    },
  );
});

/**
 * Foto di dalam payload outbox (D10/J5, 21 Agu 2026).
 *
 * Foto diambil saat tak ada sinyal dan disimpan di perangkat; yang mengantre adalah URI
 * LOKAL. Saat push, mesin sinkron mengunggahnya lebih dulu lalu menukar URI itu dengan URL
 * hasil presign — dokumen tidak pernah terkirim membawa alamat yang isinya belum ada.
 * Peta di bawah yang memberi tahu mesin itu field mana yang harus ditukar; tanpa peta, ia
 * harus menebak dengan menyisir seluruh payload dan akan ikut menukar teks lain yang
 * kebetulan berbentuk URI.
 */
describe("foto di payload outbox (§15.3)", () => {
  it("setiap kunci peta adalah entity outbox yang sah", () => {
    for (const entity of Object.keys(OUTBOX_PHOTO_FIELDS)) {
      expect(outboxEntitySchema.safeParse(entity).success).toBe(true);
    }
  });

  /**
   * `QUOTATION` sempat berada di daftar ini (sampai 24 Agu 2026) lalu PINDAH ke peta foto —
   * lewat keputusan sadar, persis seperti yang dijanjikan komentar `OUTBOX_PHOTO_FIELDS`.
   * Yang tersisa di sini adalah jalur yang memang tak pernah berfoto.
   */
  it("entity tanpa foto TIDAK didaftar — peta menyebut yang punya saja", () => {
    expect(OUTBOX_PHOTO_FIELDS).not.toHaveProperty("TITIP");
    expect(OUTBOX_PHOTO_FIELDS).not.toHaveProperty("TITIP_PICKUP");
    expect(OUTBOX_PHOTO_FIELDS).not.toHaveProperty("TOPUP_REQUEST");
  });

  /**
   * Jenis berkas menentukan AWALAN key, dan server menolak URL yang awalannya tak cocok.
   * Ia karena itu harus ikut di peta — mesin sinkron tak punya cara lain mengetahuinya, dan
   * menebaknya dari nama entity akan salah tepat pada checkout.
   */
  it("setiap entity berfoto menyebut jenis berkasnya", () => {
    for (const [entity, target] of Object.entries(OUTBOX_PHOTO_FIELDS)) {
      expect(fileKindSchema.safeParse(target?.kind).success, entity).toBe(true);
      expect(target?.paths.length, entity).toBeGreaterThan(0);
    }
  });

  it("checkout memakai jenis FOC — yang difoto barang gratisnya, bukan checkout-nya", () => {
    expect(photoKindOf("CHECKOUT")).toBe("FOC");
  });

  it("entity tanpa foto tidak punya jenis berkas", () => {
    expect(photoKindOf("TITIP")).toBeNull();
  });

  /**
   * Slip & balance ber-jenis SENDIRI, bukan menumpang `ACTIVITY` walau ketiganya lahir di
   * kunjungan yang sama. Yang menolak bukti asing adalah kecocokan AWALAN key; disamakan,
   * satu URL foto jadi sah untuk check-in, slip, maupun balance sekaligus — dan pagar yang
   * tersisa cuma `tripId`, yang sama untuk seluruh kunjungan hari itu.
   */
  it("slip & balance punya jenis berkasnya masing-masing", () => {
    expect(photoKindOf("QUOTATION")).toBe("QUOTATION");
    expect(photoKindOf("BALANCE_STOCK")).toBe("BALANCE");
    expect(photoKindOf("ACTIVITY")).toBe("ACTIVITY");
  });

  /**
   * Swap ber-jenis sendiri, alasan yang sama dengan slip & balance: yang menolak bukti asing
   * adalah kecocokan AWALAN key, dan foto barang rusak tidak boleh sah sebagai foto rak.
   */
  it("swap punya jenis berkasnya sendiri", () => {
    expect(photoKindOf("SWAP")).toBe("SWAP");
    expect(collectPhotoValues("SWAP", { photoUrls: ["file:///rusak.jpg"] })).toEqual([
      "file:///rusak.jpg",
    ]);
  });

  it("mengumpulkan URI dari field larik", () => {
    const payload = { photoUrls: ["file:///a.jpg", "file:///b.jpg"] };
    expect(collectPhotoValues("ACTIVITY", payload)).toEqual(["file:///a.jpg", "file:///b.jpg"]);
  });

  /** Struk biaya cuma satu, jadi field-nya string tunggal — bukan larik berisi satu. */
  it("mengumpulkan URI dari field string tunggal", () => {
    expect(collectPhotoValues("EXPENSE", { photoUrl: "file:///struk.jpg" })).toEqual([
      "file:///struk.jpg",
    ]);
  });

  /** FOC tertanam di dalam checkout, jadi jalurnya bersarang. */
  it("mengumpulkan URI dari jalur bersarang", () => {
    const payload = { context: "ACTIVITY", foc: { photoUrls: ["file:///foc.jpg"] } };
    expect(collectPhotoValues("CHECKOUT", payload)).toEqual(["file:///foc.jpg"]);
  });

  /**
   * Foto memang OPSIONAL di hampir semua dokumen, jadi field yang tak ada bukan keadaan
   * luar biasa — dan peringkas yang melempar di sini akan menjatuhkan seluruh antrean.
   */
  it.each([{}, { photoUrls: null }, { photoUrls: [] }, { foc: null }])(
    "payload tanpa foto menghasilkan daftar kosong (%j)",
    (payload) => {
      expect(collectPhotoValues("CHECKOUT", payload)).toEqual([]);
    },
  );

  it("entity yang tak punya foto menghasilkan daftar kosong", () => {
    expect(collectPhotoValues("QUOTATION", { items: [] })).toEqual([]);
  });

  it("menukar URI dengan URL hasil unggah", () => {
    const payload = { photoUrls: ["file:///a.jpg"] };
    const hasil = replacePhotoValues("ACTIVITY", payload, {
      "file:///a.jpg": "http://minio/anekasnack/activity/t/2026-08-21/a.jpg",
    });
    expect(hasil).toEqual({
      photoUrls: ["http://minio/anekasnack/activity/t/2026-08-21/a.jpg"],
    });
  });

  it("menukar di jalur bersarang tanpa membuang field tetangganya", () => {
    const payload = { context: "ACTIVITY", activityId: "a1", foc: { reason: "SAMPLE", photoUrls: ["file:///f.jpg"] } };
    expect(replacePhotoValues("CHECKOUT", payload, { "file:///f.jpg": "http://x/f.jpg" })).toEqual({
      context: "ACTIVITY",
      activityId: "a1",
      foc: { reason: "SAMPLE", photoUrls: ["http://x/f.jpg"] },
    });
  });

  it("payload asal TIDAK ikut berubah", () => {
    const payload = { photoUrls: ["file:///a.jpg"] };
    replacePhotoValues("ACTIVITY", payload, { "file:///a.jpg": "http://x/a.jpg" });
    expect(payload.photoUrls).toEqual(["file:///a.jpg"]);
  });

  /**
   * Percobaan KEDUA membawa payload yang sebagian URI-nya sudah tertukar di percobaan
   * pertama. Nilai yang tak ada di peta harus dibiarkan apa adanya — kalau tidak, foto yang
   * sudah berhasil diunggah akan hilang dari dokumen justru saat pengiriman ulang.
   */
  it("nilai di luar peta dibiarkan — percobaan ulang tak boleh menghapus URL yang sudah jadi", () => {
    const payload = { photoUrls: ["http://x/sudah.jpg", "file:///belum.jpg"] };
    expect(
      replacePhotoValues("ACTIVITY", payload, { "file:///belum.jpg": "http://x/belum.jpg" }),
    ).toEqual({ photoUrls: ["http://x/sudah.jpg", "http://x/belum.jpg"] });
  });
});

/**
 * Payload check-in (§7.1, 21 Agu 2026) — melunasi bagian pertama TECH_DEBT T-2.
 *
 * Divalidasi SEBELUM entri masuk outbox: begitu tersimpan, satu-satunya yang menemukan
 * cacatnya adalah server, lima percobaan kemudian, saat sales sudah pindah outlet.
 */
describe("payload check-in (§7.1)", () => {
  const payload = {
    id: "3b7e4a11-0000-4000-8000-000000000001",
    tripId: "3b7e4a11-0000-4000-8000-000000000002",
    kind: "OUTLET_VISIT" as const,
    outletId: "3b7e4a11-0000-4000-8000-000000000003",
    serviceType: "NORMAL" as const,
    checkInLat: 5.5483,
    checkInLng: 95.3238,
    checkInAt: "2026-08-21T09:00:00.000Z",
    notes: null,
    photoUrls: [],
    createdTz: "Asia/Jakarta",
  };

  it("payload lengkap diterima", () => {
    expect(checkInPayloadSchema.safeParse(payload).success).toBe(true);
  });

  /**
   * Walk-in (26 Agu 2026): kunjungan yang SAH tanpa outlet — penjualan di depan van.
   *
   * Silang-validasinya ditegakkan DI SINI, bukan hanya di server, sebab payload ini
   * divalidasi sebelum masuk antrean. Yang dijaga bukan kelalaian yang jarang: `outletId`
   * pada rantai kunjungan datang dari parameter URL, dan parameter URL yang tertinggal
   * adalah kegagalan yang memang terjadi di expo-router.
   */
  it("walk-in diterima TANPA outlet", () => {
    const { outletId: _dibuang, ...walkIn } = payload;
    expect(checkInPayloadSchema.safeParse({ ...walkIn, kind: "WALK_IN" }).success).toBe(true);
    expect(
      checkInPayloadSchema.safeParse({ ...walkIn, kind: "WALK_IN", outletId: null }).success,
    ).toBe(true);
  });

  it("walk-in yang MENYEBUT outlet ditolak", () => {
    expect(checkInPayloadSchema.safeParse({ ...payload, kind: "WALK_IN" }).success).toBe(false);
  });

  /**
   * Kebalikannya, dan inilah yang benar-benar melindungi: tanpa pagar ini kunjungan outlet
   * yang kehilangan `outletId` akan mengantre sebagai penjualan di van — dokumennya sah,
   * tak ada layar yang terlihat salah, dan kunjungan itu lenyap dari cacah "outlet
   * dikunjungi" yang menghitung `DISTINCT outlet_id`.
   */
  it("kunjungan outlet TANPA outlet ditolak", () => {
    const { outletId: _dibuang, ...tanpa } = payload;
    expect(checkInPayloadSchema.safeParse(tanpa).success).toBe(false);
  });

  it("kind di luar katalog ditolak", () => {
    expect(checkInPayloadSchema.safeParse({ ...payload, kind: "VISIT" }).success).toBe(false);
  });

  /**
   * `id` dibuat KLIEN (keputusan 21 Agu 2026) — tanpa itu quotation, checkout, swap, dan
   * foto mustahil diantrekan offline, sebab semuanya menunjuk `activityId`.
   */
  it("id WAJIB dan berbentuk UUID", () => {
    const { id: _dibuang, ...tanpa } = payload;
    expect(checkInPayloadSchema.safeParse(tanpa).success).toBe(false);
    expect(checkInPayloadSchema.safeParse({ ...payload, id: "act-1" }).success).toBe(false);
  });

  /**
   * GPS boleh gagal mengunci (R-06) — mewajibkannya menghalangi kunjungan di tempat
   * bersinyal buruk, persis tempat yang paling sering didatangi.
   */
  it("koordinat boleh null", () => {
    expect(
      checkInPayloadSchema.safeParse({ ...payload, checkInLat: null, checkInLng: null }).success,
    ).toBe(true);
  });

  it("hasil kunjungan di luar katalog ditolak", () => {
    expect(checkInPayloadSchema.safeParse({ ...payload, serviceType: "OPEN" }).success).toBe(
      false,
    );
  });

  /** Foto opsional (revisi FR-ACT-01b) — kunjungan tanpa bukti visual tetap sah dicatat. */
  it("photoUrls boleh kosong maupun absen", () => {
    const { photoUrls: _dibuang, ...tanpa } = payload;
    expect(checkInPayloadSchema.safeParse(tanpa).success).toBe(true);
  });

  /**
   * Yang dijaga di sisi klien hanya KEHADIRANNYA; sah-tidaknya sebagai id IANA diperiksa
   * server (`@ValidTimeZone`). Nilainya selalu datang dari `ClockPort.timeZone()`, jadi
   * yang realistis terjadi di sini adalah field yang lupa diisi — bukan zona karangan.
   */
  it("createdTz wajib ada", () => {
    expect(checkInPayloadSchema.safeParse({ ...payload, createdTz: "" }).success).toBe(false);
    const { createdTz: _dibuang, ...tanpa } = payload;
    expect(checkInPayloadSchema.safeParse(tanpa).success).toBe(false);
  });

  /** Foto susulan: id activity ada di URL, jadi payload-nya hanya membawa fotonya. */
  it("payload foto susulan menolak daftar kosong", () => {
    expect(activityPhotosPayloadSchema.safeParse({ photoUrls: [] }).success).toBe(false);
    expect(
      activityPhotosPayloadSchema.safeParse({
        photoUrls: ["http://x/activity/t/2026-08-21/a.jpg"],
        caption: "Etalase depan",
      }).success,
    ).toBe(true);
  });

  /**
   * Pembatalan kunjungan (§7.4, UC-S-08). Id activity ada di URL, jadi payload-nya hanya
   * membawa alasannya — dan alasan itu WAJIB: backend menjaganya `@NotBlank`, sehingga tanpa
   * pagar di sini penolakannya tiba setelah sales menyangka kunjungannya sudah batal.
   */
  it("payload pembatalan kunjungan mewajibkan alasan yang berisi", () => {
    expect(cancelActivityPayloadSchema.safeParse({ reason: "Salah pilih outlet" }).success).toBe(
      true,
    );
    expect(cancelActivityPayloadSchema.safeParse({ reason: "" }).success).toBe(false);
    // Spasi belaka ditolak juga — ia lolos `min(1)` yang polos sementara maknanya sama saja
    // dengan kosong, dan `@NotBlank` di server memang menolaknya.
    expect(cancelActivityPayloadSchema.safeParse({ reason: "   " }).success).toBe(false);
    expect(cancelActivityPayloadSchema.safeParse({}).success).toBe(false);
    expect(
      cancelActivityPayloadSchema.safeParse({ reason: "x".repeat(501) }).success,
    ).toBe(false);
  });

  /** Jawaban pembatalan: statusnya SELALU CANCELED, dan klien tak boleh mengarangnya sendiri. */
  it("respons pembatalan kunjungan menolak status selain CANCELED", () => {
    const ok = {
      id: "0b8f4a52-6c1e-4f3b-9d21-7a5e8c0f1234",
      status: "CANCELED",
      canceledAt: "2026-09-01T08:15:00",
    };
    expect(cancelActivityResponseSchema.safeParse(ok).success).toBe(true);
    expect(cancelActivityResponseSchema.safeParse({ ...ok, status: "COMPLETED" }).success).toBe(
      false,
    );
    expect(cancelActivityResponseSchema.safeParse({ ...ok, canceledAt: "" }).success).toBe(false);
    expect(cancelActivityResponseSchema.safeParse({ ...ok, id: "act-1" }).success).toBe(false);
  });
});


/**
 * Payload penjualan di dalam kunjungan (§8.1 & §9.1, 21 Agu 2026).
 *
 * Keduanya divalidasi SEBELUM masuk antrean. Bedanya dengan dokumen lapangan lain: kesalahan
 * di sini menggerakkan STOK sekaligus menerbitkan TAGIHAN, dan yang menanggung angkanya
 * adalah pemilik toko yang tidak melihat layarnya.
 */
describe("payload stock in slip (§8.1)", () => {
  const payload = {
    id: "3b7e4a11-0000-4000-8000-000000000010",
    invoiceId: "3b7e4a11-0000-4000-8000-000000000011",
    activityId: "3b7e4a11-0000-4000-8000-000000000001",
    outletId: "3b7e4a11-0000-4000-8000-000000000003",
    tripId: "3b7e4a11-0000-4000-8000-000000000002",
    items: [
      {
        productId: "3b7e4a11-0000-4000-8000-000000000020",
        qty: 12,
        unitPrice: 12_000,
      },
    ],
    confirmWithInvoice: false,
    notes: null,
    createdTz: "Asia/Jakarta",
  };

  it("payload konsinyasi yang lengkap diterima", () => {
    expect(createQuotationPayloadSchema.safeParse(payload).success).toBe(true);
  });

  /** Slip tanpa barang tidak memindahkan apa pun — yang mengirimnya adalah bug layar. */
  it("items kosong ditolak", () => {
    expect(createQuotationPayloadSchema.safeParse({ ...payload, items: [] }).success).toBe(false);
  });

  it("qty nol maupun minus ditolak", () => {
    for (const qty of [0, -1]) {
      const items = [{ ...payload.items[0]!, qty }];
      expect(createQuotationPayloadSchema.safeParse({ ...payload, items }).success).toBe(false);
    }
  });

  /**
   * Harga NOL sah — barang promo dijual seharga nol tetap penjualan, bukan FOC. Yang tidak
   * pernah sah adalah harga minus.
   */
  it("harga nol diterima, harga minus ditolak", () => {
    const nol = [{ ...payload.items[0]!, unitPrice: 0 }];
    expect(createQuotationPayloadSchema.safeParse({ ...payload, items: nol }).success).toBe(true);
    const minus = [{ ...payload.items[0]!, unitPrice: -1 }];
    expect(createQuotationPayloadSchema.safeParse({ ...payload, items: minus }).success).toBe(
      false,
    );
  });

  /**
   * `activityId` WAJIB di jalur ini: slip tanpa kunjungan tak bisa ditelusuri ke kedatangan
   * siapa pun — termasuk walk-in, yang sejak 26 Agu 2026 punya kunjungannya sendiri.
   */
  it("activityId wajib", () => {
    const { activityId: _dibuang, ...tanpa } = payload;
    expect(createQuotationPayloadSchema.safeParse(tanpa).success).toBe(false);
  });

  /** Direct sale membawa id invoicenya sendiri (§3.1a) supaya bisa ditunjuk kuitansi offline. */
  it("invoiceId boleh absen pada konsinyasi", () => {
    const { invoiceId: _dibuang, ...tanpa } = payload;
    expect(createQuotationPayloadSchema.safeParse(tanpa).success).toBe(true);
  });

  /**
   * Slip WALK-IN (26 Agu 2026): tanpa outlet, dan WAJIB langsung ditagihkan.
   *
   * Konsinyasi walk-in berarti barang ditinggal untuk dihitung pada kunjungan berikutnya
   * kepada orang yang tidak akan dikunjungi lagi — barangnya keluar van menuju ketiadaan
   * tanpa satu pun dokumen yang kelak menagih atau mengembalikannya.
   */
  it("slip walk-in diterima tanpa outlet bila langsung ditagihkan", () => {
    const { outletId: _dibuang, ...walkIn } = payload;
    expect(
      createQuotationPayloadSchema.safeParse({
        ...walkIn,
        confirmWithInvoice: true,
        customerName: "Ibu Sari",
        customerPhone: "+628111222333",
      }).success,
    ).toBe(true);
  });

  it("slip walk-in yang dikirim sebagai konsinyasi ditolak", () => {
    const { outletId: _dibuang, ...walkIn } = payload;
    expect(
      createQuotationPayloadSchema.safeParse({ ...walkIn, confirmWithInvoice: false }).success,
    ).toBe(false);
  });

  /** Slip OUTLET konsinyasi tetap sah — pagar di atas hanya berlaku saat outletnya kosong. */
  it("slip outlet tetap boleh konsinyasi", () => {
    expect(
      createQuotationPayloadSchema.safeParse({ ...payload, confirmWithInvoice: false }).success,
    ).toBe(true);
  });
});

describe("payload balance stock (§9.1)", () => {
  const payload = {
    activityId: "3b7e4a11-0000-4000-8000-000000000001",
    quotationId: "3b7e4a11-0000-4000-8000-000000000010",
    returnItems: [
      {
        productId: "3b7e4a11-0000-4000-8000-000000000020",
        qtyGood: 10,
        qtyObbf: 2,
        qtySpoiled: 0,
      },
    ],
    notes: null,
  };

  it("payload yang lengkap diterima", () => {
    expect(balanceStockPayloadSchema.safeParse(payload).success).toBe(true);
  });

  /**
   * `invoiceId` dari KLIEN — tanpa itu tagihan hasil balance baru bisa ditunjuk setelah
   * server menjawab, dan kuitansi atas outlet yang membayar di tempat mustahil diantrekan
   * selagi sales offline. Alasan yang sama sudah berlaku untuk slip direct sale.
   */
  it("menerima invoiceId dari klien", () => {
    const hasil = balanceStockPayloadSchema.safeParse({
      ...payload,
      invoiceId: "3b7e4a11-0000-4000-8000-000000000099",
    });
    expect(hasil.success).toBe(true);
  });

  /**
   * Boleh absen: slip DIRECT SALE tidak menerbitkan invoice saat di-balance — invoicenya
   * sudah terbit ketika slip dibuat. Yang memutuskan terbit atau tidak adalah STATUS slip
   * di server, bukan ada-tidaknya field ini.
   */
  it("invoiceId boleh absen maupun null", () => {
    expect(balanceStockPayloadSchema.safeParse(payload).success).toBe(true);
    expect(balanceStockPayloadSchema.safeParse({ ...payload, invoiceId: null }).success).toBe(true);
  });

  it("invoiceId yang bukan UUID ditolak", () => {
    expect(balanceStockPayloadSchema.safeParse({ ...payload, invoiceId: "IN-0826-1" }).success).toBe(
      false,
    );
  });

  /**
   * Ketiga qty WAJIB ada, termasuk yang nol. Nol yang tertulis berarti "sudah dihitung dan
   * memang tidak ada"; field yang absen berarti tidak ada yang pernah menghitungnya — dan
   * server memperlakukan yang tak dihitung sebagai LAKU, yakni ditagihkan.
   */
  it.each(["qtyGood", "qtyObbf", "qtySpoiled"] as const)("%s wajib disebut", (field) => {
    const { [field]: _dibuang, ...baris } = { ...payload.returnItems[0]! };
    expect(balanceStockPayloadSchema.safeParse({ ...payload, returnItems: [baris] }).success).toBe(
      false,
    );
  });

  it("qty minus ditolak", () => {
    const items = [{ ...payload.returnItems[0]!, qtyGood: -1 }];
    expect(balanceStockPayloadSchema.safeParse({ ...payload, returnItems: items }).success).toBe(
      false,
    );
  });

  /** Seluruh baris nol SAH: titipan yang habis terjual tetap harus ditutup dokumennya. */
  it("seluruh qty nol diterima", () => {
    const items = [{ ...payload.returnItems[0]!, qtyGood: 0, qtyObbf: 0, qtySpoiled: 0 }];
    expect(balanceStockPayloadSchema.safeParse({ ...payload, returnItems: items }).success).toBe(
      true,
    );
  });

  it("returnItems kosong ditolak", () => {
    expect(balanceStockPayloadSchema.safeParse({ ...payload, returnItems: [] }).success).toBe(
      false,
    );
  });

  /**
   * TIDAK membawa `createdTz`, dan itu satu-satunya payload mutasi yang begitu — bukan
   * kelalaian. Balance stock tidak menerbitkan zona baru: invoice dan mutasi stok yang
   * lahir darinya MEWARISI zona slip yang ditutupnya, sebab keduanya bercerita tentang
   * barang yang dititipkan di hari itu, bukan tentang hari perhitungannya.
   */
  it("tanpa createdTz — zona diwarisi dari slipnya", () => {
    expect(balanceStockPayloadSchema.safeParse(payload).success).toBe(true);
    expect("createdTz" in balanceStockPayloadSchema.shape).toBe(false);
  });
});

describe("outbox balance stock (§15.3)", () => {
  it("BALANCE_STOCK diterima enum outbox", () => {
    expect(outboxEntitySchema.safeParse("BALANCE_STOCK").success).toBe(true);
  });

  /**
   * Dua alasan yang saling menguatkan, dan yang kedua yang menentukan. (a) Ia menunjuk
   * `activityId`, jadi harus menyusul induknya. (b) Server menolak slip baru selama slip
   * lama belum di-balance (J10) — dikirim terbalik, stock in slip yang SAH di lapangan
   * ditolak 422 hanya karena balance-nya masih mengantre di belakangnya.
   */
  it("dikirim SESUDAH ACTIVITY dan SEBELUM QUOTATION", () => {
    const urutan = OUTBOX_PUSH_ORDER;
    expect(urutan.indexOf("BALANCE_STOCK")).toBeGreaterThan(urutan.indexOf("ACTIVITY"));
    expect(urutan.indexOf("BALANCE_STOCK")).toBeLessThan(urutan.indexOf("QUOTATION"));
  });

  /**
   * Foto balance OPSIONAL (24 Agu 2026) — terdaftar di peta, jenisnya sendiri.
   *
   * Opsional berarti `collectPhotoValues` menjawab daftar KOSONG untuk balance tanpa foto,
   * bukan melempar: itulah yang membuat pendaftaran ini tidak merugikan jalur yang memang
   * tak pernah memotret apa pun.
   */
  it("terdaftar di peta foto sebagai jenis BALANCE", () => {
    expect(OUTBOX_PHOTO_FIELDS.BALANCE_STOCK).toEqual({
      kind: "BALANCE",
      paths: ["photoUrls"],
    });
    expect(collectPhotoValues("BALANCE_STOCK", { returnItems: [] })).toEqual([]);
  });
});

/**
 * `POST /swaps` (§11.5) — tukar barang yang SUDAH TERTAGIH, 29 Agu 2026.
 *
 * Dua sumbernya: retur penjualan langsung, dan kelebihan retur konsinyasi yang ditolak
 * `RETURN_EXCEEDS_QUOTATION` oleh balance stock (J16). Keduanya barang yang uangnya sudah
 * masuk — dan karena itu tak ada satu pun angka rupiah di payload ini.
 */
describe("payload tukar barang (§11.5)", () => {
  const payload = {
    id: "c1000000-0000-4000-8000-000000000001",
    activityId: "c1000000-0000-4000-8000-000000000002",
    quotationId: "c1000000-0000-4000-8000-000000000003",
    notes: "Tukar 4 pcs rusak",
    items: [
      {
        productId: "c1000000-0000-4000-8000-000000000004",
        qty: 4,
        returnedCondition: "SPOILED",
      },
    ],
    photoUrls: ["file:///data/photos/rusak.jpg"],
    createdTz: "Asia/Jakarta",
  };

  it("payload lengkap diterima", () => {
    expect(swapPayloadSchema.safeParse(payload).success).toBe(true);
  });

  /**
   * Id dari KLIEN (J8) dan WAJIB — berbeda dari sisi server yang membolehkannya null untuk
   * pemanggil online. Yang mengantre di perangkat selalu punya namanya sendiri; entri yang
   * menunggu jawaban server tak bisa ditunjuk siapa pun selagi mengantre.
   */
  it("menuntut id, activityId, dan quotationId berupa UUID", () => {
    for (const field of ["id", "activityId", "quotationId"] as const) {
      expect(swapPayloadSchema.safeParse({ ...payload, [field]: undefined }).success, field).toBe(
        false,
      );
      expect(swapPayloadSchema.safeParse({ ...payload, [field]: "bukan-uuid" }).success, field).toBe(
        false,
      );
    }
  });

  /**
   * <b>Foto WAJIB minimal satu</b> — satu-satunya payload lapangan yang begitu selain FOC
   * berisi barang. Swap tidak menyentuh uang sama sekali, jadi tak ada satu pun angka yang
   * bisa membantahnya kelak; fotonya adalah satu-satunya bukti bahwa barangnya memang ada.
   */
  it("menolak payload tanpa foto", () => {
    expect(swapPayloadSchema.safeParse({ ...payload, photoUrls: [] }).success).toBe(false);
    expect(swapPayloadSchema.safeParse({ ...payload, photoUrls: undefined }).success).toBe(false);
  });

  it("menolak swap tanpa satu pun barang", () => {
    expect(swapPayloadSchema.safeParse({ ...payload, items: [] }).success).toBe(false);
  });

  it("menolak qty nol maupun negatif — baris tanpa barang bukan baris", () => {
    for (const qty of [0, -1]) {
      const items = [{ ...payload.items[0], qty }];
      expect(swapPayloadSchema.safeParse({ ...payload, items }).success, String(qty)).toBe(false);
    }
  });

  /**
   * Kondisi barang yang MASUK van; yang keluar selalu `GOOD` (J14) dan karena itu tidak
   * punya field sendiri. Nilai di luar katalog ditolak: kondisi yang salah ketik akan
   * mengembalikan barang rusak ke stok jualan.
   */
  it("menuntut returnedCondition dari katalog kondisi", () => {
    for (const condition of ["GOOD", "OBBF", "SPOILED"]) {
      const items = [{ ...payload.items[0], returnedCondition: condition }];
      expect(swapPayloadSchema.safeParse({ ...payload, items }).success, condition).toBe(true);
    }
    const items = [{ ...payload.items[0], returnedCondition: "RUSAK" }];
    expect(swapPayloadSchema.safeParse({ ...payload, items }).success).toBe(false);
  });

  /**
   * MEMBAWA `createdTz`, berbeda dari balance stock. Swap tidak menutup dokumen mana pun:
   * ia peristiwa hari ini, dan movement yang lahir darinya mewarisi zonanya — bukan zona
   * slip yang barangnya berasal dari bulan lalu.
   */
  it("membawa createdTz dan menolak zona yang tak dikenal", () => {
    expect("createdTz" in swapPayloadSchema.shape).toBe(true);
    expect(swapPayloadSchema.safeParse({ ...payload, createdTz: "" }).success).toBe(false);
  });

  it("notes boleh kosong — penukaran tak selalu perlu diterangkan", () => {
    expect(swapPayloadSchema.safeParse({ ...payload, notes: null }).success).toBe(true);
  });
});

describe("outbox tukar barang (§15.3)", () => {
  it("SWAP diterima enum outbox", () => {
    expect(outboxEntitySchema.safeParse("SWAP").success).toBe(true);
  });

  /**
   * SESUDAH `BALANCE_STOCK` dan SEBELUM `QUOTATION` (keputusan pemilik proyek, 29 Agu 2026).
   *
   * Alasannya aliran stok, bukan urutan langkah di lapangan: swap MENGEMBALIKAN barang ke
   * van, jadi slip yang mengantre di belakangnya punya stok lebih banyak untuk dipakai.
   * Dikirim sesudah slip, van bisa kehabisan dan yang ditolak `STOCK_INSUFFICIENT` justru
   * dokumen yang menagih.
   */
  it("dikirim SESUDAH BALANCE_STOCK dan SEBELUM QUOTATION", () => {
    const urutan = OUTBOX_PUSH_ORDER;
    expect(urutan.indexOf("SWAP")).toBeGreaterThan(urutan.indexOf("BALANCE_STOCK"));
    expect(urutan.indexOf("SWAP")).toBeLessThan(urutan.indexOf("QUOTATION"));
  });

  /** Ia menunjuk `activityId`, jadi tak boleh mendahului kunjungannya — 404 permanen. */
  it("dikirim SESUDAH ACTIVITY", () => {
    expect(OUTBOX_PUSH_ORDER.indexOf("SWAP")).toBeGreaterThan(
      OUTBOX_PUSH_ORDER.indexOf("ACTIVITY"),
    );
  });

  it("terdaftar di peta foto sebagai jenis SWAP", () => {
    expect(OUTBOX_PHOTO_FIELDS.SWAP).toEqual({ kind: "SWAP", paths: ["photoUrls"] });
  });
});

/**
 * `POST /receipts` (§8.5) — kuitansi LAPANGAN, 24 Agu 2026.
 *
 * Golden fixture-nya sengaja pembayaran CAMPURAN atas DUA tagihan: itu bentuk yang paling
 * banyak aturannya sekaligus, dan bentuk yang benar-benar terjadi di lapangan — outlet
 * membayar sebagian tunai, sisanya transfer, menutup tagihan bulan lalu lebih dulu.
 */
describe("payload kuitansi lapangan (§8.5)", () => {
  const payload = {
    id: "b1000000-0000-4000-8000-000000000001",
    activityId: "b1000000-0000-4000-8000-000000000002",
    outletId: "b1000000-0000-4000-8000-000000000003",
    tripId: "b1000000-0000-4000-8000-000000000004",
    selectedInvoiceIds: [
      "b1000000-0000-4000-8000-000000000005",
      "b1000000-0000-4000-8000-000000000006",
    ],
    cashAmount: 200_000,
    transferAmount: 50_000,
    transferRef: "BCA-20260824-12345",
    notes: "Bayar 2 invoice sekaligus",
    evidenceUrls: ["file:///data/photos/bukti.jpg"],
    createdTz: "Asia/Jakarta",
  };

  it("payload campuran lengkap diterima", () => {
    const parsed = createReceiptPayloadSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
  });

  /**
   * `id` WAJIB, berbeda dari `receiptCreateSchema` lama. Tanpa id dari klien, kuitansi yang
   * dicatat tanpa sinyal tak punya baris yang bisa ditimpa jawaban server — yang lahir
   * kemudian adalah baris KEDUA untuk uang yang sama.
   */
  it("tanpa id ditolak", () => {
    const { id: _id, ...tanpaId } = payload;
    expect(createReceiptPayloadSchema.safeParse(tanpaId).success).toBe(false);
  });

  /**
   * `tripId` WAJIB. Permintaan sales yang kehilangannya tidak boleh diam-diam berubah jadi
   * kuitansi kantor — uangnya akan hilang dari rekonsiliasi setoran trip.
   */
  it("tanpa tripId ditolak", () => {
    const { tripId: _tripId, ...tanpaTrip } = payload;
    expect(createReceiptPayloadSchema.safeParse(tanpaTrip).success).toBe(false);
  });

  /**
   * `activityId` OPSIONAL — pembayaran punya dua pintu (J12), dan yang lewat menu di luar
   * kunjungan memang tak menempel pada kunjungan mana pun.
   */
  it("tanpa activityId diterima", () => {
    const { activityId: _activityId, ...tanpaKunjungan } = payload;
    expect(createReceiptPayloadSchema.safeParse(tanpaKunjungan).success).toBe(true);
  });

  /**
   * Kuitansi WALK-IN (26 Agu 2026): tanpa outlet, sebab tagihan walk-in ber-`outletId` null.
   *
   * Kunjungannya jadi WAJIB di sana — dan itu bukan simetri: seluruh tagihan walk-in
   * ber-`outletId` null, jadi tanpa `activityId` tak ada sisi kedua yang bisa menautkan uang
   * ini ke penjualan yang benar.
   */
  it("kuitansi walk-in diterima tanpa outlet bila menyebut kunjungannya", () => {
    const { outletId: _dibuang, ...walkIn } = payload;
    expect(createReceiptPayloadSchema.safeParse(walkIn).success).toBe(true);
  });

  it("tanpa outlet DAN tanpa kunjungan ditolak", () => {
    const { outletId: _outlet, activityId: _activity, ...yatim } = payload;
    expect(createReceiptPayloadSchema.safeParse(yatim).success).toBe(false);
  });

  it("selectedInvoiceIds kosong ditolak", () => {
    expect(
      createReceiptPayloadSchema.safeParse({ ...payload, selectedInvoiceIds: [] }).success,
    ).toBe(false);
  });

  it("total nol ditolak", () => {
    expect(
      createReceiptPayloadSchema.safeParse({ ...payload, cashAmount: 0, transferAmount: 0 })
        .success,
    ).toBe(false);
  });

  it("nominal minus ditolak", () => {
    expect(createReceiptPayloadSchema.safeParse({ ...payload, cashAmount: -1 }).success).toBe(
      false,
    );
  });

  /** Tunai murni tidak menuntut ref maupun foto — tak ada yang bisa difoto. */
  it("tunai murni tanpa ref & tanpa foto diterima", () => {
    const tunai = {
      ...payload,
      cashAmount: 250_000,
      transferAmount: 0,
      transferRef: null,
      evidenceUrls: [],
    };
    expect(createReceiptPayloadSchema.safeParse(tunai).success).toBe(true);
  });

  it("transfer tanpa transferRef ditolak", () => {
    expect(
      createReceiptPayloadSchema.safeParse({ ...payload, transferRef: "   " }).success,
    ).toBe(false);
  });

  /**
   * Transfer WAJIB berfoto (D5), dan pagarnya berdiri di klien — bukan hanya di server.
   * Uang lapangan berpindah tangan tanpa saksi; `transferRef` saja adalah angka yang
   * diketik sendiri oleh orang yang menerima uangnya.
   */
  it("transfer tanpa bukti foto ditolak", () => {
    expect(
      createReceiptPayloadSchema.safeParse({ ...payload, evidenceUrls: [] }).success,
    ).toBe(false);
  });

  /**
   * URI LOKAL diterima saat mengantre — mesin sinkron yang menukarnya dengan URL hasil
   * presign sebelum dokumennya dikirim (§17.3). Skema yang menuntut `url()` di sini akan
   * menolak justru payload yang lahir di daerah tanpa sinyal.
   */
  it("uri lokal diterima sebagai bukti", () => {
    const parsed = createReceiptPayloadSchema.safeParse(payload);
    expect(parsed.success && parsed.data.evidenceUrls?.[0]).toBe("file:///data/photos/bukti.jpg");
  });

  /**
   * `createdTz` WAJIB dan tak boleh kosong. Kesahihan id IANA-nya sendiri ditegakkan SERVER
   * (`@ValidTimeZone`), bukan di sini — daftar zona di perangkat berbeda-beda menurut versi
   * sistemnya, dan skema klien yang menolak zona yang tak dikenalinya akan memblokir
   * pencatatan di ponsel yang justru sedang dipakai bekerja.
   */
  it("createdTz wajib dan tak boleh kosong", () => {
    const { createdTz: _createdTz, ...tanpaZona } = payload;
    expect(createReceiptPayloadSchema.safeParse(tanpaZona).success).toBe(false);
    expect(createReceiptPayloadSchema.safeParse({ ...payload, createdTz: "" }).success).toBe(
      false,
    );
  });
});

describe("outbox kuitansi lapangan (§15.3)", () => {
  /**
   * Kuitansi menunjuk `selectedInvoiceIds` yang lahir dari slip/balance di antrean yang
   * sama, jadi ia harus menyusul keduanya. Dikirim mendahului, ia menunjuk tagihan yang
   * belum ada di server — 404 permanen, bukan gangguan yang membaik bila diulang.
   */
  it("dikirim SESUDAH BALANCE_STOCK dan QUOTATION", () => {
    const urutan = OUTBOX_PUSH_ORDER;
    expect(urutan.indexOf("RECEIPT")).toBeGreaterThan(urutan.indexOf("QUOTATION"));
    expect(urutan.indexOf("RECEIPT")).toBeGreaterThan(urutan.indexOf("BALANCE_STOCK"));
  });

  it("bukti transfer terdaftar di peta foto sebagai jenis RECEIPT", () => {
    expect(OUTBOX_PHOTO_FIELDS.RECEIPT).toEqual({ kind: "RECEIPT", paths: ["evidenceUrls"] });
  });

  it("collectPhotoValues membaca evidenceUrls", () => {
    expect(collectPhotoValues("RECEIPT", { evidenceUrls: ["file:///a.jpg"] })).toEqual([
      "file:///a.jpg",
    ]);
  });
});

/**
 * `POST /checkout` (§10.A.1) — langkah TERAKHIR kunjungan, 24 Agu 2026.
 *
 * Golden fixture-nya sengaja checkout BER-FOC: itu bentuk yang paling banyak aturannya
 * sekaligus. Bentuk yang paling LAZIM justru yang tanpa FOC, dan ia diuji terpisah di bawah
 * — sebab yang mudah salah bukan kehadiran FOC melainkan ketiadaannya.
 */
/**
 * `GET /balance-stock` (§9.1a) — sisi BACA retur barang, dipakai kartu "Retur barang" di
 * halaman detail kunjungan owner (25 Agu 2026).
 *
 * Golden fixture-nya sengaja memuat baris `0/0/0` DAN baris ber-kondisi campuran: keduanya
 * bentuk yang benar-benar terjadi, dan yang pertama justru yang paling mudah tersaring oleh
 * skema yang menuntut angka positif.
 */
describe("balanceStockDocumentSchema (§9.1a)", () => {
  const doc = {
    activityId: "8a1f6f5e-3c2d-4b1a-9e8d-7c6b5a4f3e2d",
    quotationId: "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
    activityStockReturnIds: ["1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9"],
    notes: "Dua kardus disimpan di gudang belakang",
    createdAt: "2026-08-24T07:00:00",
    createdTz: "Asia/Jakarta",
    returnItems: [
      {
        productId: "1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9",
        productName: "Karak Kaliang 100g",
        qtyGood: 10,
        qtyObbf: 2,
        qtySpoiled: 0,
      },
    ],
    photoUrls: [],
  };

  it("golden fixture diterima utuh", () => {
    expect(balanceStockDocumentSchema.safeParse(doc).success).toBe(true);
  });

  /**
   * Baris "sudah dihitung, ternyata habis" — pernyataan, bukan kelalaian. Skema yang
   * menolaknya akan membuang dokumen yang justru paling lazim: seluruh titipan laku.
   */
  it("baris 0/0/0 diterima; yang minus ditolak", () => {
    const habis = { ...doc.returnItems[0]!, qtyGood: 0, qtyObbf: 0, qtySpoiled: 0 };
    expect(
      balanceStockDocumentSchema.safeParse({ ...doc, returnItems: [habis] }).success,
    ).toBe(true);
    expect(
      balanceStockDocumentSchema.safeParse({
        ...doc,
        returnItems: [{ ...habis, qtyGood: -1 }],
      }).success,
    ).toBe(false);
  });

  /** Produk yang sudah dihapus kehilangan NAMANYA, bukan barisnya. */
  it("productName null diterima", () => {
    const anonim = { ...doc.returnItems[0]!, productName: null };
    expect(
      balanceStockDocumentSchema.safeParse({ ...doc, returnItems: [anonim] }).success,
    ).toBe(true);
  });

  /**
   * `quotationId` null hanya mungkin dari data lama atau sisipan manual — satu-satunya
   * penulis tabelnya selalu mengisinya. Tetap DITERIMA: baris yang hilang dari layar terbaca
   * sebagai dokumen yang tak pernah ada.
   */
  it("tanpa quotationId diterima", () => {
    expect(balanceStockDocumentSchema.safeParse({ ...doc, quotationId: null }).success).toBe(
      true,
    );
  });

  /** Dokumen yang terbit SEBELUM foto ada memang tak membawa `photoUrls` sama sekali. */
  it("tanpa photoUrls diterima", () => {
    const { photoUrls: _photoUrls, ...tanpaFoto } = doc;
    expect(balanceStockDocumentSchema.safeParse(tanpaFoto).success).toBe(true);
  });
});

describe("checkoutPayloadSchema (§10.A.1)", () => {
  const payload = {
    activityId: "8a1f6f5e-3c2d-4b1a-9e8d-7c6b5a4f3e2d",
    foc: {
      id: "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
      items: [{ productId: "1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9", qty: 2 }],
      reason: "SAMPLE" as const,
      notes: "Contoh produk baru untuk dipajang",
      photoUrls: ["file:///data/photos/foc.jpg"],
      createdTz: "Asia/Jakarta",
    },
  };

  it("golden fixture diterima utuh", () => {
    const parsed = checkoutPayloadSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
  });

  /**
   * <b>Bentuk yang paling lazim, dan yang paling mudah dirusak skema.</b> Checkout tanpa FOC
   * tidak melahirkan dokumen apa pun — yang terjadi hanya kunjungan berpindah status. Skema
   * yang mewajibkan `foc` akan menutup satu-satunya jalan menutup kunjungan.
   */
  it("tanpa FOC diterima — kunjungan tetap bisa ditutup", () => {
    expect(checkoutPayloadSchema.safeParse({ activityId: payload.activityId }).success).toBe(true);
    expect(
      checkoutPayloadSchema.safeParse({ activityId: payload.activityId, foc: null }).success,
    ).toBe(true);
  });

  /**
   * `activityId` WAJIB — satu-satunya pengenal sejak `context` dicabut (26 Agu 2026).
   *
   * Yang dijaga bukan kerapian: dulu checkout yang kehilangan pengenalnya bisa terbaca
   * sebagai checkout walk-in — barang gratisnya tercatat tanpa outlet, dan kunjungannya tak
   * pernah tertutup. Sekarang bentuk itu mustahil, sebab tak ada lagi bentuk kedua.
   */
  it("tanpa activityId ditolak", () => {
    expect(checkoutPayloadSchema.safeParse({}).success).toBe(false);
    expect(checkoutPayloadSchema.safeParse({ activityId: "act-1" }).success).toBe(false);
  });

  /**
   * `context`, `walkInTripId`, dan `walkInReceiptId` DICABUT. Skema zod bersifat longgar
   * terhadap field asing, jadi yang diuji di sini bukan penolakannya melainkan bahwa
   * keduanya tidak lagi ikut terbawa ke payload yang dikirim — field usang yang lolos akan
   * membuat server menerima badan yang tak lagi dikenalnya.
   */
  it("field konteks yang dicabut tidak ikut ke hasil parse", () => {
    const parsed = checkoutPayloadSchema.safeParse({
      ...payload,
      context: "WALK_IN",
      walkInTripId: "3e2d1c0b-9a8f-4e7d-8c5b-4a3f2e1d0c9b",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && "context" in parsed.data).toBe(false);
    expect(parsed.success && "walkInTripId" in parsed.data).toBe(false);
  });

  /**
   * <b>Baris FOC TANPA harga</b> (keputusan pemilik proyek). Server menstempelnya dari harga
   * DASAR produk; klien tak diberi kesempatan menyimpang sama sekali. Ditegakkan di sini
   * supaya harga yang terlanjur dikirim tidak diam-diam ikut lalu diabaikan server — bentuk
   * yang membuat layar mengira angkanya berlaku.
   */
  it("item FOC tidak punya unitPrice", () => {
    const parsed = checkoutPayloadSchema.safeParse(payload);
    expect(parsed.success && parsed.data.foc?.items[0]).toEqual({
      productId: payload.foc.items[0]!.productId,
      qty: 2,
    });
  });

  /** FOC berisi barang WAJIB berfoto (§10.A.1) — pagarnya berdiri di klien, bukan hanya server. */
  it("FOC tanpa foto ditolak", () => {
    expect(
      checkoutPayloadSchema.safeParse({
        ...payload,
        foc: { ...payload.foc, photoUrls: [] },
      }).success,
    ).toBe(false);
  });

  /** Id dari KLIEN (J8) — tanpa itu FOC yang lahir offline tak bisa ditunjuk siapa pun. */
  it("FOC tanpa id ditolak", () => {
    const { id: _id, ...withoutId } = payload.foc;
    expect(checkoutPayloadSchema.safeParse({ ...payload, foc: withoutId }).success).toBe(false);
  });

  it("FOC berisi barang tanpa alasan ditolak", () => {
    const { reason: _reason, ...withoutReason } = payload.foc;
    expect(checkoutPayloadSchema.safeParse({ ...payload, foc: withoutReason }).success).toBe(false);
  });

  it("qty nol ditolak", () => {
    expect(
      checkoutPayloadSchema.safeParse({
        ...payload,
        foc: { ...payload.foc, items: [{ productId: payload.foc.items[0]!.productId, qty: 0 }] },
      }).success,
    ).toBe(false);
  });

  /**
   * URI LOKAL diterima saat mengantre — mesin sinkron yang menukarnya dengan URL hasil
   * presign sebelum dokumennya dikirim (§17.3). Skema yang menuntut `url()` di sini akan
   * menolak justru payload yang lahir di daerah tanpa sinyal.
   */
  it("uri lokal diterima sebagai foto FOC", () => {
    const parsed = checkoutPayloadSchema.safeParse(payload);
    expect(parsed.success && parsed.data.foc?.photoUrls[0]).toBe("file:///data/photos/foc.jpg");
  });

  it("createdTz FOC wajib dan tak boleh kosong", () => {
    const { createdTz: _tz, ...withoutZone } = payload.foc;
    expect(checkoutPayloadSchema.safeParse({ ...payload, foc: withoutZone }).success).toBe(false);
    expect(
      checkoutPayloadSchema.safeParse({ ...payload, foc: { ...payload.foc, createdTz: "" } })
        .success,
    ).toBe(false);
  });
});

/**
 * `stockDeltasOf` (25 Agu 2026) — geseran saldo VAN yang ditimbulkan satu entri antrean.
 *
 * Ia dipakai DUA jalur yang berjauhan: penyegaran lapangan yang MENERAPKANNYA ULANG sesudah
 * saldo ditimpa jawaban server, dan pembatalan entri yang MEMBALIKNYA. Karena itu arahnya
 * cuma satu — penerapan — dan pembatalan menegasikannya; dua fungsi berlawanan akan
 * menyimpang tanpa terlihat sebagai kerusakan, sebab saldonya tetap berupa angka yang masuk
 * akal.
 */
describe("stockDeltasOf (§15.3)", () => {
  const PRODUK = "1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9";

  /** Slip MENGELUARKAN barang dari van; kondisinya selalu GOOD (J14). */
  it("QUOTATION mengurangi van, kondisi GOOD", () => {
    expect(stockDeltasOf("QUOTATION", { items: [{ productId: PRODUK, qty: 10 }] })).toEqual([
      { productId: PRODUK, condition: "GOOD", delta: -10 },
    ]);
  });

  /**
   * Balance MENGEMBALIKAN barang, PER KONDISI — yang turun kelas masuk sebagai kondisi
   * BARUNYA (J15). Menyamakannya akan menambah `GOOD` yang tak pernah kembali dan
   * melewatkan `SPOILED` yang benar-benar ada di van.
   */
  it("BALANCE_STOCK menambah van per kondisi; baris nol tidak menghasilkan geseran", () => {
    expect(
      stockDeltasOf("BALANCE_STOCK", {
        returnItems: [{ productId: PRODUK, qtyGood: 3, qtyObbf: 2, qtySpoiled: 0 }],
      }),
    ).toEqual([
      { productId: PRODUK, condition: "GOOD", delta: 3 },
      { productId: PRODUK, condition: "OBBF", delta: 2 },
    ]);
  });

  /** Barang gratis keluar van — sama seperti slip, dan bersarang di dalam `foc`. */
  it("CHECKOUT mengurangi van dari foc.items", () => {
    expect(
      stockDeltasOf("CHECKOUT", {
        context: "ACTIVITY",
        foc: { items: [{ productId: PRODUK, qty: 2 }] },
      }),
    ).toEqual([{ productId: PRODUK, condition: "GOOD", delta: -2 }]);
  });

  /** Checkout tanpa FOC tak menggerakkan apa pun — bentuk yang paling lazim. */
  it("CHECKOUT tanpa foc menghasilkan daftar kosong", () => {
    expect(stockDeltasOf("CHECKOUT", { context: "ACTIVITY", foc: null })).toEqual([]);
  });

  /**
   * SWAP adalah SATU-SATUNYA entity yang menggeser saldo van ke DUA arah dari satu baris:
   * barang lama masuk dengan kondisi returnya, barang baru keluar sebagai `GOOD`.
   *
   * Melipatnya jadi satu angka bersih akan menghasilkan nol pada kasus yang paling lazim —
   * tukar `GOOD` dengan `GOOD` — dan van yang menerima 10 pcs rusak lalu menyerahkan 10 pcs
   * bagus akan tampak tidak bergerak sama sekali.
   */
  it("SWAP menambah van dengan kondisi retur DAN mengurangi GOOD, dari satu baris", () => {
    expect(
      stockDeltasOf("SWAP", {
        items: [{ productId: PRODUK, qty: 4, returnedCondition: "SPOILED" }],
      }),
    ).toEqual([
      { productId: PRODUK, condition: "SPOILED", delta: 4 },
      { productId: PRODUK, condition: "GOOD", delta: -4 },
    ]);
  });

  /**
   * Kondisi yang tak dikenali TIDAK diam-diam dijadikan `GOOD`: barang rusak yang masuk
   * sebagai layak jual akan ditawarkan ulang oleh slip berikutnya. Barisnya dibuang
   * seluruhnya — termasuk sisi keluarnya, sebab keduanya berasal dari baris yang sama.
   */
  it("SWAP membuang baris yang kondisinya tak dikenali", () => {
    expect(
      stockDeltasOf("SWAP", {
        items: [{ productId: PRODUK, qty: 4, returnedCondition: "ENTAH" }],
      }),
    ).toEqual([]);
  });

  /**
   * Entity yang memang tak menyentuh van menjawab daftar kosong — bukan melempar. Pemanggil
   * menyisir SELURUH antrean, dan satu entri di luar kelompok ini tak boleh menghentikannya.
   */
  it("entity yang tak menyentuh van menghasilkan daftar kosong", () => {
    for (const entity of ["RECEIPT", "EXPENSE", "ACTIVITY", "TOPUP_REQUEST"] as const) {
      expect(stockDeltasOf(entity, { apa: "saja" }), entity).toEqual([]);
    }
  });

  /**
   * Payload rusak TIDAK melempar — ia sudah punya jalurnya sendiri
   * (`PermanentDispatchError`), dan pembaca yang ikut melempar akan menjatuhkan penyegaran
   * seluruh trip gara-gara satu entri.
   */
  it("payload rusak menghasilkan daftar kosong, bukan lemparan", () => {
    expect(stockDeltasOf("QUOTATION", null)).toEqual([]);
    expect(stockDeltasOf("QUOTATION", { items: "bukan larik" })).toEqual([]);
    expect(stockDeltasOf("QUOTATION", { items: [{ qty: 5 }] })).toEqual([]);
    expect(stockDeltasOf("BALANCE_STOCK", { returnItems: [{ productId: PRODUK }] })).toEqual([]);
  });
});

describe("outbox checkout (§15.3)", () => {
  /**
   * Checkout MENUTUP kunjungan, jadi ia harus menyusul seluruh dokumen yang menempel padanya.
   * Dikirim mendahului, slip/balance/kuitansi yang mengantre di belakangnya akan ditolak
   * `ACTIVITY_ALREADY_COMPLETED` — penolakan permanen atas pekerjaan yang urutannya di
   * lapangan sudah benar.
   */
  it("dikirim PALING AKHIR di antara dokumen kunjungan", () => {
    const order = OUTBOX_PUSH_ORDER;
    for (const earlier of ["ACTIVITY", "BALANCE_STOCK", "QUOTATION", "RECEIPT"] as const) {
      expect(order.indexOf("CHECKOUT"), earlier).toBeGreaterThan(order.indexOf(earlier));
    }
  });

  /**
   * Jenisnya `FOC`, bukan sesuatu bernama "checkout": yang difoto adalah barang GRATISNYA,
   * bukan peristiwa checkout-nya. Inilah satu-satunya entity yang jenis berkasnya tak bisa
   * ditebak dari namanya — dan sebabnya peta ini menyimpan `kind` alih-alih menurunkannya.
   */
  it("foto FOC bersarang di dalam payload checkout", () => {
    expect(OUTBOX_PHOTO_FIELDS.CHECKOUT).toEqual({ kind: "FOC", paths: ["foc.photoUrls"] });
    expect(
      collectPhotoValues("CHECKOUT", { foc: { photoUrls: ["file:///a.jpg"] } }),
    ).toEqual(["file:///a.jpg"]);
  });

  /** Checkout tanpa FOC tak punya foto — peringkas tidak boleh melempar karenanya. */
  it("checkout tanpa FOC menghasilkan daftar foto kosong", () => {
    expect(collectPhotoValues("CHECKOUT", { context: "ACTIVITY", foc: null })).toEqual([]);
  });
});

describe("ketergantungan antar entri outbox (§15.3)", () => {
  /*
   * Aturannya sengaja UMUM — id dokumen dicari di seluruh payload, bukan lewat daftar
   * field per entity. Rantai dokumen masih akan bertambah (swap, walk-in, cancel), dan
   * daftar yang harus diingat pasti tertinggal justru pada rantai yang paling baru,
   * yaitu yang paling mungkin salah.
   */
  it("documentIdOf membaca id yang disuplai klien", () => {
    expect(documentIdOf({ id: "a3f1c2d4-0000-4000-8000-000000000001" })).toBe(
      "a3f1c2d4-0000-4000-8000-000000000001",
    );
  });

  /**
   * Dokumen yang id-nya diterbitkan SERVER (biaya, titipan, top-up) tidak punya `id` di
   * payload — dan memang tak ada yang bisa menunjuknya selagi mengantre, sebab id-nya
   * belum ada di mana pun.
   */
  it("documentIdOf null bila payload tak menyuplai id", () => {
    expect(documentIdOf({ amount: 15000 })).toBeNull();
    expect(documentIdOf({ id: 12 })).toBeNull();
    expect(documentIdOf(null)).toBeNull();
    expect(documentIdOf("bukan objek")).toBeNull();
  });

  it("payloadReferences menemukan id di field datar", () => {
    const id = "a3f1c2d4-0000-4000-8000-000000000001";
    expect(payloadReferences({ activityId: id, notes: null }, id)).toBe(true);
  });

  /** Jalur bersarang & larik ikut disisir: `selectedInvoiceIds` sebuah kuitansi adalah larik. */
  it("payloadReferences menyisir larik dan objek bersarang", () => {
    const id = "a3f1c2d4-0000-4000-8000-000000000002";
    expect(payloadReferences({ selectedInvoiceIds: ["lain", id] }, id)).toBe(true);
    expect(payloadReferences({ foc: { activityId: id } }, id)).toBe(true);
  });

  it("payloadReferences false bila tak menyebutnya", () => {
    const id = "a3f1c2d4-0000-4000-8000-000000000003";
    expect(payloadReferences({ activityId: "yang-lain" }, id)).toBe(false);
    expect(payloadReferences(null, id)).toBe(false);
  });

  /**
   * Pagar terhadap pemakaian yang keliru: id kosong akan cocok dengan APA PUN bila
   * pencocokannya dilonggarkan jadi "mengandung", dan seluruh antrean akan saling
   * mengunci. Dicocokkan PERSIS, dan yang kosong ditolak lebih dulu.
   */
  it("payloadReferences menolak id kosong alih-alih mencocokkan semuanya", () => {
    expect(payloadReferences({ activityId: "apa saja" }, "")).toBe(false);
  });

  /** Cocok PERSIS — id yang hanya menjadi bagian teks lain bukan rujukan. */
  it("payloadReferences tidak cocok pada kecocokan sebagian", () => {
    const id = "a3f1c2d4-0000-4000-8000-000000000004";
    expect(payloadReferences({ notes: `${id}-turunan` }, id)).toBe(false);
  });
});

describe("dokumen kunjungan di syncPull (§15.1)", () => {
  const AKTIVITAS = "9f1c2d34-0000-4000-8000-000000000001";
  const SLIP = "9f1c2d34-0000-4000-8000-000000000002";
  const PRODUK = "9f1c2d34-0000-4000-8000-000000000003";

  /**
   * Trip yang belum menyerahkan apa pun tetap membawa objeknya dengan dua larik kosong.
   * Field yang kadang ada kadang tidak menuntut setiap pembacanya menangani dua bentuk, dan
   * yang lupa menanganinya baru ketahuan pada trip yang paling sepi.
   */
  it("kelima larik kosong diterima; field-nya sendiri WAJIB ada", () => {
    expect(
      syncVisitDocumentsSchema.safeParse({
        quotations: [],
        balances: [],
        receipts: [],
        foc: [],
        swaps: [],
      }).success,
    ).toBe(true);
    expect(syncVisitDocumentsSchema.safeParse({}).success).toBe(false);
  });

  /**
   * `swaps` WAJIB ada sejak 29 Agu 2026 — bukan opsional. Alasannya sama dengan keempat
   * saudaranya: field yang kadang ada kadang tidak menuntut setiap pembacanya menangani dua
   * bentuk, dan yang lupa menanganinya baru ketahuan pada trip yang paling sepi.
   */
  it("muatan tanpa swaps ditolak", () => {
    expect(
      syncVisitDocumentsSchema.safeParse({
        quotations: [],
        balances: [],
        receipts: [],
        foc: [],
      }).success,
    ).toBe(false);
  });

  /**
   * Slip yang SUDAH diretur ikut di muatan ini — itu bedanya dengan muatan lama yang hanya
   * membawa slip terbuka. Tanpanya, baris balance di perangkat menyebut slip yang tak ada di
   * sana, dan layar hanya bisa menulis "slip yang tidak diketahui".
   */
  it("slip ber-isReturned true diterima", () => {
    const slip = {
      id: SLIP,
      docNo: "QT-0826-000001",
      activityId: AKTIVITAS,
      outletId: null,
      tripId: null,
      status: "SUCCESS",
      isReturned: true,
      subtotal: 90000,
      notes: null,
      createdAt: "2026-08-23T07:00:00",
      createdTz: "Asia/Jakarta",
      items: [{ productId: PRODUK, qty: 10, unitPrice: 9000, subtotal: 90000 }],
      photoUrls: [],
    };
    expect(syncVisitQuotationSchema.safeParse(slip).success).toBe(true);
  });

  /** `docNo` kosong itu SAH: slip yang lahir offline belum bernomor, deretnya milik server. */
  it("docNo kosong diterima", () => {
    const parsed = syncVisitQuotationSchema.safeParse({
      id: SLIP,
      docNo: "",
      status: "PENDING",
      isReturned: false,
      subtotal: 0,
      createdTz: "Asia/Jakarta",
      items: [],
      photoUrls: [],
    });
    expect(parsed.success).toBe(true);
  });

  /**
   * Baris ber-qty 0/0/0 SAH dan wajib lolos: ia pernyataan "produk ini sudah dihitung,
   * ternyata laku habis" — berbeda dari produk yang tak pernah dihitung, dan pembedaan itulah
   * yang menopang aturan "yang tak dihitung ditagihkan penuh".
   */
  it("baris balance 0/0/0 diterima; yang minus ditolak", () => {
    const balance = {
      activityId: AKTIVITAS,
      quotationId: SLIP,
      createdTz: "Asia/Jakarta",
      returnItems: [{ productId: PRODUK, qtyGood: 0, qtyObbf: 0, qtySpoiled: 0 }],
      photoUrls: [],
    };
    expect(syncVisitBalanceSchema.safeParse(balance).success).toBe(true);
    expect(
      syncVisitBalanceSchema.safeParse({
        ...balance,
        returnItems: [{ productId: PRODUK, qtyGood: -1, qtyObbf: 0, qtySpoiled: 0 }],
      }).success,
    ).toBe(false);
  });

  /** `quotationId` null hanya mungkin dari data lama — tetap diterima, tidak dibuang. */
  it("balance tanpa quotationId diterima", () => {
    expect(
      syncVisitBalanceSchema.safeParse({
        activityId: AKTIVITAS,
        quotationId: null,
        createdTz: "Asia/Jakarta",
        returnItems: [],
        photoUrls: [],
      }).success,
    ).toBe(true);
  });

  /* ── kuitansi lapangan, 24 Agu 2026 ─────────────────────────────────────────── */

  const KUITANSI = {
    id: "9f1c2d34-0000-4000-8000-000000000004",
    docNo: "OR-0826-000001",
    activityId: AKTIVITAS,
    outletId: "9f1c2d34-0000-4000-8000-000000000005",
    tripId: "9f1c2d34-0000-4000-8000-000000000006",
    totalAmount: 250000,
    cashAmount: 200000,
    transferAmount: 50000,
    transferRef: "BCA-20260824-12345",
    notes: null,
    receivedAt: "2026-08-24T07:30:00",
    createdTz: "Asia/Jakarta",
    status: "ACTIVE",
    allocations: [
      { invoiceId: "9f1c2d34-0000-4000-8000-000000000007", allocatedAmount: 250000 },
    ],
    evidenceUrls: ["https://s3.local/anekasnack/receipt/x/2026-08-24/y.jpg"],
  };

  it("kuitansi lapangan lengkap diterima", () => {
    const parsed = syncVisitReceiptSchema.safeParse(KUITANSI);
    expect(parsed.success ? [] : parsed.error.issues).toEqual([]);
  });

  /**
   * Kuitansi VOID wajib LOLOS, bukan disaring. Perangkat harus bisa BERHENTI mengaku sebuah
   * tagihan sudah dibayar begitu kantor membatalkan penerimaannya; kuitansi batal yang
   * ditolak di boundary meninggalkan perangkat dengan keadaan lama, tanpa satu pun tanda
   * bahwa keadaan itu sudah dicabut.
   */
  it("kuitansi VOID diterima", () => {
    expect(syncVisitReceiptSchema.safeParse({ ...KUITANSI, status: "VOID" }).success).toBe(true);
  });

  /** Kuitansi lewat menu pembayaran di luar kunjungan — tak menempel kunjungan mana pun. */
  it("kuitansi tanpa activityId diterima", () => {
    expect(syncVisitReceiptSchema.safeParse({ ...KUITANSI, activityId: null }).success).toBe(
      true,
    );
  });

  /**
   * Alokasi DIKIRIM, tidak disimpulkan perangkat: satu kuitansi bisa menutup beberapa
   * tagihan, dan perangkat yang membaginya sendiri akan berselisih dengan catatan kantor
   * pada dokumen yang justru dibacakan ke pemilik toko.
   */
  it("allocations wajib ada, boleh kosong, dan nominalnya tak boleh minus", () => {
    const { allocations: _dibuang, ...tanpaAlokasi } = KUITANSI;
    expect(syncVisitReceiptSchema.safeParse(tanpaAlokasi).success).toBe(false);
    expect(syncVisitReceiptSchema.safeParse({ ...KUITANSI, allocations: [] }).success).toBe(true);
    expect(
      syncVisitReceiptSchema.safeParse({
        ...KUITANSI,
        allocations: [{ invoiceId: KUITANSI.allocations[0]!.invoiceId, allocatedAmount: -1 }],
      }).success,
    ).toBe(false);
  });

  it("muatan visitDocuments memuat kuitansinya", () => {
    const parsed = syncVisitDocumentsSchema.safeParse({
      quotations: [],
      balances: [],
      receipts: [KUITANSI],
      foc: [],
      swaps: [],
    });
    expect(parsed.success && parsed.data.receipts[0]?.docNo).toBe("OR-0826-000001");
  });

  /* ── barang gratis, 24 Agu 2026 ─────────────────────────────────────────────── */

  const FOC = {
    id: "9f1c2d34-0000-4000-8000-000000000007",
    docNo: "FC-0826-000001",
    activityId: AKTIVITAS,
    outletId: "9f1c2d34-0000-4000-8000-000000000005",
    tripId: "9f1c2d34-0000-4000-8000-000000000006",
    isWalkIn: false,
    reason: "SAMPLE",
    totalValue: 18000,
    notes: "Contoh produk baru",
    givenAt: "2026-08-24T09:00:00",
    createdTz: "Asia/Jakarta",
    items: [{ productId: PRODUK, qty: 2, unitPrice: 9000, subtotal: 18000 }],
    photoUrls: ["https://cdn.example/anekasnack/foc/a.jpg"],
  };

  it("muatan visitDocuments memuat barang gratisnya", () => {
    const parsed = syncVisitDocumentsSchema.safeParse({
      quotations: [],
      balances: [],
      receipts: [],
      foc: [FOC],
      swaps: [],
    });
    expect(parsed.success && parsed.data.foc[0]?.docNo).toBe("FC-0826-000001");
  });

  /**
   * FOC WALK-IN tak punya outlet sama sekali — DDL memaksanya lewat CHECK
   * `foc_walk_in_or_outlet`. Skema yang mewajibkan `outletId` akan menolak muatan sinkron yang
   * SAH begitu ada satu pemberian di depan van.
   */
  it("FOC walk-in tanpa outlet diterima", () => {
    expect(
      syncVisitFocSchema.safeParse({ ...FOC, isWalkIn: true, outletId: null, activityId: null })
        .success,
    ).toBe(true);
  });

  /** `docNo` kosong SAH: FOC yang lahir offline belum bernomor, deretnya milik server. */
  it("docNo FOC kosong diterima", () => {
    expect(syncVisitFocSchema.safeParse({ ...FOC, docNo: "" }).success).toBe(true);
  });

  /* ── tukar barang, 29 Agu 2026 ──────────────────────────────────────────────── */

  const SWAP = {
    id: "9f1c2d34-0000-4000-8000-000000000008",
    quotationId: SLIP,
    quotationDocNo: "QT-0826-000001",
    activityId: AKTIVITAS,
    outletId: null,
    tripId: null,
    notes: "Tukar 4 pcs rusak",
    createdAt: "2026-08-29T07:00:00",
    createdTz: "Asia/Jakarta",
    items: [{ productId: PRODUK, qty: 4, returnedCondition: "SPOILED" }],
    photoUrls: ["https://cdn.example/anekasnack/swap/a.jpg"],
  };

  it("muatan visitDocuments memuat tukar barangnya", () => {
    const parsed = syncVisitDocumentsSchema.safeParse({
      quotations: [],
      balances: [],
      receipts: [],
      foc: [],
      swaps: [SWAP],
    });
    expect(parsed.success && parsed.data.swaps[0]?.quotationDocNo).toBe("QT-0826-000001");
  });

  /**
   * <b>Tanpa `docNo` sama sekali</b>, satu-satunya dokumen kunjungan yang begitu: swap tak
   * masuk deret nomor mana pun (§10.B). Yang menamainya di layar adalah slip asalnya.
   */
  it("swap tidak punya docNo sendiri", () => {
    expect("docNo" in syncVisitSwapSchema.shape).toBe(false);
    expect("quotationDocNo" in syncVisitSwapSchema.shape).toBe(true);
  });

  /** Slip yang sudah tak ada tak punya nomor untuk disebut — nomor karangan lebih buruk. */
  it("quotationDocNo boleh null", () => {
    expect(syncVisitSwapSchema.safeParse({ ...SWAP, quotationDocNo: null }).success).toBe(true);
  });

  /**
   * <b>Tak ada field keadaan.</b> Swap tuntas pada saat ia dibuat, jadi tidak ada "belum
   * tuntas" yang bisa disaring perangkat — dan field yang selalu bernilai sama akan membuat
   * pembaca berikutnya mengira ada keadaan menggantung yang tak pernah ada.
   */
  it("swap tidak punya field keadaan", () => {
    expect("settledAt" in syncVisitSwapSchema.shape).toBe(false);
    expect("status" in syncVisitSwapSchema.shape).toBe(false);
  });

  /** Slip asalnya WAJIB — swap tanpa induk tak bisa ditelusuri barangnya dari mana. */
  it("menolak swap tanpa quotationId", () => {
    expect(syncVisitSwapSchema.safeParse({ ...SWAP, quotationId: null }).success).toBe(false);
  });
});

describe("live monitor trip (UC-O-18b) — boundary GET /trips/{id}/live-monitor", () => {
  const TRIP = "550e8400-e29b-41d4-a716-4466554400a0";
  const SALES = "550e8400-e29b-41d4-a716-4466554400a1";
  const ROUTE = "550e8400-e29b-41d4-a716-4466554400a2";
  const OUTLET_A = "550e8400-e29b-41d4-a716-4466554400a3";
  const OUTLET_B = "550e8400-e29b-41d4-a716-4466554400a4";
  const ACT_A = "550e8400-e29b-41d4-a716-4466554400a5";
  const ACT_WALKIN = "550e8400-e29b-41d4-a716-4466554400a6";
  const DOC_Q = "550e8400-e29b-41d4-a716-4466554400a7";
  const DOC_SWAP = "550e8400-e29b-41d4-a716-4466554400a8";

  /** Diangkat jadi const bernama supaya uji per-field tak perlu mengindeks larik. */
  const KUNJUNGAN_A = {
    id: ACT_A,
    outletId: OUTLET_A,
    outletName: "Toko Sumber Rejeki",
    kind: "OUTLET_VISIT",
    serviceType: "NORMAL",
    status: "COMPLETED",
    checkInAt: "2026-09-01T06:58:00",
    completedAt: "2026-09-01T07:21:00",
    latitude: 5.1801,
    longitude: 97.1432,
    photoCount: 2,
    createdTz: "Asia/Jakarta",
  };

  const DOKUMEN_Q = {
    type: "QUOTATION",
    id: DOC_Q,
    docNo: "QT-0926-000031",
    activityId: ACT_A,
    outletId: OUTLET_A,
    outletName: "Toko Sumber Rejeki",
    amount: 1_250_000,
    issuedAt: "2026-09-01T07:05:00",
    createdTz: "Asia/Jakarta",
  };

  /** Fixture 1 — trip BERJALAN, seluruh larik terisi, `lastCheckIn` ada. */
  const berjalan = {
    tripId: TRIP,
    status: "IN_PROGRESS",
    salesUserId: SALES,
    salesName: "Fajri Khairan Masti",
    routeId: ROUTE,
    routeName: "Aceh Utara — Bireuen",
    actualStartAt: "2026-09-01T01:10:00",
    actualEndAt: null,
    serverTime: "2026-09-01T07:42:11",
    lastCheckIn: {
      activityId: ACT_A,
      outletId: OUTLET_A,
      outletName: "Toko Sumber Rejeki",
      latitude: 5.1801,
      longitude: 97.1432,
      checkInAt: "2026-09-01T06:58:00",
      createdTz: "Asia/Jakarta",
    },
    outlets: [
      {
        outletId: OUTLET_A,
        name: "Toko Sumber Rejeki",
        sequenceOrder: 1,
        latitude: 5.18,
        longitude: 97.143,
        visited: true,
        visitedAt: "2026-09-01T06:58:00",
      },
      {
        outletId: OUTLET_B,
        name: "Kios Bahagia",
        sequenceOrder: 2,
        latitude: null,
        longitude: null,
        visited: false,
        visitedAt: null,
      },
    ],
    activities: [KUNJUNGAN_A],
    documents: [
      DOKUMEN_Q,
      {
        type: "SWAP",
        id: DOC_SWAP,
        docNo: "SW-0926-000004",
        activityId: ACT_A,
        outletId: OUTLET_A,
        outletName: "Toko Sumber Rejeki",
        // Swap tidak menggerakkan uang sama sekali — 0 di sini BENAR, bukan angka hilang.
        amount: 0,
        issuedAt: "2026-09-01T07:18:00",
        createdTz: "Asia/Jakarta",
      },
    ],
    summary: {
      routeOutletCount: 2,
      outletsVisited: 1,
      offRouteVisits: 0,
      activityCount: 1,
      quotationValue: 1_250_000,
      invoicedAmount: 1_250_000,
      collectedAmount: 500_000,
      outstandingAmount: 750_000,
      expenseTotal: 85_000,
      vanRemainingQty: 412,
      lastActivityAt: "2026-09-01T07:21:00",
      lastActivityTz: "Asia/Jakarta",
    },
  };

  /**
   * Fixture 2 — trip yang BELUM berangkat. Seluruh larik kosong dan rekapnya nol; itu
   * keadaan SAH, bukan gagal muat. Yang membedakannya dari kerusakan adalah `serverTime`
   * yang tetap terisi.
   */
  const belumBerangkat = {
    ...berjalan,
    status: "PLANNED",
    actualStartAt: null,
    actualEndAt: null,
    lastCheckIn: null,
    outlets: [],
    activities: [],
    documents: [],
    summary: {
      routeOutletCount: 0,
      outletsVisited: 0,
      offRouteVisits: 0,
      activityCount: 0,
      quotationValue: 0,
      invoicedAmount: 0,
      collectedAmount: 0,
      outstandingAmount: 0,
      expenseTotal: 0,
      vanRemainingQty: 0,
      // Hidup-mati bersama `lastActivityAt`: trip tanpa kunjungan → keduanya null.
      lastActivityAt: null,
      lastActivityTz: null,
    },
  };

  it("trip IN_PROGRESS lengkap diterima", () => {
    expect(tripMonitorSchema.safeParse(berjalan).success).toBe(true);
  });

  it("trip PLANNED tanpa check-in & tanpa isi diterima", () => {
    expect(tripMonitorSchema.safeParse(belumBerangkat).success).toBe(true);
  });

  /**
   * Perangkat boleh gagal mengunci GPS dalam 10 detik yang disediakan (R-06). Menolaknya
   * di boundary akan menjatuhkan seluruh trip yang pernah kehilangan sinyal — dan trip
   * yang kehilangan sinyal persis yang paling ingin diperiksa owner.
   */
  it("kunjungan tanpa koordinat tetap lolos", () => {
    const tanpaTitik = {
      id: ACT_WALKIN,
      outletId: null,
      outletName: null,
      kind: "WALK_IN",
      serviceType: "NORMAL",
      status: "COMPLETED",
      checkInAt: "2026-09-01T08:02:00",
      completedAt: null,
      latitude: null,
      longitude: null,
      photoCount: 0,
      createdTz: "Asia/Jakarta",
    };
    expect(monitorActivitySchema.safeParse(tanpaTitik).success).toBe(true);
    expect(
      tripMonitorSchema.safeParse({
        ...berjalan,
        activities: [...berjalan.activities, tanpaTitik],
      }).success,
    ).toBe(true);
  });

  /**
   * Umur data dihitung terhadap jam SERVER, bukan jam browser. Payload tanpa `serverTime`
   * bukan degradasi yang bisa ditanggung layar — ia kerusakan yang harus terlihat di sini.
   */
  it("payload tanpa serverTime DITOLAK", () => {
    const { serverTime: _dibuang, ...tanpaJamServer } = berjalan;
    expect(tripMonitorSchema.safeParse(tanpaJamServer).success).toBe(false);
    expect(tripMonitorSchema.safeParse({ ...berjalan, serverTime: null }).success).toBe(false);
  });

  it("amount dokumen negatif DITOLAK", () => {
    expect(monitorDocumentSchema.safeParse({ ...DOKUMEN_Q, amount: -1 }).success).toBe(
      false,
    );
    expect(
      tripMonitorSchema.safeParse({
        ...berjalan,
        documents: [{ ...DOKUMEN_Q, amount: -1 }],
      }).success,
    ).toBe(false);
  });

  /** Uang di rekap juga tak boleh negatif — sumbernya agregat server, bukan selisih. */
  it("rekap dengan uang negatif DITOLAK", () => {
    expect(
      tripMonitorSummarySchema.safeParse({ ...berjalan.summary, outstandingAmount: -1 }).success,
    ).toBe(false);
    expect(
      tripMonitorSummarySchema.safeParse({ ...berjalan.summary, vanRemainingQty: -1 }).success,
    ).toBe(false);
  });

  /**
   * `lastCheckIn` adalah titik PETA: menurut definisinya ia check-in yang PUNYA koordinat.
   * Melonggarkannya membuat layar merender penanda di (0,0) — Teluk Guinea, bukan Aceh.
   */
  it("lastCheckIn tanpa koordinat DITOLAK", () => {
    expect(lastCheckInSchema.safeParse({ ...berjalan.lastCheckIn, latitude: null }).success).toBe(
      false,
    );
    expect(lastCheckInSchema.safeParse({ ...berjalan.lastCheckIn, longitude: null }).success).toBe(
      false,
    );
  });

  /**
   * Walk-in BERKOORDINAT sebagai check-in terakhir — keadaan NORMAL, bukan kelainan:
   * tak ada aturan di DDL, payload check-in, maupun service yang mengosongkan koordinat
   * penjualan walk-in. Yang kosong hanya outletnya, sebab pembeli di depan van memang tak
   * menunjuk toko mana pun. Peta harus bisa memajang titik yang tak punya nama outlet.
   */
  it("lastCheckIn walk-in (tanpa outlet, tetap berkoordinat) lolos", () => {
    const walkIn = {
      activityId: ACT_WALKIN,
      outletId: null,
      outletName: null,
      latitude: 5.1795,
      longitude: 97.1444,
      checkInAt: "2026-09-01T08:02:00",
      createdTz: "Asia/Jakarta",
    };
    expect(lastCheckInSchema.safeParse(walkIn).success).toBe(true);
    expect(tripMonitorSchema.safeParse({ ...berjalan, lastCheckIn: walkIn }).success).toBe(true);
  });

  /**
   * Kontrak kunjungan tidak boleh berbeda ketatnya hanya karena dibaca dari layar lain —
   * enumnya sama dengan `activitySchema`, dari `@anekasnack/constants`.
   */
  it("kind/serviceType/status di luar enum kunjungan ditolak", () => {
    const dasar = KUNJUNGAN_A;
    expect(monitorActivitySchema.safeParse({ ...dasar, kind: "KUNJUNGAN" }).success).toBe(false);
    expect(monitorActivitySchema.safeParse({ ...dasar, serviceType: "TUTUP" }).success).toBe(false);
    expect(monitorActivitySchema.safeParse({ ...dasar, status: "SELESAI" }).success).toBe(false);
    expect(
      tripMonitorSchema.safeParse({
        ...berjalan,
        activities: [{ ...dasar, status: "SELESAI" }],
      }).success,
    ).toBe(false);
  });

  /**
   * `photoCount` 0 adalah FAKTA ("sales tidak memotret"), bukan ketiadaan data — jadi ia
   * lolos, sedangkan fieldnya yang HILANG tidak. Keduanya sengaja dibedakan: yang pertama
   * jawaban, yang kedua backend belum memasangnya.
   */
  it("photoCount 0 lolos, negatif & hilang DITOLAK", () => {
    const dasar = KUNJUNGAN_A;
    expect(monitorActivitySchema.safeParse({ ...dasar, photoCount: 0 }).success).toBe(true);
    expect(monitorActivitySchema.safeParse({ ...dasar, photoCount: -1 }).success).toBe(false);
    expect(monitorActivitySchema.safeParse({ ...dasar, photoCount: 1.5 }).success).toBe(false);
    const { photoCount: _dibuang, ...tanpaCacahan } = dasar;
    expect(monitorActivitySchema.safeParse(tanpaCacahan).success).toBe(false);
    expect(
      tripMonitorSchema.safeParse({ ...berjalan, activities: [tanpaCacahan] }).success,
    ).toBe(false);
  });

  /**
   * Foto bukti hanya DICACAH, tidak dirender di layar owner (UC-O-18 Exception E2) — jadi
   * yang menyeberang batas ini memang angkanya saja. Kontrak yang menjanjikan URL akan
   * mengundang layar mengunduhnya, dan monitor yang menunggu berkas berhenti memantau.
   */
  it("tidak ada field URL foto di kontrak monitor", () => {
    expect("photoUrls" in monitorActivitySchema.shape).toBe(false);
    expect("photos" in monitorActivitySchema.shape).toBe(false);
  });

  /**
   * `lastActivityTz` hidup-mati BERSAMA `lastActivityAt`: terisi bersama pada trip yang
   * sudah berjalan, null bersama pada trip yang belum punya kunjungan. Zona tanpa waktu
   * tak menerangkan apa pun — dan waktu tanpa zona dipajang WIB tanpa label, meleset satu
   * jam bagi sales yang bekerja di WITA.
   */
  it("lastActivityTz terisi bersama lastActivityAt, null bersamanya", () => {
    expect(tripMonitorSummarySchema.safeParse(berjalan.summary).success).toBe(true);
    expect(tripMonitorSummarySchema.safeParse(belumBerangkat.summary).success).toBe(true);
    // Zona non-WIB harus lolos apa adanya — otoritas daftar zonanya backend.
    expect(
      tripMonitorSummarySchema.safeParse({ ...berjalan.summary, lastActivityTz: "Asia/Makassar" })
        .success,
    ).toBe(true);
  });

  /** `.nullable()`, bukan opsional: kuncinya selalu dikirim backend. */
  it("lastActivityTz yang HILANG atau kosong ditolak", () => {
    const { lastActivityTz: _dibuang, ...tanpaZona } = berjalan.summary;
    expect(tripMonitorSummarySchema.safeParse(tanpaZona).success).toBe(false);
    expect(
      tripMonitorSummarySchema.safeParse({ ...berjalan.summary, lastActivityTz: "" }).success,
    ).toBe(false);
  });

  /** Ketiga nilai yang SAH tetap lolos — pengetatan tak boleh menolak yang benar. */
  it("kombinasi enum kunjungan yang sah tetap lolos", () => {
    const dasar = KUNJUNGAN_A;
    expect(
      monitorActivitySchema.safeParse({ ...dasar, serviceType: "CLOSED", status: "COMPLETED" })
        .success,
    ).toBe(true);
    expect(monitorActivitySchema.safeParse({ ...dasar, status: "CANCELED" }).success).toBe(true);
  });

  /** `.nullable()`, BUKAN `.nullish()`: kuncinya selalu dikirim backend. */
  it("lastCheckIn boleh null tapi tidak boleh HILANG", () => {
    expect(tripMonitorSchema.safeParse({ ...berjalan, lastCheckIn: null }).success).toBe(true);
    const { lastCheckIn: _dibuang, ...tanpaCheckIn } = berjalan;
    expect(tripMonitorSchema.safeParse(tanpaCheckIn).success).toBe(false);
  });

  /** Outlet boleh disetujui tanpa pernah dipetakan — rute setengah terpetakan tetap sah. */
  it("outlet rute tanpa koordinat tetap lolos", () => {
    expect(monitorOutletSchema.safeParse(berjalan.outlets[1]).success).toBe(true);
  });

  /** Larik WAJIB hadir walau kosong — "backend belum memasangnya" bukan "belum ada isinya". */
  it("larik yang HILANG ditolak", () => {
    const { outlets: _o, ...tanpaOutlets } = belumBerangkat;
    expect(tripMonitorSchema.safeParse(tanpaOutlets).success).toBe(false);
    const { documents: _d, ...tanpaDokumen } = belumBerangkat;
    expect(tripMonitorSchema.safeParse(tanpaDokumen).success).toBe(false);
  });

  it("jenis dokumen di luar lima yang dikenal ditolak", () => {
    expect(monitorDocumentSchema.safeParse({ ...DOKUMEN_Q, type: "EXPENSE" }).success).toBe(
      false,
    );
  });

  it("status trip di luar enum ditolak", () => {
    expect(tripMonitorSchema.safeParse({ ...berjalan, status: "BERJALAN" }).success).toBe(false);
  });

  /*
   * Sales atau rute yang sudah dihapus — `UserClient`/`RouteClient` tidak mengembalikan
   * baris ter-soft-delete, sehingga backend mengirim `null`. Sempat ditolak boundary, dan
   * akibatnya SELURUH layar monitor jatuh ke gagal-muat pada trip yang justru masih perlu
   * diperiksa. Uji ini yang menahan kekeliruan itu supaya tidak lahir kembali.
   */
  it("nama sales & rute yang hilang (akun/rute terhapus) tetap lolos", () => {
    expect(
      tripMonitorSchema.safeParse({ ...berjalan, salesName: null, routeName: null }).success,
    ).toBe(true);
  });

  it("nama sales & rute tetap WAJIB HADIR walau boleh null", () => {
    const { salesName: _s, ...tanpaSales } = berjalan;
    const { routeName: _r, ...tanpaRute } = berjalan;
    expect(tripMonitorSchema.safeParse(tanpaSales).success).toBe(false);
    expect(tripMonitorSchema.safeParse(tanpaRute).success).toBe(false);
  });
});

/**
 * Pengaturan sistem (UC-O-25) — golden fixture dari `GET /system-settings` terhadap
 * seed V015. Yang dijaga di sini adalah tiga bentuk yang paling mudah diketatkan
 * keliru, dan ketiganya benar-benar ada di antara 12 baris seed: nilai ANGKA yang
 * dikirim sebagai string, baris ENUM satu-satunya yang punya `enumOptions` terisi,
 * dan `umkm_logo_url` yang nilainya string KOSONG.
 */
describe("systemSetting — boundary UC-O-25", () => {
  const STRING_ROW = {
    key: "umkm_name",
    value: "Aneka Snack Minang",
    valueType: "STRING",
    enumOptions: [],
    description: "Nama UMKM, dipakai header struk thermal & laporan PDF",
    category: "UMKM_INFO",
    editable: true,
    updatedAt: "2026-09-03T04:00:00",
  };

  it("baris STRING diterima", () => {
    expect(systemSettingSchema.safeParse(STRING_ROW).success).toBe(true);
  });

  /**
   * `value` tetap STRING pada pengaturan bertipe INTEGER — backend menyimpannya TEXT
   * dan mengirimkannya TEXT. Skema yang "membetulkan" ini menjadi `z.number()` akan
   * menolak separuh seed, dan gejalanya bukan satu field salah melainkan layar
   * Pengaturan yang gagal-muat seluruhnya.
   */
  it("nilai INTEGER dikirim sebagai string, bukan angka", () => {
    const integerRow = {
      ...STRING_ROW,
      key: "default_invoice_due_days",
      value: "14",
      valueType: "INTEGER",
      category: "DEFAULT_VALUES",
    };
    expect(systemSettingSchema.safeParse(integerRow).success).toBe(true);
    expect(systemSettingSchema.safeParse({ ...integerRow, value: 14 }).success).toBe(false);
  });

  it("baris ENUM membawa pilihannya", () => {
    const enumRow = {
      ...STRING_ROW,
      key: "printer_default_paper_size",
      value: "58mm",
      valueType: "ENUM",
      enumOptions: ["58mm", "80mm-180dpi", "80mm-203dpi"],
      category: "OPERATIONAL",
    };
    expect(systemSettingSchema.safeParse(enumRow).success).toBe(true);
  });

  /**
   * `umkm_logo_url` ter-seed KOSONG, dan kosong berarti "tak ada logo" — nilai yang sah,
   * bukan field yang belum diisi. Skema ber-`min(1)` pada `value` akan menolak baris yang
   * bentuknya justru paling lazim.
   */
  it("nilai kosong diterima (umkm_logo_url tanpa logo)", () => {
    const urlRow = { ...STRING_ROW, key: "umkm_logo_url", value: "", valueType: "URL" };
    expect(systemSettingSchema.safeParse(urlRow).success).toBe(true);
  });

  /**
   * `enumOptions` dan `editable` WAJIB HADIR walau nilainya sepele. `enumOptions` yang
   * boleh hilang memaksa setiap pemakaian menulis `?? []`, dan yang lupa jatuh pada
   * satu-satunya baris yang benar-benar punya pilihan; `editable` yang hilang terbaca
   * `undefined` → falsy → seluruh isian dirender mati tanpa sebab yang terlihat.
   */
  it("enumOptions & editable wajib hadir", () => {
    const { enumOptions: _e, ...tanpaOptions } = STRING_ROW;
    const { editable: _ed, ...tanpaEditable } = STRING_ROW;
    expect(systemSettingSchema.safeParse(tanpaOptions).success).toBe(false);
    expect(systemSettingSchema.safeParse(tanpaEditable).success).toBe(false);
  });

  it("kategori di luar katalog ditolak", () => {
    expect(systemSettingSchema.safeParse({ ...STRING_ROW, category: "MISC" }).success).toBe(false);
  });

  it("daftar penuh 12 baris lolos sebagai larik", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ ...STRING_ROW, key: `k${i}` }));
    expect(systemSettingsSchema.safeParse(rows).success).toBe(true);
  });
});

/**
 * Ekspor laporan (UC-O-26 §19) — golden fixture dari `GET /report-exports`.
 *
 * Yang dijaga di sini adalah bentuk-bentuk yang paling mudah diketatkan keliru, dan
 * ketiganya benar-benar lahir di jalur normal: job yang BARU dibuat (seluruh field
 * berkasnya null), job yang berhasil dengan NOL baris (skenario E1), dan job gagal.
 * Ketiganya duduk di satu daftar yang sama, jadi skema yang menolak salah satunya
 * menjatuhkan SELURUH layar riwayat — bukan satu barisnya.
 */
describe("reportExport — boundary UC-O-26", () => {
  const SIAP = {
    id: "3f1a6c62-9a4e-4c1f-8e2b-2b3f5a7d9c10",
    reportType: "SALES",
    format: "XLSX",
    status: "SUCCEEDED",
    dateFrom: "2026-08-01",
    dateTo: "2026-08-31",
    filters: { outletId: null, invoiceStatuses: ["PAID", "PARTIAL"] },
    rowCount: 214,
    fileName: "penjualan-2026-08-01-2026-08-31.xlsx",
    fileSizeBytes: 48213,
    errorCode: null,
    errorMessage: null,
    downloadable: true,
    startedAt: "2026-09-05T03:00:05",
    finishedAt: "2026-09-05T03:00:11",
    expiresAt: "2026-09-12T03:00:11",
    createdAt: "2026-09-05T03:00:00",
  };

  it("job yang sudah siap diunduh diterima", () => {
    expect(reportExportSchema.safeParse(SIAP).success).toBe(true);
  });

  /**
   * Job yang BARU dibuat — inilah yang paling mungkin salah. Skema yang menuntut
   * `fileName`/`rowCount` non-null menolak baris yang lahir tepat setelah owner menekan
   * Export, sehingga layar riwayat jatuh ke CONTRACT_MISMATCH persis pada detik pertama
   * fitur ini dipakai, dan tak ada satu pun job yang pernah terlihat.
   */
  it("job PENDING diterima walau seluruh field berkasnya null", () => {
    const pending = {
      ...SIAP,
      status: "PENDING",
      rowCount: null,
      fileName: null,
      fileSizeBytes: null,
      downloadable: false,
      startedAt: null,
      finishedAt: null,
      expiresAt: null,
    };
    expect(reportExportSchema.safeParse(pending).success).toBe(true);
  });

  /**
   * Periode kosong (E1) — `rowCount: 0` adalah hasil yang SAH, dan berkasnya tetap ada.
   * `positiveIntSchema` di sini akan menandai laporan yang benar sebagai pelanggaran
   * kontrak, tepat pada kasus yang paling sering ditemui owner saat mencoba periode baru.
   */
  it("job SUCCEEDED ber-rowCount 0 diterima (periode kosong)", () => {
    expect(reportExportSchema.safeParse({ ...SIAP, rowCount: 0 }).success).toBe(true);
    expect(reportExportSchema.safeParse({ ...SIAP, rowCount: -1 }).success).toBe(false);
  });

  it("job FAILED membawa errorCode dan tidak bisa diunduh", () => {
    const gagal = {
      ...SIAP,
      status: "FAILED",
      rowCount: null,
      fileName: null,
      fileSizeBytes: null,
      errorCode: "REPORT_EXPORT_INTERRUPTED",
      errorMessage: "Perakitan berkas terhenti karena server dimulai ulang",
      downloadable: false,
      expiresAt: null,
    };
    expect(reportExportSchema.safeParse(gagal).success).toBe(true);
  });

  /**
   * `downloadable` dihitung server dan WAJIB HADIR: berkas yang sudah disapu cleanup
   * tetap berstatus `SUCCEEDED`, jadi layar yang menyimpulkan sendiri dari `status`
   * akan menawarkan tombol unduh untuk berkas yang tidak ada lagi.
   */
  it("downloadable wajib hadir", () => {
    const { downloadable: _d, ...tanpa } = SIAP;
    expect(reportExportSchema.safeParse(tanpa).success).toBe(false);
  });

  it("jenis laporan & format di luar katalog ditolak", () => {
    expect(reportExportSchema.safeParse({ ...SIAP, reportType: "OMZET" }).success).toBe(false);
    expect(reportExportSchema.safeParse({ ...SIAP, format: "CSV" }).success).toBe(false);
    expect(reportExportSchema.safeParse({ ...SIAP, status: "SELESAI" }).success).toBe(false);
  });

  /**
   * Saringan yang belum dikenal DITOLAK, bukan diloloskan passthrough: saringan yang
   * lahir kelak harus mendaftarkan dirinya di skema ini, sebab itulah satu-satunya
   * tempat yang memberitahu layar bahwa ada saringan baru untuk ditawarkan.
   */
  it("saringan asing ditolak", () => {
    const asing = { ...SIAP, filters: { ...SIAP.filters, wilayahId: "x" } };
    expect(reportExportSchema.safeParse(asing).success).toBe(false);
  });

  it("halaman riwayat memuat ketiga keadaan sekaligus", () => {
    const amplop = {
      content: [
        SIAP,
        { ...SIAP, id: "9c2e1d44-0b77-4a2a-9f31-6d5c8e0a1b23", status: "PENDING", rowCount: null, fileName: null, fileSizeBytes: null, downloadable: false, startedAt: null, finishedAt: null, expiresAt: null },
        { ...SIAP, id: "5b8a7f10-3c66-4d19-a0e4-7f2b9c1d3e45", status: "FAILED", rowCount: null, fileName: null, fileSizeBytes: null, errorCode: "REPORT_EXPORT_FAILED", downloadable: false, expiresAt: null },
      ],
      metadata: { page: 0, size: 10, totalElements: 3, totalPages: 1, first: true, last: true, empty: false },
    };
    expect(reportExportPageSchema.safeParse(amplop).success).toBe(true);
  });
});

/**
 * Audit log (§20, UC-O-24). Fixture menirukan bentuk yang benar-benar dikirim backend
 * hari ini — satu-satunya penulis yang sudah ada adalah `system_settings` (UC-O-25).
 */
describe("audit log", () => {
  const BARIS = {
    id: "3f1c8a92-5d4e-4b7a-8c16-2e9f0a7b4d31",
    createdAt: "2026-09-06T04:12:33Z",
    userId: "7a2b9c1d-3e45-4f68-9a0b-1c2d3e4f5a6b",
    userName: "Uda Fajri",
    action: "UPDATE",
    entityType: "system_settings",
    entityId: "b41e7d20-9c33-4a58-8e17-5f6a0b2c3d4e",
    summary: "umkm_name 'Aneka Snack' → 'Aneka Snack Minang'",
  };

  const HALAMAN = {
    content: [BARIS],
    metadata: { page: 0, size: 20, totalElements: 1, totalPages: 1, first: true, last: true, empty: false },
    retention: { retentionMonths: 12, oldestRetainedAt: "2025-09-06T04:12:33Z" },
  };

  it("menerima baris & halaman yang lengkap", () => {
    expect(auditLogSchema.safeParse(BARIS).success).toBe(true);
    expect(auditLogPageSchema.safeParse(HALAMAN).success).toBe(true);
  });

  /** Aksi sistem: tak ada pelakunya, dan itu keadaan yang SAH — bukan data hilang. */
  it("menerima baris tanpa pelaku", () => {
    const sistem = { ...BARIS, userId: null, userName: null };
    expect(auditLogSchema.safeParse(sistem).success).toBe(true);
  });

  /**
   * entityType SENGAJA tidak dikunci ke daftar tabel yang punya penulis hari ini.
   * Mengunci daftarnya berarti entitas keenam menjatuhkan SELURUH layar — kegagalan yang
   * muncul di produksi, bukan saat kompilasi.
   */
  it("menerima entityType yang belum dikenal katalog", () => {
    const baru = { ...BARIS, entityType: "quotations" };
    expect(auditLogSchema.safeParse(baru).success).toBe(true);
  });

  it("aksi di luar katalog ditolak", () => {
    expect(auditLogSchema.safeParse({ ...BARIS, action: "VOID" }).success).toBe(false);
  });

  it("detail menerima before/after kosong di kedua arah", () => {
    const dasar = { ...BARIS, ipAddress: "203.0.113.7", userAgent: "Mozilla/5.0" };
    const dibuat = { ...dasar, action: "CREATE", before: null, after: { name: "Kedai Uni" } };
    const dihapus = { ...dasar, action: "DELETE", before: { name: "Kedai Uni" }, after: null };
    const takDicatat = { ...dasar, before: null, after: null };
    expect(auditLogDetailSchema.safeParse(dibuat).success).toBe(true);
    expect(auditLogDetailSchema.safeParse(dihapus).success).toBe(true);
    expect(auditLogDetailSchema.safeParse(takDicatat).success).toBe(true);
  });

  it("detail menerima potret bersarang apa adanya", () => {
    const bersarang = {
      ...BARIS,
      ipAddress: null,
      userAgent: null,
      before: { items: [{ sku: "KRP-001", price: 12000 }] },
      after: { items: [{ sku: "KRP-001", price: 13000 }] },
    };
    expect(auditLogDetailSchema.safeParse(bersarang).success).toBe(true);
  });

  it("halaman wajib membawa kebijakan retensi", () => {
    const { retention, ...tanpaRetensi } = HALAMAN;
    expect(retention.retentionMonths).toBe(12);
    expect(auditLogPageSchema.safeParse(tanpaRetensi).success).toBe(false);
  });
});
