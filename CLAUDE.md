# CLAUDE.md — Aturan Arsitektur Frontend Aneka Snack (monorepo)

Panduan untuk AI coding agent & kontributor. Backend Spring Boot (`aneka-snack-system/`),
`db-migration/`, `docs/`, `snack-common/`, `spike/` **JANGAN diubah** dari sisi FE.

> Ringkasan ini sengaja padat. Versi lengkapnya: konvensi kode (BE+FE+DB+API) di
> [docs/conventions.md](docs/conventions.md), peta arsitektur & alasan keputusan di
> [docs/architecture.md](docs/architecture.md), alur kerja di [CONTRIBUTING.md](CONTRIBUTING.md).
> Utang teknis yang sudah terpasang di kode: [docs/TECH_DEBT.md](docs/TECH_DEBT.md) —
> **baca sebelum menganggap sebuah perilaku aneh sebagai bug baru**.

## Fase desain SUDAH DIMULAI (8 Agu 2026)
Sebelumnya blok ini berbunyi "UI/UX sengaja netral, layar = placeholder polos". Itu **tidak lagi
berlaku** untuk layar yang sudah digarap, dan membiarkannya membuat kontributor berikutnya membaca
aturan yang berlawanan dengan kode yang sudah rilis.

- **Dua acuan visual, beda peran.** `owner/dashboard` = layar RINGKASAN (KPI, grafik tren,
  pemilih periode; sumber token warna yang diikuti layar lain). `owner/products` = layar KERJA
  (daftar padat, pencarian/filter di URL, panel geser, dialog konsekuensi) — aturannya memang
  berbeda dari dashboard, jadi jangan menyalin komposisi dashboard ke layar CRUD.
  `owner/products` sekaligus acuan arsitektur: pola `params.ts` / `selectors.ts` / `form.ts` /
  `api/views.ts` / `api/capabilities.ts` di sana. Layar yang SUDAH digarap (bukan lagi
  placeholder): `owner/categories`, `owner/outlets` (+detail), `owner/pricing` (+detail),
  `owner/routes` (+detail), `owner/users`. Sisanya masih `shared/ui/under-construction`.
- **`owner/outlets` = acuan layar ber-ALUR** (persetujuan) **dan layar DETAIL ber-agregat**
  (`/owner/outlets/[id]`, 10 Agu 2026). Yang khas di sana dan layak ditiru: pekerjaan yang
  menunggu DIDATANGKAN lewat banner di atas daftar, bukan disembunyikan di tab yang harus
  diingat sendiri; aksi yang pasti ditolak server tidak ditawarkan (Setujui hanya muncul
  pada baris `PENDING_APPROVAL`); field yang ditentukan server tidak dipajang sebagai
  isian (status outlet). Di halaman detailnya: enam sumber dirakit dalam Suspense
  terpisah, kartu yang **gagal dimuat** tetap dirender dengan "—" sedangkan kartu yang
  **tak boleh dilihat** dihilangkan sama sekali (kartu permanen kosong terbaca rusak
  sekaligus mengiklankan angka yang bukan hak pengguna itu), dan "Ubah data" menuju
  PANEL di halaman daftar — satu form untuk dua tempat.
