# Panduan Kontribusi — Aneka Snack Minang

Panduan alur kerja: cara menyiapkan lingkungan, membuat perubahan, dan mengirimkannya.

**Aturan menulis kode ada di [docs/conventions.md](docs/conventions.md)** — dokumen ini tidak
mengulangnya. Untuk memahami *mengapa* strukturnya seperti sekarang, baca
[docs/architecture.md](docs/architecture.md).

---

## Daftar Isi

1. [Tentang repo ini](#1-tentang-repo-ini)
2. [Prasyarat](#2-prasyarat)
3. [Setup pertama kali](#3-setup-pertama-kali)
4. [Inisialisasi git](#4-inisialisasi-git)
5. [Alur kerja harian](#5-alur-kerja-harian)
6. [Gate kualitas sebelum PR](#6-gate-kualitas-sebelum-pr)
7. [Resep menambah fitur](#7-resep-menambah-fitur)
8. [Memperbarui dokumentasi](#8-memperbarui-dokumentasi)
9. [Troubleshooting](#9-troubleshooting)
10. [Yang tidak boleh di-commit](#10-yang-tidak-boleh-di-commit)

---

## 1. Tentang repo ini

**Hybrid monorepo** — dua ekosistem build hidup berdampingan di satu root:

| Bagian | Tooling | Isi |
|---|---|---|
| Frontend | pnpm workspace + Turborepo | `apps/web`, `apps/mobile`, `packages/*` |
| Backend | Maven reactor | `aneka-snack-system/` (15 modul) |
| Library backend | Maven mandiri | `snack-common/` — **bukan** modul reactor |
| Skema DB | SQL manual | `db-migration/` (V001–V016; init + seed per schema — lihat `db-migration/README.md`) |

Keduanya tidak saling memanggil pada level build. `pnpm build` tidak menyentuh Maven, dan
sebaliknya.

**Frontend berjalan penuh tanpa backend** (mode mock). Bila pekerjaanmu hanya menyentuh web atau
mobile, langkah backend di §3 boleh dilewati.

---

## 2. Prasyarat

| Alat | Versi | Untuk |
|---|---|---|
| **Node.js** | ≥ 22.13 | Frontend |
| **pnpm** | 11.5.3 (di-pin via `packageManager`) | Frontend |
| **JDK** | 21 | Backend |
| **Maven** | 3.9+ | Backend |
| **Docker** | terbaru | Postgres/Redis/PgBouncer + **Testcontainers** |
| Flyway CLI | opsional | Migrasi (alternatif: `psql`) |
| Android emulator / Expo Go | — | Mobile |

---

## 3. Setup pertama kali

### 3.1 Frontend

```bash
pnpm install          # hoisted; men-link paket workspace @anekasnack/*
pnpm web              # http://localhost:3000 — mode mock
pnpm mobile           # Expo — mode mock
```

Kredensial mode mock: `owner@anekasnack.com`, `warehouse@anekasnack.com`,
`sales@anekasnack.com` — semua password `password123`.

### 3.2 Backend

Urutannya **penting** dan mudah salah. Empat langkah, semuanya dari root repo:

```bash
# 1) Infra — Postgres @5433 · PgBouncer @6433 · Redis @6379
docker compose up -d postgres pgbouncer redis

# 2) Migrasi — MANUAL, sekali. Flyway CLI konek LANGSUNG ke 5433 (bukan PgBouncer).
cd db-migration && flyway -configFiles=configfile.conf migrate && cd ..

# 3) Install snack-common — artefak MANDIRI, bukan modul reactor
cd snack-common && mvn install && cd ..

# 4) Build + jalankan
cd aneka-snack-system
mvn install -DskipTests
DB_PORT=6433 mvn -pl snack-app spring-boot:run     # http://localhost:8080
```

Yang perlu dipahami di setiap langkah:

- **Langkah 1 — port 5433/6433, bukan 5432.** Port 5432 sengaja dihindari karena biasanya sudah
  dipakai service PostgreSQL Windows lokal.
- **Langkah 2 tidak boleh dilewati.** Backend memakai `ddl-auto=validate`, jadi aplikasi **gagal
  boot** bila skema belum di-apply — bukan membuat tabel sendiri. Tanpa Flyway CLI, jalankan
  `V001`→`V005` via `psql` (lihat komentar di `docker-compose.yml`).
- **Langkah 3 tidak boleh dilewati.** `snack-common` adalah proyek Maven terpisah; reactor
  membaca jar-nya dari `~/.m2`. Ulangi setiap versinya naik.
- **Langkah 4:** aplikasi memakai jar **ter-install**, jadi setiap kali mengedit modul, jalankan
  `mvn install` lagi sebelum restart.

Swagger UI: `http://localhost:8080/swagger-ui.html`.

### 3.3 Menghubungkan frontend ke backend

```bash
cp apps/web/.env.example apps/web/.env
# isi API_BASE_URL=http://localhost:8080/api

cp apps/mobile/.env.example apps/mobile/.env
# isi EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8080  (Android emulator)
```

Tidak ada kode layar yang perlu diubah — itu inti desain mock-first
([docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md)).

> **Sejak 13 Agu 2026 langkah ini WAJIB, bukan opsional, untuk fitur baru.** Layar dan
> endpoint yang dibangun setelah tanggal itu tidak punya sisi mock: dengan env kosong ia
> merender keadaan gagal-muat. Mau mencoba `/warehouse/dashboard` dan seterusnya — isi env
> dulu dan nyalakan backend.

---

## 4. Inisialisasi git

> **Repo ini belum di-`git init`.** Workflow GitHub Actions sudah lengkap dan menunggu, tapi belum
> ada riwayat commit. Lakukan sekali:

```bash
# 1) Bersihkan sisa file yang tidak seharusnya masuk riwayat
rm -f pnpm-lock.yaml.1411044280      # leftover, bukan lockfile yang dipakai

# 2) Init + branch dasar
git init
git branch -M main
git add .
git status                            # PERIKSA: tidak ada .env, *.jks, target/, node_modules/
git commit -m "chore: commit awal — fondasi backend, web, mobile, dan dokumentasi"

# 3) Branch integrasi & staging
git checkout -b dev
git checkout -b staging dev
git checkout dev

# 4) Hubungkan remote lalu push semuanya
git remote add origin <url-repo>
git push -u origin main dev staging
```

Sebelum commit pertama, pastikan `git status` bersih dari `.env`, `*.jks`/`*.keystore`,
`node_modules/`, `target/`, dan `apps/mobile/android|ios`. Semuanya sudah ditutup `.gitignore`,
tapi commit pertama adalah saat paling mudah untuk tak sengaja memasukkan rahasia.

Setelah push pertama, tab Actions akan menjalankan **CI** dan **Backend CI**
([docs/CICD.md](docs/CICD.md)).

---

## 5. Alur kerja harian

### 5.1 Model branch

```
main       ← rilis (cerminan kode yang sudah dirilis)
  ↑
staging    ← SIT/UAT
  ↑
dev        ← integrasi — tujuan default semua PR
  ↑
feat/…     ← branch kerja
```

Model ini **bukan** pilihan bebas: trigger di
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) sudah terikat pada ketiga nama branch itu.

### 5.2 Penamaan branch

`<type>/<ruang-lingkup>-<ringkas>` — huruf kecil, dipisah tanda hubung.

| Prefix | Untuk | Contoh |
|---|---|---|
| `feat/` | Fitur baru | `feat/trip-van-loading` |
| `fix/` | Perbaikan bug | `fix/master-lower-bytea` |
| `docs/` | Dokumentasi saja | `docs/api-contract-refund` |
| `chore/` | Build, dependency, tooling | `chore/bump-trivy-action` |
| `refactor/` | Restrukturisasi tanpa ubah perilaku | `refactor/stock-movement-lock` |
| `test/` | Menambah/memperbaiki test | `test/auth-refresh-rotation` |
| `spike/` | Eksperimen risiko | `spike/printer-encoder` |

### 5.3 Pesan commit — Conventional Commits

```
<type>(<scope>): <subjek imperatif, huruf kecil, tanpa titik>

[badan opsional — jelaskan MENGAPA, bukan apa]
```

| Type | Untuk |
|---|---|
| `feat` | Fitur baru |
| `fix` | Perbaikan bug |
| `docs` | Dokumentasi |
| `refactor` | Restrukturisasi tanpa perubahan perilaku |
| `test` | Test |
| `chore` | Build, dependency, konfigurasi |
| `perf` | Perbaikan performa |
| `ci` | Workflow CI/CD |

**Scope = nama modul nyata:** `auth`, `master`, `stock`, `trip`, `sales`, `platform`,
`notification`, `reporting`, `common`, `web`, `mobile`, `calc`, `contracts`, `types`, `db`, `ci`.

Contoh dari domain ini:

```
feat(master): tambah endpoint reject outlet beserta alasan penolakan
fix(stock): kunci baris saat opname agar saldo tidak balapan
feat(mobile): antrikan invoice offline ke outbox dengan idempotency key
refactor(common): pisahkan ErrorCode jadi interface agar bebas domain
docs(architecture): catat alasan larangan @ManyToOne lintas modul
ci(backend): jalankan reactor Maven + ArchUnit di GitHub Actions
chore(deps): pin esbuild 0.25.x untuk menutup CVE
```

Aturan tambahan:

- Subjek maksimal ~72 karakter, **imperatif** ("tambah", bukan "menambahkan"/"ditambahkan").
- Satu commit = satu perubahan logis. Jangan campur refactor dengan fitur.
- Perubahan yang memutus kompatibilitas: tambahkan `!` — `feat(auth)!: pindahkan platform ke body login`.

### 5.4 Alur pull request

```bash
git checkout dev && git pull
git checkout -b feat/trip-van-loading
# ... kerjakan, commit ...
git push -u origin feat/trip-van-loading
```

Lalu buka PR **ke `dev`**.

- **CI wajib hijau sebelum merge.** Ini disiplin, bukan aturan yang ditegakkan otomatis —
  branch protection belum diaktifkan.
- Deskripsi PR: apa yang berubah, **mengapa**, dan cara mengujinya. Sertakan tautan ke bagian
  dokumen terkait bila keputusannya tidak jelas dari diff.
- **Self-review sebelum minta review** — baca ulang diff-mu sendiri. Yang biasanya tertangkap:
  `console.log` tertinggal, komentar `TODO` tanpa konteks, file yang tak sengaja ikut, dan
  `docs/DEV_TASKS.md` yang lupa diperbarui.
- Promosi `dev → staging → main` juga lewat PR, **bukan push langsung**.

### 5.5 Rilis

Rilis dipicu **tag**, bukan merge ke `main`:

```bash
git tag web-v1.2.3    && git push origin web-v1.2.3    # image web → GHCR
git tag mobile-v1.2.3 && git push origin mobile-v1.2.3 # EAS production APK + AAB
```

Efek tiap tag: [docs/CICD.md §5](docs/CICD.md).

---

## 6. Gate kualitas sebelum PR

> **Tidak menulis test baru sejak 13 Agu 2026** (deadline) — web, mobile, maupun backend.
> Pengecualian yang bertahan: `packages/calc` dan `packages/contracts`. Verifikasi fitur baru
> pindah ke pemakaian langsung — jalankan layar/endpoint-nya terhadap backend yang menyala.
> Rinciannya di `CLAUDE.md` dan [docs/conventions.md §7](docs/conventions.md).
>
> **Gate FRONTEND tetap penuh; gate BACKEND lokal TIDAK lagi menjalankan `mvn test`.**
> `pnpm lint && pnpm typecheck && pnpm test` hitungan detik, jadi tak ada alasan
> melewatinya. `mvn test` memakai Testcontainers dan menghabiskan menit-menit yang tidak
> ada menjelang deadline, sehingga build backend lokal memakai `mvn install -DskipTests`.
> **Test-nya tidak dihapus dan CI tetap menjalankannya** (`backend-ci.yml`) — konsekuensi
> yang diterima sadar: regresi backend tidak lagi tertangkap sebelum commit. Bila
> perubahanmu menyentuh `SchemaValidationIT`, `SchemaBoundaryIT`, atau `ArchitectureTest`,
> jalankan **kelas itu saja** (contoh di bawah), bukan seluruh suite.

Semuanya harus hijau:

```bash
# Frontend
pnpm lint
pnpm typecheck
pnpm test
pnpm format          # prettier — atau `pnpm format:check` untuk sekadar memeriksa

# Backend — gate lokal: BUILD saja, tanpa test (13 Agu 2026)
mvn -B install -DskipTests -f snack-common/pom.xml    # bila snack-common berubah
mvn -B install -DskipTests -f aneka-snack-system/pom.xml

# Hanya bila perubahanmu menyentuh salah satu penjaga struktural (butuh Docker untuk
# kedua IT; ArchitectureTest tidak):
mvn -B test -f aneka-snack-system/pom.xml -pl snack-app -Dtest=ArchitectureTest -DfailIfNoTests=false
```

> **`mvn test` — kalau kamu tetap menjalankannya — membutuhkan Docker.** Poms `snack-platform`, `snack-master`, dan `snack-app`
> menambahkan `**/*IT.java` ke `<includes>` surefire, jadi integration test Testcontainers ikut
> berjalan pada fase `test` — bukan `verify`. Ini disengaja: perilaku yang hanya muncul di
> PostgreSQL nyata (`SELECT FOR UPDATE`, constraint UNIQUE, cast tipe) tidak boleh lolos ke CI.

Tanpa Docker (dan itu keadaan bakunya sejak gate lokal berhenti menjalankan suite penuh),
yang masih layak dibuktikan sendiri:

```bash
mvn -B test-compile -f aneka-snack-system/pom.xml       # kode test ikut ter-compile
mvn -B test -f aneka-snack-system/pom.xml -pl snack-app \
    -Dtest=ArchitectureTest -DfailIfNoTests=false       # aturan modul, tanpa Docker
```

Perintah setara tiap job CI: [docs/CICD.md §7](docs/CICD.md).

---

## 7. Resep menambah fitur

### 7.1 Backend

Urutan baku yang sudah dipakai keempat modul selesai:

1. **Entity** di `entity/` — tanpa `@ManyToOne` lintas modul; relasi lintas domain = `UUID` polos.
2. **Migrasi** di `db-migration/` bila menambah/mengubah tabel. Susunannya satu berkas
   init + satu seed per schema (`README.md` di folder itu). Selama belum rilis, sunting
   berkas schema-nya langsung dan buat ulang DB; setelah rilis — **file baru**, jangan
   edit yang sudah ter-apply.
3. **Repository** di `repository/` (Spring Data JPA).
4. **Service** — interface di `service/`, implementasi di `service/impl/`. Butuh data domain lain?
   **Hanya** lewat `<domain>-client`, tidak pernah langsung.
5. **DTO** di `model/` sebagai Java `record` — `<Verb><Noun>Request` / `<Noun>Response`.
6. **Controller** di `controller/` — tipis: `@Valid` + delegasi. Otorisasi memakai permission
   granular (`@PreAuthorize("hasAuthority('outlet:approve')")`), bukan nama role.
7. **Test** — unit (Mockito) + controller slice (`@WebMvcTest`) + `*IT` bila menyentuh perilaku
   DB nyata.
8. **`package-info.java`** untuk setiap package layer baru.

Bila modul lain akan memakai data ini, tambahkan interface + record ke `<domain>-client` lebih
dulu. Modul `-client` dibuat **saat dibutuhkan**, bukan di muka.

### 7.2 Frontend

1. **`packages/types`** — tipe BASE mengikuti DTO backend. Jangan deklarasi ulang entity di app.
2. **`packages/contracts`** — skema zod untuk validasi boundary. **TDD wajib** di sini, dan
   ini salah satu dari dua paket yang pengecualiannya bertahan (lihat §6). Skema untuk
   setiap respons baru tetap ditulis: ia memvalidasi backend NYATA, jadi tanpa mock ia
   justru makin dibutuhkan.
3. ~~**Mock**~~ — **DIHENTIKAN untuk fitur baru sejak 13 Agu 2026.** Jangan menambah route
   handler di `apps/web/src/app/api/**`, state di `src/server/mock-store.ts`, fixture di
   `packages/mock`, seed `src/bootstrap/seed.ts`, blok `if (env.useMock)`, atau `*.mock.ts`.
   Fitur baru memakai endpoint Spring Boot langsung.
4. **Feature slice**:
   - Web: `src/features/<area>/<fitur>/` — `views.ts` (baca), `actions.ts` (Server Action),
     `types.ts` (hanya `*FormValues`/`*Stats`/`*View`). Daftarkan nama slice-nya di
     `FEATURES` pada `apps/web/eslint.config.mjs`, atau larangan impor antar-fitur tidak
     berlaku untuknya.
   - Mobile: `src/features/<fitur>/` + dao di `src/db/dao/` bila butuh tabel lokal.
5. **Screen / halaman** — untuk mobile, tambahkan route tipis di `app/` yang me-re-export screen.
6. **Yang dipakai DUA fitur turun ke `shared/`**, bukan disalin — `features/*` dilarang saling
   impor, dan komposisi lintas-fitur dirakit di lapisan `app` (contoh: banner antrean
   `/warehouse/dashboard` yang memanggil fitur top-up dan trip).
7. **[docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md) sudah BEKU** — daftarnya hanya
   menyusut saat mock lama dihapus, tidak bertambah.

Ikuti slice referensi yang sudah ada: web → produk (`/owner/products`), mobile → katalog.

---

## 8. Memperbarui dokumentasi

**[docs/DEV_TASKS.md](docs/DEV_TASKS.md) adalah tracker hidup** — perbarui setiap kali
menyelesaikan sesuatu. Tanda: `[x]` selesai · `[~]` sebagian · `[ ]` belum.

Dokumen lain yang wajib ikut berubah sesuai jenis perubahan: lihat
[docs/conventions.md §8](docs/conventions.md).

---

## 9. Troubleshooting

| Gejala | Perbaikan |
|---|---|
| `pnpm <task>` gagal EPERM rename lockfile (Windows) | Jalankan `./node_modules/.bin/turbo run <task>`. Penyebab: file-watcher/antivirus; `verifyDepsBeforeRun: false` sudah mematikan auto-install |
| `mvn -pl snack-app -am spring-boot:run` gagal | **Jangan gabungkan `-am` dengan `spring-boot:run`** (goal `run` mengenai parent). Urutan benar: `mvn install -DskipTests` lalu `mvn -pl snack-app spring-boot:run` |
| Perubahan modul backend tidak terlihat saat runtime | Aplikasi memakai jar ter-install — `mvn install` ulang sebelum restart |
| Boot gagal: schema validation | Migrasi belum di-apply. `cd db-migration && flyway migrate` |
| Mengubah `V001`/`V002` tidak berefek | Flyway tidak menerapkan ulang migrasi yang sudah ter-apply. `docker compose down -v` lalu migrate ulang |
| `Could not resolve com.anekasnack:snack-common` | `cd snack-common && mvn install` |
| `*IT` gagal: Docker environment tidak ditemukan | Jalankan Docker Desktop — Testcontainers membutuhkannya |
| Backend tidak bisa konek DB | Compose mengekspos **5433/6433**, bukan 5432. Set `DB_PORT=6433` (PgBouncer) atau `DB_PORT=5433` (langsung) |
| Metro/Expo error resolusi modul | `nodeLinker: hoisted` wajib untuk Metro — jangan mengubahnya di `pnpm-workspace.yaml` |

---

## 10. Yang tidak boleh di-commit

Semuanya sudah ditutup `.gitignore`, tapi periksa `git status` sebelum commit:

| Berkas | Alasan |
|---|---|
| `.env`, `.env*.local` | Kredensial. Hanya `.env.example` yang di-commit |
| `*.jks`, `*.keystore` | Keystore signing — pakai GitHub Secrets ([docs/BUILD-MOBILE.md](docs/BUILD-MOBILE.md)) |
| `apps/mobile/android/`, `apps/mobile/ios/` | Output `expo prebuild`, ephemeral |
| `node_modules/`, `target/`, `.next/`, `dist/`, `.turbo/`, `.expo/` | Artefak build |
| `coverage/`, `*.log` | Output berjalan |

**Jangan pernah commit rahasia**, meski akan dihapus di commit berikutnya — rahasia tetap ada di
riwayat git. Bila terlanjur: rotasi kredensialnya lebih dulu, baru bersihkan riwayat.
