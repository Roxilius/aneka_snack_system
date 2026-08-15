// Flat config Next.js tanpa FlatCompat/eslintrc (menghindari bug circular-JSON
// eslint-config-next + eslint 9 di monorepo). Memakai @next/eslint-plugin-next langsung.
//
// Di atas itu: penegak arah dependensi. Aturan di CLAUDE.md / docs/conventions.md §4.5
// sebelumnya hanya konvensi — dan ternyata sudah ada dua pelanggaran di `shared/ui`
// yang lolos tanpa ketahuan. Perannya setara ArchitectureTest di backend.
import nextPlugin from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { base } from "@anekasnack/eslint-config/base";

/**
 * Unit fitur = folder ber-`index.ts` di bawah src/features (auth, notifications,
 * owner/dashboard, owner/products). `owner` sendiri hanya pengelompokan, bukan fitur.
 *
 * Memakai `no-restricted-imports` (berbasis specifier `@/…`), bukan
 * `import/no-restricted-paths`, karena `eslint-plugin-import` tidak dideklarasikan
 * sebagai dependency web — mengandalkannya lewat hoisting akan rapuh.
 */
const FEATURES = [
  "auth",
  "notifications",
  "owner/dashboard",
  "owner/products",
  "owner/categories",
  "owner/outlets",
  "owner/pricing",
  "owner/routes",
  "owner/users",
  "owner/forecast",
  "owner/trips",
  "owner/receivables",
  "owner/reports",
  "warehouse/trips",
  "warehouse/cargo",
  "warehouse/topup",
  "warehouse/dashboard",
  "warehouse/stock/movements",
  "warehouse/stock/opnames",
  "warehouse/stock/balances",
  "warehouse/production-batches",
];

const featureZone = (self) => ({
  files: [`src/features/${self}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: FEATURES.filter((o) => o !== self).flatMap((o) => [
              `@/features/${o}`,
              `@/features/${o}/**`,
            ]),
            message: `features/${self} tidak boleh mengimpor fitur lain. Naikkan komposisinya ke lapisan app (src/app), atau turunkan yang dipakai bersama ke shared/ · components/ · packages/*.`,
          },
          {
            group: ["@/app", "@/app/**"],
            message:
              "features tidak boleh mengimpor app/ (termasuk route mock src/app/api). Akses backend lewat src/server/server-client.",
          },
        ],
      },
    ],
  },
});

const eslintConfig = [
  ...base,
  {
    ignores: [".next/**", "out/**", "build/**", "next-env.d.ts", "node_modules/**"],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true }, sourceType: "module" },
    },
    plugins: {
      "@next/next": nextPlugin,
      "react-hooks": reactHooks,
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },

  // Lapisan terbawah: tidak boleh tahu feature apa pun. Bila `shared/` butuh sesuatu
  // dari feature, balik arahnya — terima sebagai SLOT/prop dan rakit di lapisan app
  // (lihat AppShell `logoutSlot`), atau pakai tipe BASE `@anekasnack/types`.
  {
    files: ["src/shared/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}", "src/server/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features", "@/features/**"],
              message:
                "shared/components/server adalah lapisan terbawah — dilarang mengimpor features. Terima sebagai prop/slot dan rakit di src/app, atau pakai tipe BASE @anekasnack/types.",
            },
            {
              group: ["@/app", "@/app/**"],
              message: "Lapisan bawah tidak boleh mengimpor app/ (route hanya titik masuk).",
            },
          ],
        },
      ],
    },
  },

  // Zone per fitur ditempatkan TERAKHIR agar menimpa blok di atasnya untuk file yang sama.
  ...FEATURES.map(featureZone),
];

export default eslintConfig;
