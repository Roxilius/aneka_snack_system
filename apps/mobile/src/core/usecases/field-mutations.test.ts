import { beforeEach, describe, expect, it } from "vitest";
import type { CargoShipment, StockTitip, StockTitipItem } from "@anekasnack/types";
import type { FieldDocsCachePort, TripContextPort } from "../ports";
import type { OutboxEntry } from "../types";
import { createTitip, type CreateTitipDeps } from "./create-titip";
import { fakeOutbox, fakeStock, frozenClock, seqId } from "./fakes";
import { pickupCargo } from "./pickup-cargo";
import { pickupTitip } from "./pickup-titip";
import { FieldMutationError, recordExpense } from "./record-expense";

/**
 * Empat mutasi lapangan (§6.2–6.4, §12).
 *
 * Yang diuji di sini bukan "apakah datanya tersimpan" melainkan hal-hal yang mustahil
 * dibuktikan lewat UI dengan biaya wajar: entity & endpoint outbox yang benar, penolakan
 * SEBELUM entri mengantre, aritmetika sisa titipan, dan penautan baris optimistic ke entri
 * outbox-nya. Ketiganya baru terasa salah jauh di kemudian hari — saat sales offline.
 */

/**
 * Id sengaja UUID sungguhan, bukan "TRIP1"/"P1": skema payload di `@anekasnack/contracts`
 * memvalidasi `uuidSchema`, jadi fixture berlabel pendek akan gagal karena alasan yang
 * TIDAK ada hubungannya dengan aturan yang sedang diuji.
 */
const TRIP = "70000000-0000-4000-8000-000000000001";
const VAN = "60000000-0000-4000-8000-000000000002";
const PRODUK = "30000000-0000-4000-8000-000000000001";
const TITIP_ID = "78000000-0000-4000-8000-000000000001";
const LOKASI_TITIP = "60000000-0000-4000-8000-000000000004";
const ITEM1 = "79000000-0000-4000-8000-000000000001";
const ITEM2 = "79000000-0000-4000-8000-000000000002";
const CARGO_ID = "76000000-0000-4000-8000-000000000001";

/* ── Test double ───────────────────────────────────────────────────────────────── */

function fakeTrip(over: Partial<ReturnType<TripContextPort["current"]>> = {}): TripContextPort {
  return {
    current: () => ({ id: TRIP, vanLocationId: VAN, status: "IN_PROGRESS", ...over }),
  };
}

const tripKosong: TripContextPort = { current: () => null };

interface FakeCache extends FieldDocsCachePort {
  activities: unknown[];
  expenses: unknown[];
  topups: unknown[];
  titips: StockTitip[];
  pickups: StockTitip[];
  cargoDitandai: string[];
}

function fakeCache(titips: StockTitip[] = [], cargos: CargoShipment[] = []): FakeCache {
  const cache: FakeCache = {
    activities: [],
    expenses: [],
    topups: [],
    titips: [],
    pickups: [],
    cargoDitandai: [],
    insertPendingActivity: (activity) => void cache.activities.push(activity),
    findActivity: () => null,
    removePendingActivity: (id) => {
      cache.activities = cache.activities.filter(
        (activity) => (activity as { id: string }).id !== id,
      );
    },
    insertPendingInvoice: () => undefined,
    removePendingInvoice: () => undefined,
    listOutstandingInvoices: () => [],
    listOutstandingWalkInInvoices: () => [],
    insertPendingReceipt: () => undefined,
    findReceipt: () => null,
    removePendingReceipt: () => undefined,
    insertPendingSwap: () => undefined,
    removePendingSwap: () => undefined,
    insertPendingOutlet: () => undefined,
    removePendingOutlet: () => undefined,
    markActivityCompleted: () => undefined,
    unmarkActivityCompleted: () => undefined,
    insertPendingFoc: () => undefined,
    removePendingFoc: () => undefined,
    shiftInvoicePaid: () => undefined,
    unmarkQuotationReturned: () => undefined,
    insertPendingQuotation: () => undefined,
    findQuotation: () => null,
    findOpenQuotation: () => null,
    markQuotationReturned: () => undefined,
    removeQuotation: () => undefined,
    insertPendingExpense: (expense) => void cache.expenses.push(expense),
    insertPendingTopup: (request) => void cache.topups.push(request),
    insertPendingTitip: (titip) => void cache.titips.push(titip),
    applyPendingTitipPickup: (titip) => void cache.pickups.push(titip),
    findTitip: (id) => titips.find((t) => t.id === id) ?? null,
    markCargoPickedUp: (id) => void cache.cargoDitandai.push(id),
    findCargo: (id) => cargos.find((c) => c.id === id) ?? null,
  };
  return cache;
}

