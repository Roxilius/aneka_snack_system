import { describe, expect, it } from "vitest";
import type { CargoShipment, Expense, StockTitip, TopupRequest } from "@anekasnack/types";
import type {
  CargoShipmentRow,
  StockTitipRow,
  TopupRequestRow,
  TripExpenseRow,
} from "../schema/field-docs";
import {
  cargoToDomain,
  cargoToRow,
  cargosToDomain,
  expenseToDomain,
  expenseToRow,
  expensesToDomain,
  sisaTitipItem,
  titipMasihAdaSisa,
  titipToDomain,
  titipToRow,
  titipsToDomain,
  topupToDomain,
  topupToRow,
  topupsToDomain,
} from "./field-docs.mapper";

// ── Biaya trip (§12) ─────────────────────────────────────────────────────────
function expenseRow(over: Partial<TripExpenseRow> = {}): TripExpenseRow {
  return {
    id: "E1",
    docNo: "EX-0826-000001",
    tripId: "T1",
    category: "FUEL",
    amount: 150_000,
    spentAt: "2026-08-13T02:00:00",
    notes: null,
    createdTz: "Asia/Jakarta",
    clientId: null,
    synced: true,
    ...over,
  };
}

describe("expenseToDomain", () => {
  it("memetakan baris biaya ke domain", () => {
    const expense = expenseToDomain(expenseRow());
    expect(expense.amount).toBe(150_000);
    expect(expense.category).toBe("FUEL");
  });

  /**
   * Baris optimistic belum punya nomor dokumen — server yang menerbitkannya. `""` dipilih
   * ketimbang undefined supaya tipe domainnya utuh dan layar cukup memeriksa kekosongan,
   * bukan menangani dua bentuk.
   */
  it("baris optimistic tanpa docNo terbaca sebagai string kosong", () => {
    expect(expenseToDomain(expenseRow({ docNo: null, synced: false })).docNo).toBe("");
  });

  /** Backend JSON-only; mengarang URL foto membuat layar menampilkan struk yang tak bisa dibuka. */
  it("photoUrl selalu null — backend belum punya penyimpanan berkas", () => {
    expect(expenseToDomain(expenseRow()).photoUrl).toBeNull();
  });

  it("tidak membocorkan kolom cache perangkat", () => {
    expect(expenseToDomain(expenseRow({ synced: false }))).not.toHaveProperty("synced");
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(
      expensesToDomain([expenseRow({ id: "A" }), expenseRow({ id: "B" })]).map((e) => e.id),
    ).toEqual(["A", "B"]);
  });
});

describe("expenseToRow", () => {
  const expense: Expense = {
    id: "E1",
    docNo: "EX-0826-000001",
    tripId: "T1",
    category: "FOOD",
    amount: 45_000,
    photoUrl: null,
    spentAt: "2026-08-13T05:00:00",
    notes: "Makan siang",
    createdTz: "Asia/Makassar",
  };

  /**
   * `synced` PARAMETER, bukan konstanta `true`: mapper ini melayani dua penulis — hasil
   * baca online dan baris optimistic yang masih mengantre. Menanam `true` membuat baris
   * yang belum terkirim tampak sudah tersimpan di server.
   */
  it("menandai baris optimistic sebagai belum tersinkron", () => {
    expect(expenseToRow(expense, false).synced).toBe(false);
    expect(expenseToRow(expense).synced).toBe(true);
  });

  it("docNo kosong disimpan null, bukan string kosong", () => {
    expect(expenseToRow({ ...expense, docNo: "" }).docNo).toBeNull();
  });

  it("round-trip domain → row → domain mempertahankan seluruh medan", () => {
    expect(expenseToDomain(expenseToRow(expense) as TripExpenseRow)).toEqual(expense);
  });

  it("zona dokumen dibawa apa adanya, tidak dipaksa ke WIB", () => {
    expect(expenseToRow(expense).createdTz).toBe("Asia/Makassar");
  });
});

// ── Top-up (§6.3) ────────────────────────────────────────────────────────────
function topupRow(over: Partial<TopupRequestRow> = {}): TopupRequestRow {
  return {
    id: "TP1",
    tripId: "T1",
    requestedByUserId: "U1",
    requestedByUserName: "Budi Sales",
    destination: "Loket Bireuen",
    notes: null,
    status: "PENDING",
    rejectReason: null,
    cargoShipmentId: null,
    requestedAt: "2026-08-13T01:00:00",
    items: JSON.stringify([{ id: "I1", productId: "P1", qty: 120, fulfilledQty: 0 }]),
    createdTz: "Asia/Jakarta",
    clientId: null,
    synced: true,
    ...over,
  };
}

