import type { FieldDocsCachePort, TripContextPort } from "@/src/core/ports";
import {
  cargoShipmentsDao,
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

export const fieldDocsCache: FieldDocsCachePort = {
  insertPendingExpense: (expense) => tripExpensesDao.insertPending(expense),
  insertPendingTopup: (request) => topupRequestsDao.insertPending(request),
  insertPendingTitip: (titip) => stockTitipsDao.insertPending(titip),
  applyPendingTitipPickup: (titip) => stockTitipsDao.applyPending(titip),
  findTitip: (id) => stockTitipsDao.find(id),
  markCargoPickedUp: (shipmentId) => cargoShipmentsDao.markPickedUp(shipmentId),
  findCargo: (id) => cargoShipmentsDao.find(id),
};
