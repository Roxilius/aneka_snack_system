import { eq } from "drizzle-orm";
import type { OutboxEntry } from "@/src/core/types";
import { db } from "../client";
import { outbox } from "../schema/outbox";
import { outboxToDomainList, outboxToRow } from "../mappers/outbox.mapper";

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

  /** Row hasil `pendingQuery()` → domain. Dipakai hook reaktif. */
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

  countPending(): number {
    return this.listPending().length;
  },
};