function makeDeps(over: Partial<CreateTitipDeps> = {}): CreateTitipDeps {
  return {
    outbox: fakeOutbox(),
    cache: fakeCache(),
    trip: fakeTrip(),
    clock: frozenClock(),
    id: seqId(),
    // Saldo van berlimpah kecuali test-nya memang menguji pagar stok — lihat `fakeStock`.
    stock: fakeStock(),
    ...over,
  };
}

const pending = (deps: CreateTitipDeps): OutboxEntry[] => deps.outbox.listAll();

/* ── Biaya trip (§12.1) ───────────────────────────────────────────────────── */

describe("recordExpense", () => {
  it("mengantre ke EXPENSE /api/expenses dengan payload lengkap", () => {
    const deps = makeDeps();
    recordExpense(deps, { category: "FUEL", amount: 150_000 });

    const [entry] = pending(deps);
    expect(entry?.entity).toBe("EXPENSE");
    expect(entry?.endpoint).toBe("/api/expenses");
    expect(entry?.method).toBe("POST");
    expect(JSON.parse(entry?.payload ?? "{}")).toMatchObject({
      tripId: TRIP,
      category: "FUEL",
      amount: 150_000,
      createdTz: "Asia/Jakarta",
    });
  });

  /**
   * `createdTz` datang dari PERANGKAT, bukan server. Server berjalan di UTC, dan outbox
   * di-push belakangan — jadi zona yang dibaca di sisi mana pun selain di sini akan
   * merekam waktu sinkron, bukan waktu sales benar-benar membayar.
   */
  it("createdTz diambil dari zona perangkat, bukan zona server", () => {
    const deps = makeDeps({ clock: frozenClock("2026-08-13T02:00:00.000Z", "Asia/Makassar") });
    recordExpense(deps, { category: "FOOD", amount: 45_000 });
    expect(JSON.parse(pending(deps)[0]?.payload ?? "{}").createdTz).toBe("Asia/Makassar");
  });

  /**
   * Penolakan terjadi SEBELUM entri mengantre. Backend akan menolaknya juga, tetapi 5×
   * percobaan kemudian — jauh dari layar yang bisa memperbaikinya.
   */
  it("trip PLANNED ditolak, dan TIDAK meninggalkan entri di antrean", () => {
    const deps = makeDeps({ trip: fakeTrip({ status: "PLANNED" }) });
    expect(() => recordExpense(deps, { category: "FUEL", amount: 1000 })).toThrow(
      FieldMutationError,
    );
    expect(pending(deps)).toHaveLength(0);
  });

  it("tanpa trip berjalan ditolak", () => {
    const deps = makeDeps({ trip: tripKosong });
    expect(() => recordExpense(deps, { category: "FUEL", amount: 1000 })).toThrow(
      FieldMutationError,
    );
    expect(pending(deps)).toHaveLength(0);
  });

  it("nominal nol ditolak — biaya nol bukan pengeluaran", () => {
    const deps = makeDeps();
    expect(() => recordExpense(deps, { category: "FUEL", amount: 0 })).toThrow(FieldMutationError);
    expect(pending(deps)).toHaveLength(0);
  });

  /**
   * Baris optimistic ber-id `clientId` entri outbox. Tanpa penautan itu ia tak akan pernah
   * bisa dicocokkan dengan versi server — `POST /expenses` tidak menerima id dari klien —
   * dan `prunePending` kehilangan satu-satunya cara membuangnya.
   */
  it("id baris optimistic = clientId entri outbox", () => {
    const deps = makeDeps();
    const expense = recordExpense(deps, { category: "TOLL", amount: 25_000 });
    expect(expense.id).toBe(pending(deps)[0]?.clientId);
    expect((deps.cache as FakeCache).expenses).toHaveLength(1);
  });

  it("baris optimistic belum punya nomor dokumen maupun foto", () => {
    const deps = makeDeps();
    const expense = recordExpense(deps, { category: "PARKING", amount: 5_000 });
    expect(expense.docNo).toBe("");
    expect(expense.photoUrl).toBeNull();
  });
});

