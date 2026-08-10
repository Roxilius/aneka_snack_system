import path from "node:path";
import { defineConfig } from "vitest/config";

/**
 * Test unit untuk lapisan MURNI saja: `src/shared/**` + modul murni di `src/features/**`.
 *
 * Sengaja TIDAK menguji Server Component, Server Action, view (`api/views.ts`), maupun
 * komponen — semuanya butuh runtime Next (`next/headers`, `cookies()`, RSC). Yang boleh
 * punya `*.test.ts` di dalam `features/` hanyalah modul yang tidak mengimpor apa pun
 * dari Next: parser query (`params.ts`) dan turunan tampilan (`selectors.ts`).
 *
 * `features/**` sempat berada DI LUAR `include`, dan itu bahaya diam-diam: test yang
 * ditulis di sana tidak gagal — ia tidak pernah dijalankan sama sekali. Batas ini tetap
 * jadi petunjuk ke mana logic layak dipindah bila ingin bisa diuji: keluarkan
 * keputusannya jadi fungsi murni, lalu komponen tinggal memanggilnya.
 */
export default defineConfig({
  resolve: {
    // Cermin `paths` di tsconfig.json ("@/*" → "./src/*").
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    environment: "node",
    include: ["src/shared/**/*.test.ts", "src/features/**/*.test.ts"],
  },
});
