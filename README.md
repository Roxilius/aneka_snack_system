# Aneka Snack Minang — Frontend Monorepo

Sistem inventory & penjualan Aneka Snack: backend Spring Boot (`aneka-snack-system/`) +
**web (Owner + Warehouse)** + **mobile (Sales)** dalam satu monorepo.

> **Backend dijalankan LEBIH DULU.** Fondasi ini dulu mock-first ("app jalan penuh tanpa
> backend"), dan mock lamanya memang masih hidup — tetapi **sejak 13 Agu 2026 fitur baru
> tidak lagi menyediakan mock**, jadi menjalankan FE tanpa backend hanya menampilkan
> sebagian layar dan sisanya gagal-muat. Urutan di bawah adalah urutan yang benar.
> Alasannya deadline; aturannya di [CLAUDE.md](CLAUDE.md).

## Prasyarat
- **JDK 21**, **Maven 3.9+**, **Docker** (Postgres/Redis/PgBouncer) — untuk backend.
  Flyway CLI opsional (migrasi bisa via psql).
- **Node ≥ 22.13**, **pnpm 11.5.3** (di-pin via `packageManager`; pnpm 10 akan auto-provision).
- Android emulator / Expo Go — untuk mobile.

## Urutan menjalankan (ringkas)
```bash
# 0. sekali saja
pnpm install
cd snack-common && mvn install && cd ..
docker compose up -d postgres pgbouncer redis minio minio-init
cd db-migration && flyway -configFiles=configfile.conf migrate && cd ..

# 1. backend  → :8080   (wajib duluan)
cd aneka-snack-system && mvn install -DskipTests
$env:DB_PORT="6433"; mvn -pl snack-app spring-boot:run

# 2. isi env FE (sekali)   — apps/web/.env & apps/mobile/.env, lihat §Web dan §Mobile

# 3. web     → :3000
pnpm web

# 4. mobile  → Expo
pnpm mobile
```
Rincian tiap langkah ada di bawah. Login seed untuk ketiganya: `owner@` · `warehouse@` ·
`sales@anekasnack.com`, password `password123`.

## Task lintas workspace (Turborepo)
```bash
pnpm build      pnpm lint      pnpm typecheck      pnpm test
pnpm web        # dev server Next.js (apps/web)
pnpm mobile     # Expo start (apps/mobile)
```
> Windows: bila `pnpm <task>` bentrok EPERM lockfile, jalankan `./node_modules/.bin/turbo run <task>`.

> **`pnpm test` tetap dijalankan; `mvn test` TIDAK lagi dijalankan di gate lokal**
> (13 Agu 2026). Yang pertama hitungan detik — dan di dalamnya ada `route-permissions.test.ts`
> yang menggagalkan build saat ada entri menu tanpa `page.tsx`. Yang kedua memakai
> Testcontainers dan menghabiskan menit-menit yang tidak ada menjelang deadline, jadi build
> backend lokal memakai **`mvn install -DskipTests`**. Test backend tetap ada di repo dan
> **tetap dijalankan CI** (`backend-ci.yml`) — yang berhenti hanya gate lokalnya. Bila sebuah
> perubahan menyentuh `SchemaValidationIT`, `SchemaBoundaryIT`, atau `ArchitectureTest`,
> jalankan KELAS ITU saja (`mvn test -Dtest=ArchitectureTest`). Lihat
> [CONTRIBUTING.md §6](CONTRIBUTING.md).

## 1. Backend (aneka-snack-system) — Spring Boot 4.1 / Java 21, modular monolith @ `:8080`

**Jalankan ini lebih dulu.** Web dan mobile menunjuk ke sini.
Semua perintah dari **root repo**. Infra, backend, dan web memakai satu `docker-compose.yml`
di root (7 service: `postgres` `pgbouncer` `redis` `minio` `minio-init` `backend` `web`).

**1a) Infra lokal** — PostgreSQL **@5433** · PgBouncer **@6433** · Redis **@6379** ·
MinIO **@9000** (konsol **@9001**)
(port 5432 sengaja dihindari karena dipakai PostgreSQL Windows lokal):
```bash
docker compose up -d postgres pgbouncer redis minio minio-init
```

> **MinIO = penyimpanan foto bukti lapangan** (kunjungan, FOC, bukti transfer, swap, struk
> biaya). Bucket `anekasnack` dibuat sekali oleh `minio-init` dan disetel **public-read tanpa
> listing**; pastikan lognya berbunyi `bucket siap`. Kredensial default
> `minioadmin`/`minioadmin`, konsolnya di <http://localhost:9001>.
>
> **Backend tidak pernah menerima berkas** — ia hanya menandatangani URL unggah
> (`POST /api/files/presign`, API_CONTRACT §17) dan perangkat meng-`PUT` langsung ke MinIO.
>
> ⚠ **`S3_ENDPOINT` harus alamat yang dijangkau PERANGKAT.** Untuk emulator/web cukup
> `http://localhost:9000`; untuk ponsel fisik isi IP LAN mesin ini (mis.
> `http://192.168.1.10:9000`). Salah isi gagalnya di ponsel, bukan di backend — tidak ada
> jejaknya di log aplikasi. Env lainnya: `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`,
> `S3_PUBLIC_URL`, `S3_PRESIGN_TTL`, `S3_MAX_SIZE`.

