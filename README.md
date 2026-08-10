# Aneka Snack Minang — Frontend Monorepo

Fondasi frontend **web (Owner + Warehouse)** + **mobile (Sales)** untuk sistem inventory & penjualan
Aneka Snack, berdampingan backend Spring Boot (`aneka-snack-system/`). **Mock-first & env-switchable**:
app jalan penuh tanpa backend, lalu beralih ke Spring Boot cukup mengisi variabel env.

> **UI/UX sengaja NETRAL** — fondasi ini membuktikan pola data→state→routing→auth, bukan desain final.
> Lihat [CLAUDE.md](CLAUDE.md) untuk aturan arsitektur lengkap.

## Prasyarat
- **Node ≥ 22.13**, **pnpm 11.5.3** (di-pin via `packageManager`; pnpm 10 akan auto-provision).
- Android emulator/Expo Go untuk mobile.
- **Untuk backend (opsional — FE jalan tanpa ini):** **JDK 21**, **Maven 3.9+**, **Docker** (Postgres/Redis/PgBouncer). Flyway CLI opsional (migrasi bisa via psql).

## Setup
```bash
pnpm install          # hoisted; men-link paket workspace @anekasnack/*
```

## Task lintas workspace (Turborepo)
```bash
pnpm build      pnpm lint      pnpm typecheck      pnpm test
pnpm web        # dev server Next.js (apps/web)
pnpm mobile     # Expo start (apps/mobile)
```
> Windows: bila `pnpm <task>` bentrok EPERM lockfile, jalankan `./node_modules/.bin/turbo run <task>`.

## Web (apps/web) — Next.js App Router (BFF)
```bash
pnpm web                      # http://localhost:3000 — MODE MOCK (tanpa API_BASE_URL)
```
- Mode mock: login `owner@anekasnack.com` / `warehouse@anekasnack.com` — password `password123`.
  Slice mock: dashboard owner (`/owner/dashboard`). Slice real: produk (`/owner/products`, CRUD).
- **Beralih ke backend:** salin `apps/web/.env.example` → `apps/web/.env`, isi
  `API_BASE_URL=http://localhost:8080/api`, jalankan backend `:8080`, `pnpm web`.

## Mobile (apps/mobile) — Expo RN offline-first
```bash
pnpm mobile                   # Expo — MODE MOCK (SQLite di-seed @anekasnack/mock, sync inert)
```
- Mode mock: login `sales@anekasnack.com` / `password123` → daftar produk (cache SQLite reaktif).
- **Beralih ke backend:** salin `apps/mobile/.env.example` → `apps/mobile/.env`, isi
  `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8080` (Android emulator), lalu `pnpm mobile`.

## Backend (aneka-snack-system) — Spring Boot 4.1 / Java 21, modular monolith @ `:8080`
Semua perintah dari **root repo**. Infra, backend, dan web memakai satu `docker-compose.yml`
di root (5 service: `postgres` `pgbouncer` `redis` `backend` `web`).

**1) Infra lokal** — PostgreSQL **@5433** · PgBouncer **@6433** · Redis **@6379**
(port 5432 sengaja dihindari karena dipakai PostgreSQL Windows lokal):
```bash
docker compose up -d postgres pgbouncer redis
```

**2) Migrasi DB — MANUAL, sekali** (tanpa Flyway di backend; app pakai `ddl-auto=validate`
→ gagal start bila skema belum di-apply). Flyway CLI konek **langsung ke Postgres :5433**:
```bash
cd db-migration && flyway -configFiles=configfile.conf migrate && cd ..
```
> Tanpa Flyway CLI: jalankan `V001`→`V005` via `psql` (lihat komentar di `docker-compose.yml`).

**3) Install `snack-common`** (library mandiri, bukan modul reactor — sekali, atau tiap versinya naik):
```bash
cd snack-common && mvn install && cd ..
```

**4) Build + run app** (via PgBouncer @6433):
```bash
cd aneka-snack-system
mvn install -DskipTests
$env:DB_PORT="6433"; 
mvn -pl snack-app spring-boot:run     # http://localhost:8080
```
> `DB_PORT=5433` → konek langsung ke Postgres (lewati PgBouncer). Jangan gabung `-am` dengan
> `spring-boot:run`. Tiap edit modul: `mvn install` ulang sebelum restart (app pakai jar ter-install).

- **Swagger UI:** `http://localhost:8080/swagger-ui.html` (OpenAPI di `/v3/api-docs`).
- **Login seed** (V002, sama dengan mode mock FE): `owner@` · `warehouse@` · `sales@anekasnack.com`
  — semua password `password123`.

**Alternatif — seluruh stack via Docker** (infra + backend sekaligus, build pertama ~beberapa menit):
```bash
docker compose up -d --build       # backend ikut ter-build & jalan di :8080
```
> Migrasi (langkah 2) tetap harus dijalankan lebih dulu — compose **tidak** auto-migrate.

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
| mode mock | kosong (benar di keduanya) |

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
