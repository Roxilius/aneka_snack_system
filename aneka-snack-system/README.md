# Aneka Snack Minang — Backend (Modular Monolith)

Backend Spring Boot 4.1 / Java 21 untuk Sistem Inventory & Penjualan UMKM
Aneka Snack Minang. Satu unit deployment (satu `.jar`), batas antar domain
ditegakkan fisik lewat pemisahan modul Maven (PDD §2.4.1, PRD §13.A).

## Struktur Modul (8 impl + 6 client + 1 app, reactor) + `snack-common` (lib mandiri)

| Modul | Tanggung jawab | `-client`? | Status |
|---|---|---|---|
| `snack-platform` | doc_no generator, idempotency (`@Idempotent`, filter), scheduling | ✅ | ✅ |
| `snack-auth` | users, roles, permissions, refresh_tokens, JWT/sesi | ✅ | ✅ |
| `snack-master` | categories, products, outlets, prices, routes | ✅ | ✅ |
| `snack-stock` | locations, production batch, movements, balances, opname (§5) | ✅ | ✅ |
| `snack-trip` | trips, van loading, cargo, expenses, closures | ✅ | ⏳ |
| `snack-notification` | notifications (event-driven) | ✅ | ⏳ |
| `snack-sales` | activity, quotation, invoice, receipt, FOC, refund | — | ⏳ |
| `snack-reporting` | dashboard, performance, forecast, export, bulk import | — | ⏳ |
| `snack-app` | `@SpringBootApplication`, `application.yml`, Swagger, ArchitectureTest | — | ✅ |

**`snack-common`** (`com.anekasnack:snack-common`) — library teknis generik LINTAS
project, **bukan modul reactor**: proyek terpisah di `../snack-common`, di-`mvn install`
lebih dulu. Isi: `ApiResponse<T>`/`PageResponse<T>`, `GlobalExceptionHandler`,
`ErrorCode` (interface) + `CommonErrorCode`, `BusinessException`/`ResourceNotFoundException`,
`PageResponses`, `RedisResilienceGuard`, dan idempotency generik (`@Idempotent`,
`IdempotencyFilter`, `IdempotencyStore`). Katalog kode error milik project tetap di
`snack-platform-client` (`ErrorCode implements` interface common).

Konvensi kode backend (struktur package, penamaan DTO di `model/`, pohon keputusan
`snack-common` vs `-client`) ada di [`../docs/conventions.md`](../docs/conventions.md) §3.
Peta arsitektur lengkap: [`../docs/architecture.md`](../docs/architecture.md).

Aturan main (dijaga compiler + ArchUnit di `snack-app/src/test`):

- Modul lain hanya boleh meng-import `<domain>-client` (interface + record DTO).
- `@ManyToOne` lintas modul dilarang di JPA — simpan `UUID` polos; FK tetap
  ada di DDL database (kompromi R-14).
- Util teknis generik (tanpa pengetahuan domain) → `snack-common`; kontrak/DTO
  lintas modul → `<domain>-client`. `snack-common` tidak boleh tahu domain apa pun
  (ArchUnit `snackCommonTidakBolehTahuDomain`).

## Infrastruktur Lokal (Docker Compose)

`../docker-compose.yml` menyediakan: PostgreSQL 16 **@5433** (5432 dikuasai
service Windows lokal), PgBouncer **@6433** (`pool_mode=transaction`), Redis 7
**@6379**.

```bash
docker compose up -d            # postgres + pgbouncer + redis
```

## Migrasi Database — MANUAL (deviasi sadar dari PDD §2.4.1)

Keputusan 15 Jul 2026: Flyway **tidak** dijalankan dari backend. Skema di-apply
manual dari `../db-migration/` (V001–V005) sebelum aplikasi boot;
`spring.jpa.hibernate.ddl-auto=validate` menjadi pengaman (boot gagal bila skema
DB tidak cocok dengan entity). Flyway CLI konek **langsung ke 5433** (bukan
PgBouncer):

```bash
cd ../db-migration && flyway -configFiles=configfile.conf migrate
```

> ⚠ Selama fase reset-and-rerun, mengubah V001/V002 (mis. menambah seed permission
> `stock:view`) berarti **`docker compose down -v` + migrate ulang** — Flyway tidak
> menerapkan ulang migrasi yang sudah ter-apply.

## Build & Run

`snack-common` adalah artefak mandiri: install lebih dulu bila jar belum ada di
`~/.m2`. Aplikasi memakai jar TER-INSTALL, jadi setiap edit modul wajib `install`
ulang sebelum restart.

```bash
# 1) library mandiri (sekali, atau tiap versinya naik)
cd ../snack-common && mvn install

# 2) build + test seluruh reactor (butuh Docker untuk Testcontainers IT)
mvn clean test

# 3) install jar lalu jalankan app via PgBouncer (@6433)
mvn install -DskipTests
DB_PORT=6433 mvn -pl snack-app spring-boot:run
```

> Jangan pakai `-am` bersama `spring-boot:run` (goal `run` kena parent → gagal).
> Urutan benar: `mvn install -DskipTests` lalu `mvn -pl snack-app spring-boot:run`.

Konfigurasi via env var: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
`DB_PASSWORD`, `SERVER_PORT` (**default kode**: localhost:**5432**/aneka_snack,
postgres/postgres, 8080). Compose mengekspos 5433/6433, jadi set `DB_PORT`
eksplisit: `DB_PORT=6433` (via PgBouncer) atau `DB_PORT=5433` (langsung Postgres).

## CI

[`../.github/workflows/backend-ci.yml`](../.github/workflows/backend-ci.yml) menjalankan
rantai yang sama dengan di atas pada setiap PR/push yang menyentuh `aneka-snack-system/`,
`snack-common/`, atau `db-migration/`: install `snack-common` → `mvn test` (unit +
controller slice + ArchUnit + IT Testcontainers). Detail: [`../docs/CICD.md`](../docs/CICD.md).

## Dokumentasi API

Kontrak lengkap di `../docs/` (`API_CONTRACT.md`, `DB_SCHEMA.md`, `PRD.md`,
`PDD.md`). Saat app jalan, Swagger UI di `http://localhost:8080/swagger-ui.html`
(OpenAPI di `/v3/api-docs`).