/* ── Titip (§6.4) ─────────────────────────────────────────────────────────── */

const titipItem = (over: Partial<StockTitipItem> = {}): StockTitipItem => ({
  packageLabel: "T-01",
  packageType: "PLASTIK",
  productId: PRODUK,
  condition: "GOOD",
  qty: 100,
  weightKg: 8,
  ...over,
});

describe("createTitip", () => {
  const input = {
    sourceLocationId: VAN,
    titipPlace: { name: "Warung Bu Sri", type: "OTHER" as const },
    items: [titipItem()],
  };

  it("mengantre ke TITIP /api/stock/titips", () => {
    const deps = makeDeps();
    createTitip(deps, input);
    const [entry] = pending(deps);
    expect(entry?.entity).toBe("TITIP");
    expect(entry?.endpoint).toBe("/api/stock/titips");
  });

  /**
   * Dua kardus berisi produk yang sama adalah bentuk yang BENAR; penggabungannya jadi
   * movement per (produk, kondisi) urusan backend. Menggabungkan di klien menghapus label
   * kemasan yang justru jadi alasan packing list ada (jebakan #7).
   */
  it("dua baris produk sama dikirim apa adanya, tidak digabung", () => {
    const deps = makeDeps();
    createTitip(deps, {
      ...input,
      items: [titipItem(), titipItem({ packageLabel: "T-02", qty: 30 })],
    });
    expect(JSON.parse(pending(deps)[0]?.payload ?? "{}").items).toHaveLength(2);
  });

  /**
   * Lokasi `CARGO_TITIP` DIBUAT-atau-DITEMUKAN server dari nama tempat, jadi perangkat
   * memang belum tahu id-nya. Mengarangnya membuat baris lokal menunjuk lokasi yang tak ada.
   */
  it("baris optimistic belum punya titipLocationId", () => {
    const deps = makeDeps();
    expect(createTitip(deps, input).titipLocationId).toBe("");
  });

  it("baris optimistic mulai OPEN dengan pickedQty nol", () => {
    const deps = makeDeps();
    const titip = createTitip(deps, input);
    expect(titip.status).toBe("OPEN");
    expect(titip.items[0]?.pickedQty).toBe(0);
  });

  it("trip PLANNED ditolak tanpa meninggalkan entri", () => {
    const deps = makeDeps({ trip: fakeTrip({ status: "PLANNED" }) });
    expect(() => createTitip(deps, input)).toThrow(FieldMutationError);
    expect(pending(deps)).toHaveLength(0);
  });

  it("tanpa barang ditolak", () => {
    const deps = makeDeps();
    expect(() => createTitip(deps, { ...input, items: [] })).toThrow(FieldMutationError);
    expect(pending(deps)).toHaveLength(0);
  });
});

/* ── Ambil titipan (§6.4) ─────────────────────────────────────────────────── */

