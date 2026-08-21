import type { OutboxPort } from "@/src/core/ports";
import { outboxDao } from "@/src/db/dao";

/**
 * Adapter outbox: memasang `db/dao/outbox.dao` ke `OutboxPort` milik core.
 *
 * Sebelumnya DAO disuntikkan LANGSUNG sebagai port dan cocok hanya karena bentuk barisnya
 * kebetulan sama dengan `OutboxEntry`. Adapter setipis ini membuat kecocokan itu menjadi
 * pernyataan yang diperiksa compiler di SATU tempat: kalau tabel berubah, yang gagal
 * adalah file ini — bukan diam-diam mengubah arti port yang menjaga idempotensi push.
 *
 * Pemetaan row ⇄ domain sendiri ada di `db/mappers/outbox.mapper.ts` (murni + ber-test).
 */
export const outboxAdapter: OutboxPort = {
  listAll: () => outboxDao.listAll(),
  enqueue: (entry) => outboxDao.enqueue(entry),
  update: (entry) => outboxDao.update(entry),
  find: (clientId) => outboxDao.find(clientId),
  remove: (clientId) => outboxDao.remove(clientId),
};