describe("topupToDomain", () => {
  it("memetakan permintaan top-up beserta barisnya", () => {
    const topup = topupToDomain(topupRow());
    expect(topup.status).toBe("PENDING");
    expect(topup.items).toHaveLength(1);
    expect(topup.items[0]?.fulfilledQty).toBe(0);
  });

  it("items JSON rusak tidak melempar — daftar jadi kosong", () => {
    expect(topupToDomain(topupRow({ items: "{bukan json" })).items).toEqual([]);
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(topupsToDomain([topupRow({ id: "A" }), topupRow({ id: "B" })]).map((t) => t.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("topupToRow", () => {
  const topup: TopupRequest = {
    id: "TP1",
    tripId: "T1",
    requestedByUserId: "U1",
    requestedByUserName: "Budi Sales",
    destination: "Loket Bireuen",
    notes: null,
    status: "PENDING",
    rejectReason: null,
    cargoShipmentId: null,
    requestedAt: "2026-08-13T01:00:00",
    items: [{ id: "I1", productId: "P1", qty: 120, fulfilledQty: 0 }],
    createdTz: "Asia/Jakarta",
  };

  it("round-trip domain → row → domain mempertahankan barisnya", () => {
    expect(topupToDomain(topupToRow(topup) as TopupRequestRow)).toEqual(topup);
  });

  it("menandai baris optimistic sebagai belum tersinkron", () => {
    expect(topupToRow(topup, false).synced).toBe(false);
  });
});

// ── Cargo (§6.2) ─────────────────────────────────────────────────────────────
function cargoRow(over: Partial<CargoShipmentRow> = {}): CargoShipmentRow {
  return {
    id: "CG1",
    docNo: "CG-0826-000001",
    tripId: "T1",
    topupRequestId: null,
    expedition: "JNE",
    trackingNo: null,
    destinationCity: "Bireuen",
    destinationLoket: null,
    shippedAt: "2026-08-12T02:00:00",
    estimatedArrivalAt: null,
    totalWeightKg: 12.5,
    status: "IN_TRANSIT",
    notes: null,
    items: JSON.stringify([
      { id: "K1", packageLabel: "A-01", packageType: "KARDUS", productId: "P1", qty: 100, condition: "GOOD", weightKg: 8 },
    ]),
    pickedAt: null,
    pickupNotes: null,
    receivedItems: null,
    createdTz: "Asia/Jakarta",
    synced: true,
    ...over,
  };
}

describe("cargoToDomain", () => {
  it("memetakan kiriman beserta packing list-nya", () => {
    const cargo = cargoToDomain(cargoRow());
    expect(cargo.status).toBe("IN_TRANSIT");
    expect(cargo.items[0]?.packageLabel).toBe("A-01");
  });

  /** Berat kilogram PECAHAN — tidak boleh ikut aturan integer Rupiah. */
  it("totalWeightKg mempertahankan pecahan", () => {
    expect(cargoToDomain(cargoRow()).totalWeightKg).toBe(12.5);
  });

  it("items JSON rusak tidak melempar", () => {
    expect(cargoToDomain(cargoRow({ items: "rusak" })).items).toEqual([]);
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(cargosToDomain([cargoRow({ id: "A" }), cargoRow({ id: "B" })]).map((c) => c.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("cargoToRow", () => {
  const cargo: CargoShipment = {
    id: "CG1",
    docNo: "CG-0826-000001",
    tripId: "T1",
    topupRequestId: null,
    expedition: "JNE",
    trackingNo: null,
    destinationCity: "Bireuen",
    destinationLoket: null,
    shippedAt: "2026-08-12T02:00:00",
    estimatedArrivalAt: null,
    totalWeightKg: 12.5,
    status: "PICKED_UP",
    notes: null,
    items: [
      {
        id: "K1",
        packageLabel: "A-01",
        packageType: "KARDUS",
        productId: "P1",
        qty: 100,
        condition: "GOOD",
        weightKg: 8,
      },
    ],
    pickedAt: "2026-08-12T06:00:00",
    pickupNotes: "Satu kardus kurang isi",
    // Per (produk, kondisi) dan tanpa `shippedQty`/`variance`: bentuk yang lahir OFFLINE.
    // Keduanya milik server dan baru terisi pada pembacaan online berikutnya.
    receivedItems: [{ productId: "P1", condition: "GOOD", qty: 88 }],
    createdTz: "Asia/Jakarta",
  };

  it("round-trip domain → row → domain mempertahankan packing list & jumlah terima", () => {
    expect(cargoToDomain(cargoToRow(cargo) as CargoShipmentRow)).toEqual(cargo);
  });
});

// ── Titip (§6.4) ─────────────────────────────────────────────────────────────
function titipRow(over: Partial<StockTitipRow> = {}): StockTitipRow {
  return {
    id: "TT1",
    tripId: "T1",
    sourceLocationId: "V1",
    titipLocationId: "L9",
    titipPlaceName: "Loket Sentral Bireuen",
    titipedAt: "2026-08-13T04:30:00",
    notes: null,
    status: "OPEN",
    items: JSON.stringify([
      {
        id: "TI1",
        packageLabel: "T-01",
        packageType: "PLASTIK",
        productId: "P3",
        condition: "GOOD",
        qty: 100,
        pickedQty: 40,
        weightKg: 8,
      },
    ]),
    createdTz: "Asia/Jakarta",
    clientId: null,
    synced: true,
    ...over,
  };
}

describe("titipToDomain", () => {
  it("memetakan titipan beserta barisnya", () => {
    const titip = titipToDomain(titipRow());
    expect(titip.status).toBe("OPEN");
    expect(titip.titipPlaceName).toBe("Loket Sentral Bireuen");
    expect(titip.items[0]?.pickedQty).toBe(40);
  });

  it("items JSON rusak tidak melempar", () => {
    expect(titipToDomain(titipRow({ items: "[" })).items).toEqual([]);
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(titipsToDomain([titipRow({ id: "A" }), titipRow({ id: "B" })]).map((t) => t.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("titipToRow", () => {
  const titip: StockTitip = {
    id: "TT1",
    tripId: "T1",
    sourceLocationId: "V1",
    titipLocationId: "L9",
    titipPlaceName: "Loket Sentral Bireuen",
    titipedAt: "2026-08-13T04:30:00",
    notes: null,
    status: "OPEN",
    items: [
      {
        id: "TI1",
        packageLabel: "T-01",
        packageType: "PLASTIK",
        productId: "P3",
        condition: "GOOD",
        qty: 100,
        pickedQty: 40,
        weightKg: 8,
      },
    ],
    createdTz: "Asia/Jakarta",
  };

  it("round-trip domain → row → domain mempertahankan barisnya", () => {
    expect(titipToDomain(titipToRow(titip) as StockTitipRow)).toEqual(titip);
  });

  /**
   * Dua baris untuk produk yang SAMA adalah bentuk yang benar (dua kardus di satu tempat).
   * Menggabungkannya di sini akan menghapus label kemasan yang justru jadi alasan packing
   * list ada — penggabungan hanya terjadi di sisi movement, dan itu urusan backend.
   */
  it("dua baris produk sama disimpan apa adanya, tidak digabung", () => {
    const dua: StockTitip = {
      ...titip,
      items: [
        { ...titip.items[0]!, id: "TI1", packageLabel: "T-01", qty: 100 },
        { ...titip.items[0]!, id: "TI2", packageLabel: "T-02", qty: 30 },
      ],
    };
    expect(titipToDomain(titipToRow(dua) as StockTitipRow).items).toHaveLength(2);
  });
});

describe("sisa titipan", () => {
  const item = {
    id: "TI1",
    productId: "P3",
    condition: "GOOD" as const,
    qty: 100,
    pickedQty: 40,
  };

  it("sisa = qty − pickedQty", () => {
    expect(sisaTitipItem(item)).toBe(60);
  });

  /** `pickedQty` boleh absen (belum pernah diambil) — sisanya berarti seluruh qty. */
  it("pickedQty absen dihitung nol, bukan NaN", () => {
    expect(sisaTitipItem({ ...item, pickedQty: undefined })).toBe(100);
  });

  it("titipan bersisa terbaca masih ada sisa", () => {
    const titip = titipToDomain(titipRow());
    expect(titipMasihAdaSisa(titip)).toBe(true);
  });

  it("titipan yang seluruh barisnya habis tidak lagi bersisa", () => {
    const habis = titipToDomain(
      titipRow({ items: JSON.stringify([{ ...item, pickedQty: 100 }]) }),
    );
    expect(titipMasihAdaSisa(habis)).toBe(false);
  });
});
