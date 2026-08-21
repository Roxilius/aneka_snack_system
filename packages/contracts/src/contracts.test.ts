import { describe, expect, it } from "vitest";
import { loginRequestSchema, loginResultSchema, roleDetailSchema, userSchema } from "./auth";
import {
  activitySchema,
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
  routeSchema,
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
  walkInSaleCreateSchema,
  warehouseDashboardSchema,
} from "./domain";
import { pageResponseSchema } from "./common";
import { OUTBOX_PUSH_ORDER, outboxEntitySchema, outboxItemSchema } from "./outbox";
import { syncInvoiceSchema, syncPriceCodeItemSchema, syncPullSchema } from "./sync";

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

describe("walkInSale — full payment (§10.1)", () => {
  const items = [{ productId: "550e8400-e29b-41d4-a716-446655440002", qty: 2, unitPrice: 12000 }];
  it("partial ditolak", () => {
    const r = walkInSaleCreateSchema.safeParse({
      tripId: "550e8400-e29b-41d4-a716-446655440000",
      items,
      cashAmount: 20000,
      transferAmount: 0,
    });
    expect(r.success).toBe(false);
  });
  it("full payment diterima", () => {
    const r = walkInSaleCreateSchema.safeParse({
      tripId: "550e8400-e29b-41d4-a716-446655440000",
      items,
      cashAmount: 24000,
      transferAmount: 0,
    });
    expect(r.success).toBe(true);
  });
});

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
    activeTrip: { id: UUID_TRIP, routeId: UUID_ROUTE, outletsInRoute: [UUID_OUTLET] },
    outstandingInvoices: [invoice],
    receivables: [receivable],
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
      activeTrip: null,
      outstandingInvoices: [],
      receivables: [],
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
