import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Metadata sync (mis. syncedAt terakhir dari `/sync/pull`). Key-value sederhana. */
export const syncMeta = sqliteTable("sync_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type SyncMetaRow = typeof syncMeta.$inferSelect;
