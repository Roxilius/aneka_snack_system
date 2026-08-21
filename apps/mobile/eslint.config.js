// Flat config Expo (eslint-config-expo) + penegak aturan arsitektur.
//
// Aturan di CLAUDE.md / docs/conventions.md §4 sebelumnya hanya konvensi tertulis —
// pelanggaran baru ketahuan saat review (dan sempat lolos). Rule di bawah menjadikannya
// gagal di `pnpm lint` dan di CI, setara peran ArchitectureTest di backend.
//
// Dua mekanisme, sengaja berbeda:
//   • import/no-restricted-paths → arah dependensi ANTAR FOLDER (butuh resolusi path)
//   • no-restricted-imports      → nama paket (driver SQLite) yang tak punya path lokal
const fs = require("node:fs");
const path = require("node:path");
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

/**
 * Lapisan dari atas ke bawah (docs/conventions.md §4.6):
 *
 *   app  →  features · bootstrap · providers  →  sync  →  core · db · services · shared
 *
 * `adapters/` berada di antara core dan db: ia MENGIMPLEMENTASI port milik core
 * memakai db/services. Karena itu ia tidak masuk daftar lapisan atas.
 */

const FEATURES_DIR = path.join(__dirname, "src/features");
// Dijaga: bila folder ini hilang (checkout parsial, refactor di tengah jalan), config
// gagal dimuat dan SELURUH lint mati — termasuk semua rule di bawah. Diam-diam lolos
// lebih berbahaya daripada nol zone lintas-fitur.
const features = fs.existsSync(FEATURES_DIR)
  ? fs
      .readdirSync(FEATURES_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
  : [];

/**
 * Satu zone per fitur: fitur X dilarang mengimpor fitur mana pun selain dirinya.
 * Dibuat per-fitur (bukan satu zone lebar `from: ./src/features`) karena rule ini
 * me-resolve path relatif ke absolut — satu zone lebar ikut memblokir impor
 * antar-file DI DALAM fitur yang sama.
 */
const crossFeatureZones = features.map((feature) => ({
  target: `./src/features/${feature}/**`,
  from: features.filter((other) => other !== feature).map((other) => `./src/features/${other}`),
  message: `features/${feature} tidak boleh mengimpor fitur lain. Naikkan komposisinya ke lapisan app (app/ atau src/sync), atau turunkan yang dipakai bersama ke core/ · shared/.`,
}));

const layerZones = [
  {
    target: ["./src/shared/**", "./src/services/**", "./src/db/**", "./src/core/**"],
    from: ["./src/features", "./src/sync", "./src/bootstrap", "./src/providers", "./src/stores"],
    message:
      "Lapisan dasar (shared/services/db/core) tidak boleh mengimpor lapisan di atasnya. Balik arahnya lewat port (core/ports.ts) atau callback (services/http/client.setAuthCallbacks).",
  },
  {
    // Inti hybrid: usecase HANYA boleh kenal port-nya sendiri + paket @anekasnack/*.
    // Begitu ia menyentuh SQLite/HTTP, ia tak bisa lagi diuji tanpa emulator.
    target: [
      "./src/core/usecases/**",
      "./src/core/ports.ts",
      "./src/core/types.ts",
      "./src/core/errors.ts",
      "./src/core/validation.ts",
    ],
    from: ["./src/db", "./src/services", "./src/adapters", "./src/sync", "./src/features"],
    message:
      "Usecase & port hanya boleh mengenal abstraksi. Implementasi konkret dirakit di core/container.ts.",
  },
  {
    // Bentuk TABEL adalah urusan INTERNAL `db/`. Berlaku untuk SEMUA lapisan di atasnya,
    // bukan hanya features: `ProductRow` dkk tidak boleh keluar dari db/.
    target: [
      "./src/features/**",
      "./src/sync/**",
      "./src/bootstrap/**",
      "./src/providers/**",
      "./src/stores/**",
      "./src/adapters/**",
      "./app/**",
    ],
    from: "./src/db/schema",
    message:
      "Bentuk tabel tidak boleh keluar dari db/. Pakai @/src/db/dao — DAO mengembalikan tipe domain (@anekasnack/types atau core/types).",
  },
  {
    // Handle DB langsung. `bootstrap/` DIKECUALIKAN: ia menjalankan migrasi saat app
    // start, dan `useMigrations` sengaja di-re-export dari `db/client.ts` supaya
    // bootstrap tak perlu menyentuh path driver sendiri (lihat catatan di client.ts).
    target: [
      "./src/features/**",
      "./src/sync/**",
      "./src/providers/**",
      "./src/stores/**",
      "./src/adapters/**",
      "./app/**",
    ],
    from: "./src/db/client.ts",
    message:
      "Jangan pegang handle DB langsung. Baca lewat @/src/db/dao (+ @/src/db/reactive untuk query reaktif).",
  },
  {
    // Deep-import ke `*.dao` melewati barrel — dan barrel-lah yang menjamin hanya OBJEK
    // dao yang keluar. Tanpa aturan ini, satu `export type { InvoiceRow }` di file dao
    // cukup untuk menembus zone di atas tanpa suara (persis yang pernah terjadi).
    target: [
      "./src/features/**",
      "./src/sync/**",
      "./src/bootstrap/**",
      "./src/providers/**",
      "./src/stores/**",
      "./src/adapters/**",
      "./app/**",
    ],
    from: "./src/db/dao",
    except: ["./index.ts"],
    message: "Impor DAO lewat barrel @/src/db/dao, bukan file *.dao langsung.",
  },
  {
    /**
     * `src/sync/field.ts` adalah orkestrasi penyegaran data lapangan, dan ia MENGIMPOR
     * tujuh fitur sekaligus — itulah gunanya lapisan `sync`. Karena itu arahnya wajib satu
     * arah: fitur yang mengimpornya balik melahirkan siklus modul yang nyata.
     *
     * Zone ini menutup jalannya. Layar yang perlu menyegarkan SELURUH data lapangan
     * (tab Trip, Beranda, Muatan van, Rencana kunjungan) menerima penyegarnya sebagai PROP
     * dari route — lapisan `app` boleh mengimpor keduanya, jadi perakitannya di sana.
     *
     * `src/sync/hooks.ts` ikut ditutup: ia membungkus `field.ts` (`useFieldRefresh`), jadi
     * mengimpornya dari fitur menembus pagar ini tanpa satu pun impor yang terlihat salah
     * — persis pola deep-import `*.dao` di zone sebelumnya.
     */
    target: "./src/features/**",
    from: ["./src/sync/field.ts", "./src/sync/hooks.ts"],
    message:
      "features/* tidak boleh mengimpor src/sync/field.ts (maupun hooks.ts yang membungkusnya) — modul itu mengimpor features, jadi arahnya harus satu arah. Terima penyegarnya sebagai prop dari route (lihat app/(app)/(tabs)/trip.tsx).",
  },
  {
    target: "./src/**",
    from: "./app",
    message: "src/ tidak boleh mengimpor app/ (route hanya titik masuk).",
  },
];

/** Path driver SQLite — bukan `drizzle-orm` polos (query builder, bebas dipakai DAO). */
const DRIVER_PATHS = [
  "expo-sqlite",
  "expo-sqlite/*",
  "drizzle-orm/expo-sqlite",
  "drizzle-orm/expo-sqlite/*",
];

/**
 * Kamera — titik isolasinya `src/services/camera` (lihat komentar di sana), pola yang sama
 * dengan driver SQLite. Ditegakkan SEBELUM ada pemakainya: fitur foto (activity, FOC, swap,
 * struk biaya) belum dibuat, dan justru itu saat termurah untuk memasang pagarnya — begitu
 * lima layar sudah mengimpor `expo-camera` sendiri-sendiri, seam-nya tinggal komentar.
 */
const CAMERA_PATHS = ["expo-camera", "expo-camera/*"];

/**
 * Lokasi (GPS) — titik isolasinya `src/services/location`, satu keluarga dengan kamera dan
 * driver SQLite. Alasannya sama dan bukan teoretis: penggantinya nyata (bare RN, layanan
 * lokasi non-Google di perangkat tanpa Play Services), dan izin lokasi punya aturan yang
 * harus SAMA di setiap pemakainya — ditolak dan belum-pernah-ditanya adalah dua keadaan
 * berbeda, dan layar yang memanggil `expo-location` sendiri akan menyamakan keduanya.
 */
const LOCATION_PATHS = ["expo-location", "expo-location/*"];

module.exports = defineConfig([
  ...expoConfig,
  {
    ignores: ["dist/*", ".expo/*", "node_modules/*", "android/*", "ios/*", "src/db/migrations/*"],
  },
  {
    // File konfigurasi dieksekusi Node (CommonJS), bukan bundel RN.
    files: ["*.config.js", "*.config.ts"],
    languageOptions: {
      globals: { __dirname: "readonly", module: "writable", require: "readonly" },
    },
  },

  // Arah dependensi antar folder.
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      "import/no-restricted-paths": ["error", { zones: [...crossFeatureZones, ...layerZones] }],
    },
  },

  // Driver SQLite hanya boleh disentuh titik isolasinya.
  {
    files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: DRIVER_PATHS,
              message:
                "Driver SQLite hanya boleh diimpor src/db/client.ts & src/db/reactive.ts (agar swap ke op-sqlite = ubah 2 file). Pakai @/src/db/client atau @/src/db/reactive.",
            },
            {
              group: CAMERA_PATHS,
              message:
                "Kamera hanya boleh diimpor src/services/camera (titik isolasi, seperti driver SQLite). Pakai @/src/services/camera.",
            },
            {
              group: LOCATION_PATHS,
              message:
                "Lokasi/GPS hanya boleh diimpor src/services/location (titik isolasi, seperti kamera). Pakai @/src/services/location — atau hook @/src/shared/hooks/use-current-position bila yang dibutuhkan posisi untuk layar.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/db/client.ts", "src/db/reactive.ts"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["src/services/camera/index.ts", "src/services/location/index.ts"],
    rules: { "no-restricted-imports": "off" },
  },
]);
