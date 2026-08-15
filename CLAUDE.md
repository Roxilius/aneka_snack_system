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
  `owner/routes` (+detail), `owner/users`, `owner/forecast`, `owner/trips` (+detail), dan
  dan **SELURUH layar GUDANG (9/9, lengkap 13 Agu 2026)** — `warehouse/dashboard`,
  `warehouse/trips`, `warehouse/trips/[id]/van-loadings`, `warehouse/cargo`,
  `warehouse/topup-requests`, `warehouse/stock/movements`, `warehouse/stock/opnames`,
  `warehouse/stock/balances`, `warehouse/production-batches`. Gudang adalah peran
  PERTAMA yang tak punya satu pun placeholder. Sisa placeholder semuanya milik owner
  dan semuanya menunggu BACKEND, bukan menunggu layar.
- **`owner/receivables` = acuan layar LAPORAN ber-AGREGAT** (14 Agu 2026, UC-O-20; +detail
  `[outletId]`). Empat hal khas yang layak ditiru. (a) **Rekapnya datang dalam amplop yang
  SAMA dengan daftarnya** (`{ content, summary }`, pola §12.2/§10.A.2) dan dihitung backend
  atas SELURUH hasil filter — layar yang menjumlahkan `content` akan melaporkan 20 baris
  teratas sebagai total, dan tak ada yang terlihat salah sebab angkanya memang cocok dengan
  yang terlihat. (b) **Daftar PEKERJAAN, bukan daftar entitas**: outlet lunas tidak muncul,
  jadi keadaan kosong wajib berbunyi "tidak ada piutang", bukan dibiarkan terbaca sebagai
  gagal muat. (c) **Endpoint daftar dibuat TERPISAH dari `GET /receivables` yang sudah ada**
  alih-alih melonggarkan yang lama — daftar ini membuang baris nol, sedangkan kartu piutang
  di `owner/outlets/[id]` justru butuh baris nol itu. (d) **Angka berbasis waktu dihitung
  server** (`daysOverdue`, bucket umur): jam browser bisa berbeda dari jam server, dan yang
  memutuskan sebuah baris `OVERDUE` adalah server.
- **`warehouse/stock/{movements,opnames}` = acuan layar yang MENGUBAH SALDO** (13 Agu 2026;
  melunasi TECH_DEBT T-17 — sebelumnya van yang sudah dimuat tak bisa dikosongkan lewat UI
  mana pun, jadi trip buntu di langkah terakhirnya). Yang khas dan layak ditiru: (a) form
  mengikuti MAKSUD, bukan enum backend — pengguna memilih "Pindah lokasi / Barang masuk /
  Penyesuaian tambah…", lalu hanya isian lokasi yang relevan yang muncul, sehingga
  kombinasi bertentangan (`IN` dengan hanya lokasi asal) tak bisa diketik; (b) **isian
  kosong BUKAN nol** di opname — baris yang terlewat dihitung akan menghapus seluruh
  saldonya, jadi Simpan menolak selama masih ada baris kosong; (c) selisih dipajang lewat
  `@anekasnack/calc` (`computeOpnameDiscrepancies`), bukan dihitung ulang di layar; (d)
  `refType` dikunci `MANUAL` dan tidak ditanyakan — sepuluh nilai lain diterbitkan
  dokumennya sendiri ber-`refId`, sedangkan jalur ini selalu `refId` null, jadi memilihnya
  akan melahirkan baris riwayat yang mengaku berasal dari dokumen yang tak pernah ada.
- **Isian tanggal = `shared/ui/date-picker.tsx`** (shadcn `calendar` + `popover`), bukan
  `<input type="date">`: tampilan bawaan browser ditentukan OS dan tak mengikuti token
  tema. Nilainya STRING `YYYY-MM-DD` — bentuk yang dipakai URL dan diterima backend —
  dan konversinya LOKAL, bukan lewat `toISOString()` yang di WIB bisa memundurkan tanggal
  sehari.
- **Tombol Simpan hidup hanya bila ada perubahan.** Form react-hook-form memakai
  `formState.isDirty`; form terkendali menandainya sendiri. **Konsekuensi yang mudah
  terlewat:** setiap `setValue` WAJIB `{ shouldDirty: true }` — tanpa itu mengganti nilai
  lewat `Select`/`Combobox` tidak menandai form kotor, dan Simpan tetap mati pada
  satu-satunya perubahan yang dibuat pengguna.