- **`owner/users` = acuan layar yang menyentuh AKUN ORANG** (11 Agu 2026). Yang khas dan
  layak ditiru: aksi berkonsekuensi-beda tidak digabung ke form (ganti password memutus
  sesi, jadi ia punya dialognya sendiri alih-alih menumpang panel Ubah); baris milik
  pengguna yang sedang login diberi penanda "Anda" dan aksinya BERBEDA, bukan sekadar
  hilang (Hapus tak ditawarkan, sakelar Aktif mati, Reset password diganti "Ganti password
  saya"); dan password diketik dua kali karena nilainya akan DIBACAKAN ke orang lain —
  salah ketik yang tak ketahuan mengunci staf itu keluar. Satu hal di sana yang JANGAN
  ditiru: penjelasan sebab 409 email ditulis di form, padahal itu wewenang backend —
  lihat TECH_DEBT T-10.
- **`owner/pricing` = acuan layar DRAF** (`/owner/pricing/[id]`): seluruh produk
  ditampilkan, isian kosong berarti "pakai harga dasar", perubahan tertahan sebagai draf
  lalu dikirim sekali lewat endpoint replace-penuh, dan bar aksi lengket menyebut BERAPA
  perubahan.
- **Dropdown = satu mekanisme, cari DI SERVER** (`shared/ui/combobox.tsx` +
  `shared/lib/combobox.ts`): 6 baris terlihat, sisanya lewat `?search`. Berlaku untuk
  daftar sekecil provinsi (38) maupun sebesar outlet, supaya tidak ada dua jenis dropdown
  yang tampak sama tapi bekerja beda. **Konstanta kontraknya WAJIB di `shared/lib`** —
  nilai yang diekspor dari modul `"use client"` tidak sampai utuh ke Server Action.
- **Primitif = shadcn sungguhan** (`apps/web/components.json`), bukan tiruan tangan. Tambah
  komponen dengan `pnpm dlx shadcn@latest add <nama>`, jangan menulis ulang. Dua penyesuaian
  wajib pada berkas hasil generate: ganti `bg-black/50` → `bg-foreground/40` dan `text-white` →
  token — sisanya biarkan sedekat mungkin dengan aslinya agar `--overwrite` berikutnya aman.
- **Token tetap satu sumber**: `packages/theme` → disalin ke `globals.css`. Nama khas shadcn
  (`popover`, `accent`, `secondary`, `destructive`) ada di sana sebagai **alias** yang menunjuk
  token brand — bukan warna baru. JANGAN jalankan `shadcn init`: ia menimpa `globals.css`.
- Yang masih berlaku: jangan mengunci komposisi layar yang belum digarap, dan jangan hardcode hex.

## Struktur
```
apps/web        Next.js App Router (BFF) — Owner + Warehouse
apps/mobile     Expo RN offline-first — Sales
packages/*      pure TS: types constants contracts format calc mock theme (+ tsconfig eslint-config)
```

## Keputusan terkunci (JANGAN menyimpang)
1. Monorepo pnpm + Turborepo; `nodeLinker: hoisted` (WAJIB Expo/Metro).
2. Web = App Router pola **BFF** (cookie-session `asnack_sid`, platform `WEB`).
3. Mobile = Expo Router, offline-first (Drizzle + expo-sqlite + outbox), Bearer + refresh rotation.
4. Data **mock-first, env-switchable** — "BE ready = cukup isi env".
5. Auth: field `platform` di **body** login (`WEB`/`MOBILE`), bukan header.
6. Idempotency: header **`X-Idempotency-Key`** (UUID v4) untuk mutasi create/payment mobile.
7. Sync pull mobile = **agregat `GET /api/sync/pull`** (bukan per-resource). Push = per-endpoint (§15.3).
8. Uang = **integer Rupiah**; waktu UTC disimpan, konversi tampilan **hanya** di
   `@anekasnack/format`. Dokumen membawa `createdTz` (id IANA) dan ditampilkan memakai
   zona itu — `formatDateTime(iso, doc.createdTz)`, berlabel WIB/WITA/WIT. Tanpa argumen
   kedua perilakunya WIB tanpa label, dan itulah yang dipakai waktu NON-dokumen
   (master data, notifikasi). Klien mengirim `createdTz` di **body** (bukan header:
   outbox mobile di-push belakangan, jadi header akan merekam zona waktu sinkron).
9. Wire JSON **camelCase** — TANPA konversi snake↔camel.

## Arah dependensi (ditegakkan kedua app)
```
app → features → (services · db · shared)      features TIDAK impor features lain
db · services → shared                          shared = terbawah, tak impor ke atas
packages: types/theme leaf ; contracts ← types,constants ; app → semua   (acyclic)
```
- `packages/*` DILARANG impor React / next/* / react-native / DOM / I/O (fetch/fs/AsyncStorage).
  **Ditegakkan** `@anekasnack/eslint-config/library` — tiap paket punya `eslint.config.mjs` + script `lint`.
- `packages/types` = **BASE** (ikut DTO backend). App mem-`Pick`/proyeksi + tambah view/form; JANGAN
  re-deklarasi entity. Angka agregat SELALU dari BE (kecuali matematika uang via `@anekasnack/calc`).

## Web (apps/web)
- BFF `src/server/server-client.ts` (PERMANEN): `API_BASE_URL` kosong → route mock `src/app/api/**`;
  terisi → strip prefix `/api` → forward Spring Boot. Cookie `asnack_sid` diteruskan apa adanya.
  `serverApiGet` mengembalikan **`ApiResult<T>`** (`{ok:true,data}` | `{ok:false,code,message,status}`),
  BUKAN `T | null` — jangan ratakan 401/500/jaringan/kontrak jadi satu nilai. Layar gagal-muat
  memakai `shared/ui/load-error`; pesan dipetakan `messageForCode` (katalog §16.2).
  `serverApiSend` (mutasi) tetap mengembalikan envelope penuh — jalur form butuh peta
  field→pesan; backend mati dibungkus jadi envelope `success:false`, TIDAK dilempar.
  **`errors.code` selalu kode error; peta field ada di `errors.fields`** — dulu keduanya
  berbagi ruang dan itu pecah pada entitas yang punya field bernama `code` (outlet).
- Auth via **Server Action**; `getSessionUser()` (React `cache`) memvalidasi `/auth/me` dengan
  `userSchema` — payload ini sumber seluruh gating RBAC, wajib divalidasi. Guard
  `requirePermissionPage` (RBAC granular, bukan nama role) → **`/403`**, bukan `/login`
  (sesi sah, hanya kurang izin). Gating menu/tombol dari `user.role.permissions`.
- Permission halaman **diturunkan dari `nav-config`**: `requirePermissionPage(permissionForRoute("/owner/users"))`,
  jangan sebut `PERMISSIONS.*` literal di page (dua sumber kebenaran → menu & akses bisa
  menyimpang diam-diam). Rute non-menu didaftarkan di `UNLISTED_ROUTE_PERMISSIONS`.
  Gate ini **UX, bukan keamanan** — otorisasi tetap di backend. Rute yang fiturnya belum ada
  memakai `shared/ui/under-construction`; `route-permissions.test.ts` menggagalkan build bila
  ada entri menu tanpa `page.tsx`.
- State: **URL-first** (`searchParams`/`params` = **Promise**, di-`await`) + props RSC + Server Action.
- Route: `(auth)`, `(owner)/owner/*`, `(warehouse)/warehouse/*` (grup `()` = shell; segmen nyata = URL).
- Dilarang import lintas-feature; `features/*/types.ts` hanya `*FormValues/*Stats/*View`.
- `shared/` · `components/` · `server/` = lapisan TERBAWAH, dilarang impor `features/*` → terima
  sebagai **prop/slot** dan rakit di `src/app` (lihat `AppShell` `logoutSlot`); pakai tipe BASE
  `@anekasnack/types`, bukan alias milik feature. Ditegakkan `apps/web/eslint.config.mjs`.

## Mobile (apps/mobile) — feature-sliced + inti ports/adapters (HYBRID)
- `app/` = route tipis (re-export screen); logic di `src/`. **JANGAN** buat `src/app/`.
- **`src/core/`** = usecase + port + container, BEBAS framework dan **satu-satunya yang di-test**
  (`vitest`, `environment: node`). Usecase dilarang impor `db`/`services`/`adapters`/`sync`/`features`;
  implementasi konkret dirakit HANYA di `core/container.ts`.
- Naikkan logic ke usecase hanya bila **uang/integritas + tidak reversibel + sulit diuji lewat UI**
  (kriteria di docs/conventions.md §4.6). Katalog/auth cukup screen → hook → dao.
- Switch mock di lapisan TEPAT: push outbox via **adapter** (`mockTransport | httpTransport` dipilih
  di container); `pullDelta` short-circuit saat `env.useMock`; `auth` di `features/auth/api/index.ts`.
- Driver SQLite diisolasi di `src/db/client.ts` + `reactive.ts` (swappable ke op-sqlite);
  `expo-camera` diisolasi di `src/services/camera` — keduanya ditegakkan lint.
- Kegagalan yang mustahil membaik (mis. payload outbox rusak) dilempar sebagai
  **`PermanentDispatchError`** (`core/errors.ts`) → langsung `needs_review`, tidak menghabiskan
  5× retry yang pasti gagal. Penolakan server 4xx BUKAN kategori ini.
- `services/http` tak impor `features` — auth mendaftarkan callback via `setAuthCallbacks()`.
- Screen tak akses DB/HTTP langsung → lewat hooks → dao (baca) / services (mutasi online) / sync outbox.
- **Tipe tabel (`ProductRow` dkk) DILARANG keluar dari `db/`.** Terjemahan di
  `db/mappers/*.mapper.ts` (murni + ber-test) untuk SETIAP entity — bukan inline di DAO; DAO
  mengembalikan tipe domain `@anekasnack/types` (outbox: `OutboxEntry` dari `core/types`).
  `*Query()` (untuk `useLiveQuery`) satu-satunya yang berbentuk row → hook WAJIB `toDomain()` dan
  **menganotasi return type eksplisit** (inferensi bisa membocorkan bentuk tabel tanpa impor terlarang).
  Impor DAO WAJIB lewat barrel `@/src/db/dao` (deep-import ke `*.dao` diblokir lint — jalur itulah
  yang dulu dipakai `export type { InvoiceRow }` untuk menembus larangan `db/schema`).
- DAO punya 3 bentuk: `*Query()` (row, belum dieksekusi) · `toDomain()` · `list*()` (domain).
- **Port core diisi ADAPTER, bukan DAO mentah** (`adapters/outbox.ts`) — kecocokan bentuk yang
  kebetulan bukan kontrak. Adapter ikut di-test (`vi.mock` DAO), lihat `adapters/sync-cache.test.ts`.
- Semua di atas **ditegakkan `apps/mobile/eslint.config.js`** (`import/no-restricted-paths` +
  `no-restricted-imports`) — bukan sekadar konvensi.

## Klaster MOCK — checklist HAPUS saat BE siap (isi env)
Lihat [docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md). Ringkas:
- Web: `src/app/api/**`, `src/server/mock-store.ts` (satu-satunya state mock, hardcode password seed di sini).
- Mobile: `features/auth/api/auth.mock.ts`, `bootstrap/seed.ts`, blok `if (env.useMock)` di `sync/engine.ts`.
- LAYER PERMANEN (tetap): `server-client.ts`, `views.ts`, `actions.ts`, guard/session, `services/http`,
  `sync/engine.ts` (mesinnya), dao, `packages/*`.

## Gate kualitas (sebelum selesai)
`pnpm lint && pnpm typecheck && pnpm test` hijau. TDD wajib `packages/calc` & `packages/contracts`
(golden fixtures). Format Rupiah/tanggal WIB hanya via `@anekasnack/format`.

## Catatan Windows/pnpm
`verifyDepsBeforeRun: false` (pnpm-workspace.yaml) mematikan auto-install sebelum `pnpm <script>` —
menghindari EPERM rename lockfile (file-watcher/AV). Jalankan task: `pnpm <task>` atau
`./node_modules/.bin/turbo run <task>`.
