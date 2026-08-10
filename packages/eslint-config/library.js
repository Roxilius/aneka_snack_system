import { base } from "./base.js";

/** Framework UI — dilarang di SELURUH paket, file test sekalipun. */
const FRAMEWORK_IMPORTS = {
  group: [
    "react",
    "react-dom",
    "react/*",
    "next",
    "next/*",
    "react-native",
    "react-native/*",
    "expo",
    "expo-*",
    "@react-native*",
  ],
  message:
    "packages/* harus pure TS — dilarang bergantung framework UI. Pindahkan logic yang butuh React/RN ke apps/*.",
};

/** I/O — dilarang di kode produksi, tapi wajar dipakai test untuk memuat fixture. */
const IO_IMPORTS = {
  group: ["fs", "node:fs", "path", "node:path", "@react-native-async-storage/*"],
  message:
    "packages/* dilarang melakukan I/O. Terima data sebagai argumen; biarkan app yang membacanya.",
};

/**
 * Config untuk paket `packages/*` — base + penegak aturan "pure TS".
 *
 * Keputusan terkunci: `packages/*` DILARANG mengimpor React, next/*, react-native,
 * API DOM, atau I/O apa pun. Itulah yang membuatnya bisa dipakai web DAN mobile
 * sekaligus, dan bisa diuji dengan vitest tanpa environment. Sebelum ada rule ini
 * aturannya hanya tertulis di CLAUDE.md — tidak ada yang menahan pelanggaran pertama.
 *
 * Bila sebuah logic butuh I/O, tempatnya di app, bukan di package.
 *
 * @type {import("eslint").Linter.Config[]}
 */
export const library = [
  ...base,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [FRAMEWORK_IMPORTS, IO_IMPORTS] }],
      // API DOM/global runtime bukan `import`, jadi harus dijaga terpisah.
      "no-restricted-globals": [
        "error",
        { name: "window", message: "packages/* tidak boleh menyentuh DOM." },
        { name: "document", message: "packages/* tidak boleh menyentuh DOM." },
        { name: "localStorage", message: "packages/* tidak boleh menyentuh storage browser." },
        { name: "sessionStorage", message: "packages/* tidak boleh menyentuh storage browser." },
        { name: "navigator", message: "packages/* tidak boleh menyentuh API browser." },
        {
          name: "fetch",
          message:
            "packages/* tidak boleh melakukan I/O. Kembalikan nilai; biarkan app yang memanggil jaringan.",
        },
      ],
    },
  },
  {
    // File test boleh memakai util Node (mis. `path`) untuk memuat fixture — HANYA itu.
    // Sebelumnya rule-nya dimatikan seluruhnya di sini, sehingga satu
    // `import ... from "react-native"` di sebuah test cukup untuk menyeret dependency
    // framework masuk ke paket yang justru harus tetap pure. Larangan framework tetap
    // berlaku; yang dilonggarkan hanya larangan I/O.
    files: ["**/*.test.ts", "**/fixtures/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [FRAMEWORK_IMPORTS] }] },
  },
];

export default library;