- **`warehouse/dashboard` = acuan layar RINGKASAN yang juga MENDATANGKAN pekerjaan**
  (13 Agu 2026). Tiga hal yang khas dan layak ditiru: (a) **banner antrean** di atas
  ringkasan, dirakit di lapisan `app` dari fitur LAIN (top-up + trip) karena `features/*`
  dilarang saling impor — angkanya memang bukan bagian endpoint dashboard; (b) **tiga
  keadaan per baris antrean** — tak berhak → baris hilang, gagal muat → baris tetap tampil
  dan MENGAKU tidak tahu, nol → tidak dirender; banner yang diam saat gagal berbunyi persis
  seperti banner yang diam karena tak ada pekerjaan; (c) **kartu menjelaskan sebab angkanya
  mudah salah dibaca** — "Mutasi Hari Ini" mencacah KEJADIAN dan tidak menghitung
  `TRANSFER`, jadi gudang yang sibuk memuat van tidak membaca "0 · 0 · 0" sebagai kartu
  rusak. Ia juga layar pertama yang dibangun **tanpa route mock**.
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
- **`owner/trips` = acuan layar ber-AKIBAT** (12 Agu 2026). Statusnya berpindah karena
  hal LAIN terjadi, bukan karena ada yang menekan tombol — jadi tak ada "Mulai trip"
  (`IN_PROGRESS` = akibat muat van) dan tak ada "Ubah trip" (`PUT /trips/{id}` memang tak
  ada). Yang layak ditiru: **dialog konsekuensi menyebut SELISIH sebelum dikirim**
  (`depositVariance` dari `@anekasnack/calc`, bukan hitungan sendiri) dan memuat
  ringkasannya SAAT dibuka alih-alih N+1 per baris; dan **kartu KPI menjelaskan sebab
  Rp 0** — angkanya nol karena pencatatan penjualan belum ada (T-2), bukan karena tripnya
  tidak menjual, dan keterangan itu hilang SENDIRI begitu salah satu angka terisi.
- **`warehouse/trips/[id]/van-loadings` = acuan layar DRAF ber-BARIS** (12 Agu 2026):
  baris ditambah/dihapus di klien, dikirim SEKALI, bar aksi lengket menyebut berapa
  kemasan & pcs belum tersimpan. Beda dari `owner/pricing/[id]` yang draf-nya per-produk:
  di sini **beberapa baris untuk produk yang SAMA adalah bentuk yang benar** (dua kardus),
  dan penggabungannya urusan backend — menggabungkan di layar menghapus label kardus yang
  justru jadi alasan packing list ada.
- **Kontrak URL yang dipakai DUA layar turun ke `shared/lib`**, bukan disalin: aturan tab
  status trip hidup di `shared/lib/trip-params.ts` karena `owner/trips` dan
  `warehouse/trips` menyaring himpunan yang sama. `features/*` memang dilarang saling
  impor, jadi `shared/` adalah satu-satunya jalan yang tidak menduplikasi aturan.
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
4. ~~Data **mock-first, env-switchable**~~ — **DICABUT untuk pekerjaan BARU (13 Agu 2026)**,
   lihat "Fitur baru: langsung ke backend nyata" di bawah. Mock yang SUDAH ada tetap hidup dan
   tetap layer permanen di `server-client.ts`; yang berhenti adalah menambah klaster mock baru.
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

## Fitur baru: langsung ke backend nyata, tanpa mock, tanpa test (13 Agu 2026)

Keputusan owner proyek. Berlaku untuk pekerjaan yang DIMULAI setelah tanggal ini; yang sudah
rilis tidak dibongkar. **Berlaku FE dan BE.**

- **JANGAN menambah mock baru di mana pun** — web maupun mobile:
  - Web: tidak ada route baru di `src/app/api/**`, tidak menambah fixture `packages/mock`.
  - Mobile: tidak menambah `if (env.useMock)` baru, tidak menambah seed di `bootstrap/seed.ts`,
    tidak menambah `*.mock.ts`. Fitur baru memakai jalur HTTP-nya langsung.
  Konsekuensi yang diterima sadar: **fitur baru hanya jalan bila env-nya terisi dan backend
  menyala** — `API_BASE_URL` (web) / `EXPO_PUBLIC_API_BASE_URL` (mobile). Dengan env kosong
  layar web baru akan 404 (`server-client` mengarah ke `src/app/api/**` yang tak punya
  route-nya) dan layar mobile baru tak punya data. Itu bukan kerusakan, itu bentuk yang
  dipilih: **mau mencoba atau menjalankan, isi env dulu.**
- **Tidak menulis test baru — web, mobile, maupun backend.**
  - Web: tidak ada unit test untuk fitur/layar baru.
  - Mobile: tidak ada test baru untuk fitur baru — termasuk usecase `src/core/`, mapper
    `db/mappers/*`, dan adapter. Aturan "satu-satunya yang di-test" di bagian Mobile di
    bawah menggambarkan test yang SUDAH ada, bukan kewajiban bagi yang berikutnya.
  - BE: tidak ada unit test service, tidak ada slice `@WebMvcTest`, dan tidak ada
    integration test ke Postgres asli. Urutan pengerjaan modul backend di
    [docs/DEV_TASKS.md](docs/DEV_TASKS.md) karena itu berhenti di controller.
  **Yang TETAP wajib:** `packages/calc` dan `packages/contracts` (TDD + golden fixtures) —
  keduanya matematika uang dan kontrak boundary, yang salahnya tidak muncul di layar mana pun.
