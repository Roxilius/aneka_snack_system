import { db, useMigrations } from "@/src/db/client";
import migrations from "@/src/db/migrations/migrations";

/**
 * Jalankan migrasi Drizzle saat app start (hook). `migrations` = bundle drizzle-kit
 * (0000_init.sql + journal). Skema/DAO tak berubah saat swap driver (lihat db/client.ts).
 */
export function useDatabaseMigrations(): { success: boolean; error?: Error } {
  return useMigrations(db, migrations);
}