describe("pickupTitip", () => {
  let titip: StockTitip;
  let deps: CreateTitipDeps;

  beforeEach(() => {
    titip = {
      id: TITIP_ID,
      tripId: TRIP,
      sourceLocationId: VAN,
      titipLocationId: LOKASI_TITIP,
      titipPlaceName: "Loket Sentral",
      titipedAt: "2026-08-12T04:00:00.000Z",
      notes: null,
      status: "OPEN",
      items: [
        titipItem({ id: ITEM1, qty: 100, pickedQty: 40 }),
        titipItem({ id: ITEM2, packageLabel: "T-02", qty: 30, pickedQty: 0 }),
      ],
      createdTz: "Asia/Jakarta",
    };
    deps = makeDeps({ cache: fakeCache([titip]) });
  });

  it("mengantre ke TITIP_PICKUP /api/stock/titip-pickups", () => {
    pickupTitip(deps, { titipId: TITIP_ID, items: [{ titipItemId: ITEM1, qty: 10 }] });
    const [entry] = pending(deps);
    expect(entry?.entity).toBe("TITIP_PICKUP");
    expect(entry?.endpoint).toBe("/api/stock/titip-pickups");
  });

  /**
   * Sisa sebanyak apa pun membuat dokumennya TETAP `OPEN` — barang perusahaan yang masih di
   * tempat orang lain tidak boleh hilang dari daftar (UC-O-17 Alt-A).
   */
  it("ambil sebagian: pickedQty naik, status tetap OPEN", () => {
    const hasil = pickupTitip(deps, { titipId: TITIP_ID, items: [{ titipItemId: ITEM1, qty: 10 }] });
    expect(hasil.items.find((i) => i.id === ITEM1)?.pickedQty).toBe(50);
    expect(hasil.status).toBe("OPEN");
  });

  it("status jadi PICKED_UP hanya saat SELURUH baris habis", () => {
    const hasil = pickupTitip(deps, {
      titipId: TITIP_ID,
      items: [
        { titipItemId: ITEM1, qty: 60 },
        { titipItemId: ITEM2, qty: 30 },
      ],
    });
    expect(hasil.status).toBe("PICKED_UP");
  });

  /**
   * Melebihi sisa ditolak SEBELUM satu pun angka bergerak. Pengambilan separuh jadi
   * meninggalkan `pickedQty` yang tak cocok dengan stok mana pun, dan sales tidak punya
   * cara membatalkannya dari lapangan.
   */
  it("melebihi sisa ditolak, dan tidak ada yang tercatat", () => {
    expect(() =>
      pickupTitip(deps, { titipId: TITIP_ID, items: [{ titipItemId: ITEM1, qty: 61 }] }),
    ).toThrow(/Sisa titipan hanya 60/);
    expect(pending(deps)).toHaveLength(0);
    expect((deps.cache as FakeCache).pickups).toHaveLength(0);
  });

  it("satu baris melebihi sisa membatalkan SELURUH permintaan", () => {
    expect(() =>
      pickupTitip(deps, {
        titipId: TITIP_ID,
        items: [
          { titipItemId: ITEM1, qty: 10 },
          { titipItemId: ITEM2, qty: 999 },
        ],
      }),
    ).toThrow(FieldMutationError);
    expect(pending(deps)).toHaveLength(0);
  });

  it("baris yang bukan milik dokumen ini ditolak", () => {
    expect(() =>
      pickupTitip(deps, { titipId: TITIP_ID, items: [{ titipItemId: "79000000-0000-4000-8000-0000000000ff", qty: 1 }] }),
    ).toThrow(FieldMutationError);
  });

  it("titipan yang sudah habis diambil ditolak", () => {
    const habis: StockTitip = { ...titip, status: "PICKED_UP" };
    const d = makeDeps({ cache: fakeCache([habis]) });
    expect(() => pickupTitip(d, { titipId: TITIP_ID, items: [{ titipItemId: ITEM1, qty: 1 }] })).toThrow(
      FieldMutationError,
    );
  });

  it("titipan yang tak dikenal perangkat ditolak", () => {
    expect(() =>
      pickupTitip(deps, { titipId: "78000000-0000-4000-8000-0000000000ff", items: [{ titipItemId: ITEM1, qty: 1 }] }),
    ).toThrow(FieldMutationError);
  });
});

