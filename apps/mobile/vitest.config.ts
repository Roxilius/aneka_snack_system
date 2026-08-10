import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Test unit untuk lapisan MURNI saja:
 *   • `src/core/**`        — usecase + port (dependensi disuntik, tak menyentuh I/O)
 *   • `src/db/mappers/**`  — terjemahan row ⇄ domain (hanya impor tipe)
 *   • `src/adapters/**`    — wiring port → DAO/HTTP, dengan DAO di-`vi.mock`
 *
 * Adapter ikut diuji karena isinya justru pemetaan-dengan-tangan yang paling sunyi saat
 * melenceng (satu port `SyncCachePort` → enam DAO): tertukar tetap ter-compile.
 *
 * Sengaja TIDAK menjalankan test komponen/hook/DAO — lapisan itu butuh RN runtime
 * atau koneksi SQLite. Batas ini pula yang menentukan ke mana logic layak dipindah
 * bila ingin bisa diuji.
 */
export default defineConfig({
  resolve: {
    // Cermin `paths` di tsconfig.json ("@/*" → "./*").
    alias: { "@": path.resolve(__dirname) },
  },
  test: {
    environment: "node",
    include: [
      "src/core/**/*.test.ts",
      "src/db/mappers/**/*.test.ts",
      "src/adapters/**/*.test.ts",
    ],
  },
});
