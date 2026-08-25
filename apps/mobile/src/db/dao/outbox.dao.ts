import { eq, gte } from "drizzle-orm";
import type { OutboxEntry } from "@/src/core/types";
import { db } from "../client";
import { outbox } from "../schema/outbox";
import { outboxToDomain, outboxToDomainList, outboxToRow } from "../mappers/outbox.mapper";

/**
 * DAO outbox mutasi offline. Sumber kebenaran tunggal antrian push (§15.2–15.3).
 *
 * KONTRAK: keluaran DAO adalah `OutboxEntry` (domain `core/types`), bukan `OutboxRow`.
 * Yang memasangnya ke `OutboxPort` adalah `src/adapters/outbox.ts` — DAO ini tidak
 * mengenal port, dan usecase tidak mengenal SQLite.
 */
export const outboxDao = {
  listAll(): OutboxEntry[] {
    return outboxToDomainList(db.select().from(outbox).all());
  },

  /**
   * Query entri pending yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`.
   * Tanpa ini hook terpaksa menyusun query sendiri dan menembus lapisan DAO.
   */
  pendingQuery() {
    return db.select().from(outbox).where(eq(outbox.status, "pending"));
  },

  /**
   * Query entri yang MENYERAH — payload rusak (`PermanentDispatchError`) atau lima kali
   * percobaan habis. Ia tidak akan pernah terkirim sendiri, jadi ia harus bisa dilihat:
   * tanpa query ini satu-satunya tanda bahwa sebuah catatan lapangan hilang adalah
   * ketiadaannya di laporan bulan depan.
   */
  needsReviewQuery() {
    return db.select().from(outbox).where(eq(outbox.status, "needs_review"));
  },

  /**
   * Query SELURUH entri sejak sebuah waktu — termasuk yang sudah `synced`.
   *
   * Dibutuhkan potret kunjungan per outlet di tab Sinkron: langkah yang SUDAH terkirim
   * hanya bisa dikenali dari entrinya, dan entri itu tidak muncul di `pendingQuery()`
   * maupun `needsReviewQuery()`. Dibatasi waktu, bukan diambil semua, karena baris outbox
   * tidak pernah dipangkas — setelah beberapa bulan, "semua" berarti seluruh riwayat
   * perangkat, dilanggan reaktif, demi enam titik kemajuan di satu kartu.
   *
   * Pemanggilnya WAJIB melewatkan `deps: [sinceIso]` ke `useLiveQuery`. Aturan yang sama
   * dengan `stockBalancesDao.balancesQuery`, dan sebabnya sudah terbukti mahal sekali:
   * langganan dirakit SEKALI dari query yang diterimanya, jadi tanpa deps ia menempel pada
   * nilai render pertama — yang di sini adalah string kosong, sebab trip berjalan baru
   * termuat sesudahnya.
   */
  sinceQuery(sinceIso: string) {
    return db.select().from(outbox).where(gte(outbox.createdAt, sinceIso));
  },

  /** Row hasil `pendingQuery()`/`needsReviewQuery()` → domain. Dipakai hook reaktif. */
  toDomain: outboxToDomainList,

  listPending(): OutboxEntry[] {
    return outboxToDomainList(this.pendingQuery().all());
  },

  enqueue(entry: OutboxEntry): void {
    db.insert(outbox).values(outboxToRow(entry)).run();
  },

  update(entry: OutboxEntry): void {
    db.update(outbox).set(outboxToRow(entry)).where(eq(outbox.clientId, entry.clientId)).run();
  },

  /**
   * Satu entri menurut `clientId`. `null` = sudah tidak ada — keadaan yang SAH, bukan
   * kerusakan: entri bisa terkirim (lalu dibersihkan) di antara saat layar merendernya
   * dan saat penggunanya menekan tombol.
   */
  find(clientId: string): OutboxEntry | null {
    const row = db.select().from(outbox).where(eq(outbox.clientId, clientId)).get();
    return row ? outboxToDomain(row) : null;
  },

  /**
   * SATU-SATUNYA `db.delete(outbox)` di repo — pembatalan entri antrean oleh pemiliknya
   * sendiri (tab Sinkron).
   *
   * Aman terhadap siklus push yang sedang berjalan tanpa kunci apa pun: `pushOutbox`
   * bekerja atas SALINAN daftar lalu menutup tiap entri dengan `UPDATE … WHERE client_id`,
   * dan update atas baris yang sudah hilang tidak mencocokkan apa-apa. Baris yang
   * dibatalkan karena itu tidak bisa hidup kembali sebagai `synced`. Yang tetap dijaga di
   * LAYAR adalah pembatalan di tengah pengiriman — entri yang sudah terlanjur sampai ke
   * server tak lagi bisa ditarik dari sini, jadi tombolnya mati selama push berjalan.
   */
  remove(clientId: string): void {
    db.delete(outbox).where(eq(outbox.clientId, clientId)).run();
  },

  countPending(): number {
    return this.listPending().length;
  },
};
