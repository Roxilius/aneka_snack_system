import { eq } from "drizzle-orm";
import { db } from "../client";
import { syncMeta } from "../schema/sync-meta";

const SYNCED_AT = "syncedAt";

export const syncMetaDao = {
  get(key: string): string | null {
    const row = db.select().from(syncMeta).where(eq(syncMeta.key, key)).get();
    return row?.value ?? null;
  },

  set(key: string, value: string): void {
    db.insert(syncMeta).values({ key, value }).onConflictDoUpdate({ target: syncMeta.key, set: { value } }).run();
  },

  getSyncedAt(): string | null {
    return this.get(SYNCED_AT);
  },

  setSyncedAt(value: string): void {
    this.set(SYNCED_AT, value);
  },
};