/* ── Ambil cargo (§6.2) ───────────────────────────────────────────────────── */

describe("pickupCargo", () => {
  const shipment: CargoShipment = {
    id: CARGO_ID,
    docNo: "CG-0826-000001",
    tripId: TRIP,
    topupRequestId: null,
    expedition: "JNE",
    trackingNo: null,
    destinationCity: "Bireuen",
    destinationLoket: null,
    shippedAt: "2026-08-12T02:00:00.000Z",
    estimatedArrivalAt: null,
    totalWeightKg: 12.5,
    status: "IN_TRANSIT",
    notes: null,
    items: [],
    createdTz: "Asia/Jakarta",
  };

  const diterima = [{ productId: PRODUK, qty: 178, condition: "GOOD" as const }];

  it("mengantre ke CARGO_PICKUP dengan id shipment di URL, bukan di body", () => {
    const deps = makeDeps({ cache: fakeCache([], [shipment]) });
    pickupCargo(deps, { shipmentId: CARGO_ID, receivedItems: diterima });

    const [entry] = pending(deps);
    expect(entry?.entity).toBe("CARGO_PICKUP");
    expect(entry?.endpoint).toBe(`/api/cargo/shipments/${CARGO_ID}/pickup`);
    expect(JSON.parse(entry?.payload ?? "{}")).not.toHaveProperty("shipmentId");
  });

  /** Server menentukan van dari trip; klien yang menyebutnya membuka peluang salah van. */
  it("payload TIDAK membawa vanLocationId", () => {
    const deps = makeDeps({ cache: fakeCache([], [shipment]) });
    pickupCargo(deps, { shipmentId: CARGO_ID, receivedItems: diterima });
    expect(JSON.parse(pending(deps)[0]?.payload ?? "{}")).not.toHaveProperty("vanLocationId");
  });

  it("menandai kiriman PICKED_UP secara lokal", () => {
    const cache = fakeCache([], [shipment]);
    const deps = makeDeps({ cache });
    expect(pickupCargo(deps, { shipmentId: CARGO_ID, receivedItems: diterima }).status).toBe(
      "PICKED_UP",
    );
    expect(cache.cargoDitandai).toEqual([CARGO_ID]);
  });

  /** Tidak ada status `ARRIVED` (dibuang 19 Jul 2026): hanya `IN_TRANSIT` yang bisa diambil. */
  it("kiriman yang sudah diambil ditolak tanpa meninggalkan entri", () => {
    const deps = makeDeps({
      cache: fakeCache([], [{ ...shipment, status: "PICKED_UP" }]),
    });
    expect(() => pickupCargo(deps, { shipmentId: CARGO_ID, receivedItems: diterima })).toThrow(
      FieldMutationError,
    );
    expect(pending(deps)).toHaveLength(0);
  });

  it("kiriman yang tak dikenal perangkat ditolak", () => {
    const deps = makeDeps({ cache: fakeCache([], [shipment]) });
    expect(() => pickupCargo(deps, { shipmentId: "76000000-0000-4000-8000-0000000000ff", receivedItems: diterima })).toThrow(
      FieldMutationError,
    );
  });

  it("tanpa barang diterima ditolak", () => {
    const deps = makeDeps({ cache: fakeCache([], [shipment]) });
    expect(() => pickupCargo(deps, { shipmentId: CARGO_ID, receivedItems: [] })).toThrow(
      FieldMutationError,
    );
    expect(pending(deps)).toHaveLength(0);
  });
});