- **Alasannya deadline, bukan penilaian bahwa test tidak berguna.** Ditulis di sini supaya
  kontributor berikutnya tidak membatalkannya karena mengira ini kelalaian, dan supaya
  jelas apa yang hilang: perubahan berikutnya tidak lagi punya jaring, jadi verifikasi
  pindah ke pemakaian langsung — jalankan layarnya terhadap backend yang menyala.
- **`mvn test` TIDAK dijalankan lagi** (13 Agu 2026) — suite backend memakai Testcontainers
  dan menghabiskan menit-menit yang tidak ada menjelang deadline. Build backend memakai
  **`mvn install -DskipTests`**. Test-nya tetap ada di repo dan tetap jalan di CI
  (`backend-ci.yml`); yang berhenti adalah menjalankannya di gate lokal.
- **`pnpm test` TETAP dijalankan** — ia hitungan detik, dan di dalamnya ada
  `route-permissions.test.ts` yang menggagalkan build saat ada entri menu tanpa `page.tsx`.
- Konsekuensi yang diterima sadar: regresi backend tidak lagi tertangkap sebelum commit.
  Gantinya **verifikasi lewat pemakaian** — jalankan endpoint/layarnya terhadap backend
  yang menyala. Bila sebuah perubahan backend menyentuh `SchemaValidationIT`,
  `SchemaBoundaryIT`, atau `ArchitectureTest`, jalankan KELAS ITU saja
  (`mvn test -Dtest=ArchitectureTest`), bukan seluruh suite.
- **Yang TIDAK berubah:** `server-client.ts`, `views.ts`, `actions.ts`, guard/session tetap
  layer permanen; skema zod boundary tetap ditulis di `packages/contracts` untuk SETIAP
  respons baru — ia memvalidasi backend nyata, bukan mock, jadi ia justru makin dibutuhkan
  ketika tidak ada lagi fixture yang bentuknya bisa dipercaya.
- Klaster mock yang sudah ada tetap didaftar di [docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md);
  daftarnya kini **beku** — tidak bertambah, hanya menyusut saat mock lama dihapus.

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
- **`src/core/`** = usecase + port + container, BEBAS framework. Ia **satu-satunya lapisan yang
  PUNYA test** (`vitest`, `environment: node`) — tapi sejak 13 Agu 2026 fitur baru tidak
  menambahnya lagi; yang ada tetap harus hijau. Usecase dilarang impor
  `db`/`services`/`adapters`/`sync`/`features`; implementasi konkret dirakit HANYA di
  `core/container.ts`. Batas impor itu tetap ditegakkan lint, jadi ia tidak ikut longgar
  bersama test-nya.
- Naikkan logic ke usecase hanya bila **uang/integritas + tidak reversibel + sulit diuji lewat UI**
  (kriteria di docs/conventions.md §4.6). Katalog/auth cukup screen → hook → dao.
- Switch mock di lapisan TEPAT: push outbox via **adapter** (`mockTransport | httpTransport` dipilih
  di container); `pullDelta` short-circuit saat `env.useMock`; `auth` di `features/auth/api/index.ts`.
- Driver SQLite diisolasi di `src/db/client.ts` + `reactive.ts` (swappable ke op-sqlite);
  `expo-camera` diisolasi di `src/services/camera` — keduanya ditegakkan lint.
- Kegagalan yang mustahil membaik (mis. payload outbox rusak) dilempar sebagai
  **`PermanentDispatchError`** (`core/errors.ts`) → langsung `needs_review`, tidak menghabiskan
  5× retry yang pasti gagal. Penolakan server 4xx BUKAN kategori ini.
- **`features/trip` = acuan layar mobile ber-OUTBOX** (13 Agu 2026; §6 + §12). Empat hal khas
  di sana yang layak ditiru fitur lapangan berikutnya: (a) **mutasi ditolak SEBELUM mengantre**
  (payload divalidasi lewat skema `@anekasnack/contracts`, status trip dicek lebih dulu) —
  begitu entri tersimpan, satu-satunya yang menemukan cacatnya adalah server, 5× percobaan
  kemudian, jauh dari layar yang bisa memperbaikinya; (b) **baris optimistic `synced=false`**
  langsung tampil bertanda "menunggu terkirim" — sales berdiri di depan bon yang baru dibayarnya,
  dan daftar kosong sampai ada sinyal membuatnya mencatat dua kali; (c) dokumen yang LAHIR
  offline ditautkan ke `clientId` entri outbox lewat kolom `client_id` + `prunePending`, sebab
  `POST`-nya tidak menerima id dari klien sehingga barisnya takkan pernah tertimpa versi server;
  (d) **aksi yang pasti ditolak server tidak ditawarkan** — keempat pintu ditutup selama trip
  masih `PLANNED`, dan layarnya MENJELASKAN sebabnya.