**1b) Migrasi DB — MANUAL, sekali** (tanpa Flyway di backend; app pakai `ddl-auto=validate`
→ **gagal start** bila skema belum di-apply). Flyway CLI konek **langsung ke Postgres :5433**:
```bash
cd db-migration && flyway -configFiles=configfile.conf migrate && cd ..
```
> Tanpa Flyway CLI: jalankan `V001`→`V016` berurutan via `psql` (lihat komentar di
> `docker-compose.yml`). Skema + seed ada di sana — termasuk akun login dan data contoh.
>
> **Kalau skema berubah saat pengembangan**, berkas migrasinya **diedit langsung** lalu
> database di-reset & migrasi ulang — jangan menumpuk `V0xx` baru
> ([docs/DEV_TASKS.md](docs/DEV_TASKS.md)).

**1c) Install `snack-common`** (library mandiri, bukan modul reactor — sekali, atau tiap versinya naik):
```bash
cd snack-common && mvn install && cd ..
```

**1d) Build + run** (via PgBouncer @6433):
```bash
cd aneka-snack-system
mvn install -DskipTests
$env:DB_PORT = "6433"
$env:S3_ENDPOINT = "http://172.20.10.2:9000"
mvn -pl snack-app spring-boot:run     
# http://localhost:8080
```
> Baris `$env:...` di atas **PowerShell**. Bash/Git Bash: `DB_PORT=6433 mvn -pl snack-app spring-boot:run`.
>
> `DB_PORT=5433` → konek langsung ke Postgres (lewati PgBouncer). Jangan gabung `-am` dengan
> `spring-boot:run`. Tiap edit modul: `mvn install` ulang sebelum restart (app pakai jar ter-install).

> **JVM WAJIB berjalan di UTC** — `UtcTimeZoneVerifier` **menolak boot** bila bukan, dan itu
> disengaja: pergeseran zona tidak pernah memunculkan error, ia hanya diam-diam menggeser
> setiap timestamp (cacat 7 jam pada dashboard, 11 Agu 2026). Ketiga jalur sudah diamankan
> dan **tidak ada flag yang perlu diketik**: `spring-boot:run` lewat `<jvmArguments>` di
> `snack-app/pom.xml`, `mvn test` lewat `argLine` surefire di parent pom, container lewat
> `TZ=UTC` di `Dockerfile`.
>
> Yang BELUM diamankan: menjalankan dari **IDE** (IntelliJ Run Configuration tidak membaca
> konfigurasi `spring-boot-maven-plugin`). Di sana tambahkan `-Duser.timezone=UTC` ke
> **VM options** sendiri.
>
> Kalau toh muncul `Zona waktu JVM harus UTC, sekarang 'Asia/Jakarta'`: jalankan
> `mvn -pl snack-app spring-boot:run "-Dspring-boot.run.jvmArguments=-Duser.timezone=UTC"`.
> `-Duser.timezone=UTC` polos **tidak bekerja** (`spring-boot:run` mem-fork JVM baru, jadi
> flag itu hanya kena JVM Maven-nya), dan `TZ=UTC` **tidak bekerja di Windows** — JVM di
> sana membaca zona dari registry, bukan variabel `TZ`.

**Memastikan backend hidup** sebelum lanjut ke FE:
```bash
curl http://localhost:8080/swagger-ui.html      # atau buka di browser
```
- **Swagger UI:** `http://localhost:8080/swagger-ui.html` (OpenAPI di `/v3/api-docs`).
- **Login seed** (V003): `owner@` · `warehouse@` · `sales@anekasnack.com` — semua
  password `password123`.

**Alternatif — seluruh stack via Docker** (infra + backend sekaligus, build pertama ~beberapa menit):
```bash
docker compose up -d --build       # backend ikut ter-build & jalan di :8080
```
> Migrasi (1b) tetap harus dijalankan lebih dulu — compose **tidak** auto-migrate.

## 2. Web (apps/web) — Next.js App Router (BFF) @ `:3000`

**2a) Isi env** (sekali):
```bash
cp apps/web/.env.example apps/web/.env
# isi: API_BASE_URL=http://localhost:8080/api
```

**2b) Jalankan:**
```bash
pnpm web                      # http://localhost:3000
```

- Login: `owner@anekasnack.com` (area Owner) atau `warehouse@anekasnack.com` (area Gudang)
  — password `password123`. Owner bisa berpindah ke area Gudang lewat tautan di sidebar;
  gudang tidak sebaliknya.
