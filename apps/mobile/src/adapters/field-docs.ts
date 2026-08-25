import { kunciStok } from "@/src/core/ports";
import type { FieldDocsCachePort, StockSnapshotPort, TripContextPort } from "@/src/core/ports";
import {
  activitiesDao,
  cargoShipmentsDao,
  focDao,
  invoicesDao,
  quotationsDao,
  receiptsDao,
  stockBalancesDao,
  stockTitipsDao,
  topupRequestsDao,
  tripExpensesDao,
  tripsDao,
} from "@/src/db/dao";

/**
 * Adapter dokumen lapangan: memasang DAO ke port milik core.
 *
 * Lapisan setipis ini ada karena alasan yang sama dengan `adapters/outbox.ts` — kecocokan
 * bentuk yang KEBETULAN bukan kontrak. Menyuntikkan DAO langsung sebagai port membuat
 * perubahan tabel diam-diam mengubah arti port yang menjaga integritas stok; dengan
 * adapter, yang gagal adalah berkas ini, di satu tempat, saat kompilasi.
 */

/**
 * Konteks trip untuk usecase.
 *
 * `vanLocationId` dan `status` yang kosong DIPERLAKUKAN sebagai "tidak ada trip", bukan
 * dibiarkan lolos: baris cache lama (hasil pull sebelum tabel diperluas) hanya punya
 * working-set §15.1, dan meloloskannya berarti usecase mengira ada trip berjalan lalu
 * mengirim mutasi ke trip yang statusnya tak pernah diketahui. Sales lebih baik melihat
 * "belum ada trip" dan menarik-segarkan, daripada mengantre mutasi yang pasti ditolak.
 */
export const tripContext: TripContextPort = {
  current: () => {
    const trip = tripsDao.getCurrent();
    if (!trip || !trip.vanLocationId) return null;
    return { id: trip.id, vanLocationId: trip.vanLocationId, status: trip.status };
  },
};

/**
 * Saldo van dari cache `/stock/balances` — lihat `StockSnapshotPort` untuk alasan
 * "hanya GOOD" dan untuk batas ketelitiannya.
 */
export const stockSnapshot: StockSnapshotPort = {
  qtyByProductCondition: (locationId) => {
    const peta: Record<string, number> = {};
    for (const baris of stockBalancesDao.listByLocation(locationId)) {
      const kunci = kunciStok(baris.productId, baris.condition);
      peta[kunci] = (peta[kunci] ?? 0) + baris.qty;
    }
    return peta;
  },
  applyDelta: (locationId, deltas) => stockBalancesDao.applyDelta(locationId, deltas),
};

export const fieldDocsCache: FieldDocsCachePort = {
  insertPendingActivity: (activity) => activitiesDao.insertPending(activity),
  findActivity: (id) => activitiesDao.find(id),
  insertPendingInvoice: (invoice) => invoicesDao.insertPending(invoice),
  listOutstandingInvoices: (outletId) =>
    invoicesDao
      .list()
      .filter(
        (invoice) =>
          invoice.outletId === outletId &&
          // Yang lunas & yang dibatalkan tak bisa menerima pembayaran; menawarkannya berarti
          // mengantre kiriman yang pasti ditolak server.
          invoice.status !== "PAID" &&
          invoice.status !== "VOID" &&
          // `?? 0`: sisanya OPSIONAL di tipe domain (dihitung backend). Baris yang tak
          // membawanya diperlakukan sebagai tak bersisa — menawarkannya berarti mengantre
          // pembayaran atas angka yang tak pernah diketahui perangkat ini.
          (invoice.outstandingAmount ?? 0) > 0,
      ),
  insertPendingQuotation: (quotation) => quotationsDao.insertPending(quotation),
  findQuotation: (id) => quotationsDao.find(id),
  findOpenQuotation: (outletId) =>
    quotationsDao
      .toDomain(quotationsDao.openQuery().all())
      .find((quotation) => quotation.outletId === outletId) ?? null,
  // Dua jalur, dua perilaku — dan justru di sini keduanya paling mudah tertukar: yang
  // di-balance DITANDAI (barisnya dokumen yang sudah terbit, riwayat menunjuknya), yang
  // dibatalkan DIBUANG (ia tak pernah sampai ke server).
  markQuotationReturned: (id) => quotationsDao.markReturned(id),
  unmarkQuotationReturned: (id) => quotationsDao.unmarkReturned(id),
  removePendingInvoice: (id) => invoicesDao.removePending(id),
  removeQuotation: (id) => quotationsDao.removeBalanced(id),
  removePendingActivity: (id) => activitiesDao.removePending(id),
  markActivityCompleted: (id, completedAt) => activitiesDao.markCompleted(id, completedAt),
  unmarkActivityCompleted: (id) => activitiesDao.unmarkCompleted(id),
  insertPendingFoc: (foc) => focDao.insertPending(foc),
  removePendingFoc: (id) => focDao.removePending(id),
  insertPendingReceipt: (receipt) => receiptsDao.insertPending(receipt),
  findReceipt: (id) => receiptsDao.find(id),
  removePendingReceipt: (id) => receiptsDao.removePending(id),
  // Alokasinya diserahkan apa adanya ke DAO: yang menghitung pembagiannya adalah usecase
  // (lewat `@anekasnack/calc`), dan menghitungnya lagi di sini melahirkan sumber kedua.
  shiftInvoicePaid: (lines, arah) => invoicesDao.shiftPaid([...lines], arah),
  insertPendingExpense: (expense) => tripExpensesDao.insertPending(expense),
  insertPendingTopup: (request) => topupRequestsDao.insertPending(request),
  insertPendingTitip: (titip) => stockTitipsDao.insertPending(titip),
  applyPendingTitipPickup: (titip) => stockTitipsDao.applyPending(titip),
  findTitip: (id) => stockTitipsDao.find(id),
  markCargoPickedUp: (shipmentId, pickup) => cargoShipmentsDao.markPickedUp(shipmentId, pickup),
  findCargo: (id) => cargoShipmentsDao.find(id),
};
