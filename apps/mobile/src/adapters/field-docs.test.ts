import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CargoShipment, Expense, StockTitip, TopupRequest, Trip } from "@anekasnack/types";

/**
 * Dua port dipasang dengan tangan ke lima DAO, dan wiring seperti itu diam-diam melenceng:
 * satu baris tertukar (`insertPendingTitip` → `applyPending`) tetap ter-compile karena
 * tanda tangannya identik, dan gejalanya baru muncul sebagai "penitipan baru menimpa
 * titipan lama" — di lapangan, offline, tanpa jejak.
 *
 * DAO di-mock supaya test tetap murni Node: tanpa SQLite, tanpa emulator.
 */
vi.mock("@/src/db/dao", () => ({
  tripsDao: { getCurrent: vi.fn() },
  tripExpensesDao: { insertPending: vi.fn() },
  topupRequestsDao: { insertPending: vi.fn() },
  stockTitipsDao: { insertPending: vi.fn(), applyPending: vi.fn(), find: vi.fn() },
  cargoShipmentsDao: { markPickedUp: vi.fn(), find: vi.fn() },
}));

const { tripsDao, tripExpensesDao, topupRequestsDao, stockTitipsDao, cargoShipmentsDao } =
  await import("@/src/db/dao");
const { fieldDocsCache, tripContext } = await import("./field-docs");

const tripLengkap: Trip = {
  id: "T1",
  routeId: "R1",
  routeName: "Rute Aceh",
  salesUserId: "U1",
  salesUserName: "Budi Sales",
  vanLocationId: "V1",
  status: "IN_PROGRESS",
  plannedStartDate: "2026-08-20",
  plannedEndDate: null,
  actualStartAt: null,
  actualEndAt: null,
  notes: null,
  createdTz: "Asia/Jakarta",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("tripContext — konteks trip untuk usecase", () => {
  it("memproyeksikan trip ke bentuk sempit yang dibutuhkan usecase", () => {
    vi.mocked(tripsDao.getCurrent).mockReturnValue(tripLengkap);

    expect(tripContext.current()).toEqual({
      id: "T1",
      vanLocationId: "V1",
      status: "IN_PROGRESS",
    });
  });

  it("tanpa trip aktif menjawab null", () => {
    vi.mocked(tripsDao.getCurrent).mockReturnValue(null);
    expect(tripContext.current()).toBeNull();
  });

  /**
   * Penjaga yang paling mudah terlewat. Baris cache lama (hasil pull sebelum tabel
   * diperluas) hanya punya working-set §15.1 — tanpa `vanLocationId`. Meloloskannya berarti
   * usecase mengira ada trip berjalan lalu mengantre mutasi ke trip yang van-nya tak
   * diketahui; sales lebih baik melihat "belum ada trip" dan menarik-segarkan.
   */
  it("trip tanpa vanLocationId diperlakukan sebagai TIDAK ADA trip", () => {
    vi.mocked(tripsDao.getCurrent).mockReturnValue({ ...tripLengkap, vanLocationId: "" });
    expect(tripContext.current()).toBeNull();
  });
});

describe("fieldDocsCache — pemetaan port → DAO", () => {
  const expense = { id: "E1" } as Expense;
  const topup = { id: "TP1" } as TopupRequest;
  const titip = { id: "TT1" } as StockTitip;
  const cargo = { id: "CG1" } as CargoShipment;

  it("biaya baru masuk lewat insertPending", () => {
    fieldDocsCache.insertPendingExpense(expense);
    expect(tripExpensesDao.insertPending).toHaveBeenCalledWith(expense);
  });

  it("top-up baru masuk lewat insertPending", () => {
    fieldDocsCache.insertPendingTopup(topup);
    expect(topupRequestsDao.insertPending).toHaveBeenCalledWith(topup);
  });

  /**
   * Dua jalur titip yang WAJIB tetap terpisah: `insertPending` melahirkan dokumen baru,
   * `applyPending` memperbarui yang sudah ada. Tertukar, penitipan baru akan menimpa
   * titipan yang masih menunggu diambil.
   */
  it("penitipan BARU dan pengambilan-sebagian memakai jalur DAO yang berbeda", () => {
    fieldDocsCache.insertPendingTitip(titip);
    expect(stockTitipsDao.insertPending).toHaveBeenCalledWith(titip);
    expect(stockTitipsDao.applyPending).not.toHaveBeenCalled();

    vi.clearAllMocks();

    fieldDocsCache.applyPendingTitipPickup(titip);
    expect(stockTitipsDao.applyPending).toHaveBeenCalledWith(titip);
    expect(stockTitipsDao.insertPending).not.toHaveBeenCalled();
  });

  it("pencarian titipan diteruskan apa adanya", () => {
    vi.mocked(stockTitipsDao.find).mockReturnValue(titip);
    expect(fieldDocsCache.findTitip("TT1")).toBe(titip);
    expect(stockTitipsDao.find).toHaveBeenCalledWith("TT1");
  });

  /**
   * Jumlah terima ikut diteruskan, dan itu yang paling mudah hilang lagi: adapter yang
   * hanya mengoper `shipmentId` tetap ter-compile bila DAO-nya menerima parameter kedua
   * opsional, dan gejalanya baru muncul sebagai riwayat yang tak pernah menyebut selisih.
   */
  it("pengambilan cargo menandai kiriman BESERTA jumlah terimanya", () => {
    const pickup = {
      pickedAt: "2026-08-20T02:00:00.000Z",
      notes: "kardus B basah",
      receivedItems: [{ productId: "P1", condition: "GOOD" as const, qty: 50 }],
    };
    fieldDocsCache.markCargoPickedUp("CG1", pickup);
    expect(cargoShipmentsDao.markPickedUp).toHaveBeenCalledWith("CG1", pickup);
  });

  it("pencarian kiriman diteruskan apa adanya", () => {
    vi.mocked(cargoShipmentsDao.find).mockReturnValue(cargo);
    expect(fieldDocsCache.findCargo("CG1")).toBe(cargo);
    expect(cargoShipmentsDao.find).toHaveBeenCalledWith("CG1");
  });
});