- **`API_BASE_URL` kosong = mode mock**, dan itu **tidak lagi menjalankan semua layar**:
  fitur yang dibangun sejak 13 Agu 2026 tidak punya route mock, jadi ia merender keadaan
  gagal-muat — yang pertama `/warehouse/dashboard`. Mode mock tetap ada untuk layar lama,
  tapi **bukan lagi cara yang disarankan untuk mencoba aplikasi**.

## 3. Mobile (apps/mobile) — Expo RN offline-first (Sales)

**3a) Isi env** (sekali) — `localhost` tidak bisa dipakai: dari emulator/HP, ia menunjuk
ke perangkat itu sendiri, bukan ke komputer Anda.
```bash
cp apps/mobile/.env.example apps/mobile/.env
```
| Perangkat | `EXPO_PUBLIC_API_BASE_URL` |
|---|---|
| Android emulator | `http://10.0.2.2:8080` |
| iOS simulator | `http://localhost:8080` |
| HP fisik (Expo Go, satu Wi-Fi) | `http://<IP-LAN-komputer>:8080` |

**3b) Jalankan:**
```bash
pnpm mobile                   # Expo — tekan `a` untuk Android
```

- Login: `sales@anekasnack.com` / `password123`.
- **Reset cache SQLite** bila skema lokal berubah: set `EXPO_PUBLIC_RESET_DB=1` di
  `apps/mobile/.env`, jalankan sekali, lalu kosongkan lagi.
- Batas yang sama dengan web: fitur mobile yang dibangun sejak 13 Agu 2026 tidak
  menyediakan seed/mock, jadi ia butuh env terisi + backend menyala.
- Backend `http` (bukan `https`) hanya diizinkan untuk host dev — lihat Network Security
  Config di [docs/BUILD-MOBILE.md](docs/BUILD-MOBILE.md).

## Docker (self-host web)
Compose web sudah menyatu di `docker-compose.yml` root — jalankan dari **root repo**:
```bash
docker compose up -d --build web     # hanya web  → http://localhost:3000
docker compose up -d --build         # seluruh stack: infra + backend + web
```
Env dari `apps/web/.env` (dibaca saat container jalan, tak di-bake ke image); image
`anekasnack-web`. **`API_BASE_URL` punya dua nilai benar** — di dalam container `localhost`
adalah container web itu sendiri, bukan backend:

| Cara menjalankan web | `API_BASE_URL` |
|---|---|
| `pnpm web` (host) | `http://localhost:8080/api` |
| lewat compose | `http://backend:8080/api` |
| mode mock (layar lama saja) | kosong (benar di keduanya) |

> Salah satu dari dua nilai pertama, bukan dikosongkan: sejak 13 Agu 2026 mode mock tidak
> lagi menjalankan seluruh layar.

## CI/CD
- [`.github/workflows/ci.yml`](.github/workflows/ci.yml) — test/typecheck/lint/test + Trivy (config+fs);
  build image web (GHCR) & EAS mobile pada dev/staging/tag. Job ber-secret (GitGuardian, EAS) **di-skip**
  bila secret kosong → pipeline inti tetap hijau (skripsi-friendly).
- [`.github/workflows/backend-ci.yml`](.github/workflows/backend-ci.yml) — reactor Maven: install
  `snack-common` → `mvn test` (unit + controller slice + ArchUnit + IT Testcontainers).
- [`.github/workflows/mobile-apk.yml`](.github/workflows/mobile-apk.yml) — build APK via Gradle (tanpa
  kuota EAS), manual `workflow_dispatch`. Lihat [docs/BUILD-MOBILE.md](docs/BUILD-MOBILE.md).

Penjelasan tiap job, matriks branch/rilis, dan daftar secret: [docs/CICD.md](docs/CICD.md).

## Struktur
```
apps/web  apps/mobile  packages/{types,constants,contracts,format,calc,mock,theme,tsconfig,eslint-config}
```

## Dokumentasi
**Untuk developer:**
[CONTRIBUTING.md](CONTRIBUTING.md) (setup, alur branch/commit/PR, gate kualitas) ·
[docs/conventions.md](docs/conventions.md) (konvensi kode BE/FE/DB/API) ·
[docs/architecture.md](docs/architecture.md) (peta arsitektur + alasan keputusan) ·
[docs/CICD.md](docs/CICD.md) (pipeline).

**Referensi kontrak & produk:**
[docs/API_CONTRACT.md](docs/API_CONTRACT.md), [docs/DB_SCHEMA.md](docs/DB_SCHEMA.md),
[docs/PRD.md](docs/PRD.md), [docs/PDD.md](docs/PDD.md), [docs/OWNER_FLOW.md](docs/OWNER_FLOW.md).
Progres: [docs/DEV_TASKS.md](docs/DEV_TASKS.md) · Checklist hapus-mock:
[docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md).