- **`createdTz` diambil dari `ClockPort.timeZone()`**, bukan `Intl` di dalam layar: ia zona
  PERANGKAT saat mutasi dicatat, dan usecase yang membacanya harus bisa diuji tanpa bergantung
  pada zona mesin yang menjalankan test (CI berjalan UTC).
- **Cache SQLite: edit `db/migrations/0000_init.sql` LANGSUNG**, jangan menumpuk `0001_*` —
  aturan yang sama dengan V003 di backend. Perangkat pengembangan direset lewat
  `EXPO_PUBLIC_RESET_DB=1`. `drizzle-kit generate` menghasilkan CREATE penuh (tak ada snapshot
  0000 saat berkas itu ditulis), jadi keluarannya tidak bisa dipakai apa adanya.
- `services/http` tak impor `features` — auth mendaftarkan callback via `setAuthCallbacks()`.
- Screen tak akses DB/HTTP langsung → lewat hooks → dao (baca) / services (mutasi online) / sync outbox.
- **Tipe tabel (`ProductRow` dkk) DILARANG keluar dari `db/`.** Terjemahan di
  `db/mappers/*.mapper.ts` (murni; mapper BARU tak perlu ber-test) untuk SETIAP entity —
  yang wajib adalah keberadaan mapper-nya, bukan test-nya. Bukan inline di DAO; DAO
  mengembalikan tipe domain `@anekasnack/types` (outbox: `OutboxEntry` dari `core/types`).
  `*Query()` (untuk `useLiveQuery`) satu-satunya yang berbentuk row → hook WAJIB `toDomain()` dan
  **menganotasi return type eksplisit** (inferensi bisa membocorkan bentuk tabel tanpa impor terlarang).
  Impor DAO WAJIB lewat barrel `@/src/db/dao` (deep-import ke `*.dao` diblokir lint — jalur itulah
  yang dulu dipakai `export type { InvoiceRow }` untuk menembus larangan `db/schema`).
- DAO punya 3 bentuk: `*Query()` (row, belum dieksekusi) · `toDomain()` · `list*()` (domain).
- **Port core diisi ADAPTER, bukan DAO mentah** (`adapters/outbox.ts`) — kecocokan bentuk yang
  kebetulan bukan kontrak. Aturan adapter-nya TETAP; test-nya tidak lagi wajib untuk adapter
  baru (`adapters/sync-cache.test.ts` adalah contoh yang sudah ada, bukan syarat).
- Semua di atas **ditegakkan `apps/mobile/eslint.config.js`** (`import/no-restricted-paths` +
  `no-restricted-imports`) — bukan sekadar konvensi.

## Klaster MOCK — checklist HAPUS saat BE siap (isi env)
Daftarnya **BEKU** sejak 13 Agu 2026 — tidak bertambah (fitur baru langsung ke backend),
hanya menyusut. Lihat [docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md). Ringkas:
- Web: `src/app/api/**`, `src/server/mock-store.ts` (satu-satunya state mock, hardcode password seed di sini).
- Mobile: `features/auth/api/auth.mock.ts`, `bootstrap/seed.ts`, blok `if (env.useMock)` di
  `sync/engine.ts` **dan** di setiap fungsi `features/trip/api/index.ts`.
- LAYER PERMANEN (tetap): `server-client.ts`, `views.ts`, `actions.ts`, guard/session, `services/http`,
  `sync/engine.ts` (mesinnya), dao, `packages/*`.

## Gate kualitas (sebelum selesai)
**FE:** `pnpm lint && pnpm typecheck && pnpm test` hijau (hitungan detik).
**BE:** `mvn install -DskipTests` — **`mvn test` TIDAK dijalankan** sejak 13 Agu 2026
(Testcontainers terlalu lambat menjelang deadline; CI tetap menjalankannya).
TDD wajib `packages/calc` & `packages/contracts` (golden fixtures) — **hanya kedua paket itu**;
fitur baru FE dan BE tidak menulis test. Lihat "Fitur baru: langsung ke backend nyata, tanpa
mock, tanpa test". Format Rupiah/tanggal WIB hanya via `@anekasnack/format`.

## Catatan Windows/pnpm
`verifyDepsBeforeRun: false` (pnpm-workspace.yaml) mematikan auto-install sebelum `pnpm <script>` —
menghindari EPERM rename lockfile (file-watcher/AV). Jalankan task: `pnpm <task>` atau
`./node_modules/.bin/turbo run <task>`.
