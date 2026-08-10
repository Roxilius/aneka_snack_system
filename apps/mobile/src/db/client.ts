import { openDatabaseSync } from "expo-sqlite";
import { drizzle } from "drizzle-orm/expo-sqlite";
import * as schema from "./schema";

const DB_NAME = "anekasnack.db";

/**
 * Titik isolasi driver SQLite. HANYA file ini + `reactive.ts` yang menyentuh
 * `expo-sqlite`/`drizzle-orm/expo-sqlite`. Untuk swap ke op-sqlite (production) cukup
 * ganti di kedua file ini — schema/DAO/fitur tak berubah. `enableChangeListener` wajib
 * agar `useLiveQuery` bekerja.
 */
export const sqliteDb = openDatabaseSync(DB_NAME, { enableChangeListener: true });

// DEV wipe (EXPO_PUBLIC_RESET_DB=1): drop semua tabel lewat koneksi terbuka → migrasi
// + seed jalan ulang bersih. Sengaja bukan deleteDatabaseSync (koneksi native bertahan).
if (process.env.EXPO_PUBLIC_RESET_DB === "1") {
  const tables = sqliteDb.getAllSync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  );
  sqliteDb.execSync("PRAGMA foreign_keys = OFF");
  for (const { name } of tables) sqliteDb.execSync(`DROP TABLE IF EXISTS "${name}"`);
  sqliteDb.execSync("PRAGMA foreign_keys = ON");
}

export const db = drizzle(sqliteDb, { schema });

export type DB = typeof db;

// Runner migrasi ikut di-re-export dari sini supaya `bootstrap/` tidak perlu
// mengimpor path driver sendiri — titik sentuh driver tetap HANYA file ini + reactive.ts.
export { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
