import { describe, expect, it } from "vitest";
import { loginRequestSchema, loginResultSchema, roleDetailSchema, userSchema } from "./auth";
import {
  activitySchema,
  categorySchema,
  invoiceSchema,
  notificationFeedSchema,
  outletSchema,
  receivableSchema,
  routeSchema,
  salesSummarySchema,
  priceCodeItemSchema,
  priceCodeSchema,
  ownerDashboardSchema,
  productCreateSchema,
  productForecastSchema,
  productionBatchSchema,
  receiptCreateSchema,
  stockBalanceSchema,
  stockMovementSchema,
  walkInSaleCreateSchema,
} from "./domain";
import { outboxItemSchema } from "./outbox";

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
  };

  it("payload lengkap diterima", () => {
    expect(ownerDashboardSchema.safeParse(base).success).toBe(true);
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
      movingAverage30: 35.4,
      currentStock: 12,
      estimatedDaysCover: 0.3,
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
   * `movingAverage30` dan `estimatedDaysCover` SENGAJA bukan integer: keduanya rata-rata,
   * bukan uang. Aturan "uang = integer" tidak berlaku di sini, dan memaksakannya akan
   * membulatkan "habis dalam 0,3 hari" menjadi "0 hari".
   */
  it("productForecast — angka pecahan diterima apa adanya", () => {
    const r = productForecastSchema.safeParse({
      productId: UUID_A,
      productName: "X",
      movingAverage30: 35.4,
      currentStock: 12,
      estimatedDaysCover: 0.34,
    });
    expect(r.success).toBe(true);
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
      creditBalance: 0,
      netReceivable: 0,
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
