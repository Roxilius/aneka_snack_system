# Arsitektur Sistem — Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 1.0 |
| **Tanggal** | 29 Juli 2026 |
| **Sudut pandang** | **Sistem sebagaimana ada di kode hari ini** (bukan desain target) |
| **Dokumen desain** | [PDD.md](PDD.md) §2 — desain proses & rancangan; dokumen ini menggambarkan implementasinya |

Dokumen ini adalah peta arsitektur mandiri untuk developer: apa yang ada, bagaimana
komponennya terhubung, dan **mengapa** keputusan strukturalnya diambil. Detail spesifikasi
(DDL per tabel, payload per endpoint, user story) tetap di dokumen sumbernya dan hanya
ditautkan — supaya tidak ada dua sumber kebenaran yang bisa saling menyimpang.

**Dokumen terkait:** [conventions.md](conventions.md) (aturan menulis kode) ·
[CICD.md](CICD.md) (pipeline) · [../CONTRIBUTING.md](../CONTRIBUTING.md) (alur kerja) ·
[API_CONTRACT.md](API_CONTRACT.md) · [DB_SCHEMA.md](DB_SCHEMA.md) · [PRD.md](PRD.md)

---

## Daftar Isi

1. [Ringkasan sistem](#1-ringkasan-sistem)
2. [Diagram konteks & komponen](#2-diagram-konteks--komponen)
3. [Backend — modular monolith](#3-backend--modular-monolith)
4. [Frontend — web & mobile](#4-frontend--web--mobile)
5. [Model data](#5-model-data)
6. [Alur end-to-end](#6-alur-end-to-end)
7. [Perhatian lintas-cutting](#7-perhatian-lintas-cutting)
8. [Strategi mock-first](#8-strategi-mock-first)
9. [Deployment & infrastruktur](#9-deployment--infrastruktur)
10. [Keputusan arsitektur & alasannya](#10-keputusan-arsitektur--alasannya)
11. [Batasan yang diketahui & arah lanjut](#11-batasan-yang-diketahui--arah-lanjut)

---

## 1. Ringkasan sistem

Sistem inventory & penjualan untuk UMKM Aneka Snack Minang. Tiga aktor, dua klien, satu backend.

| Aktor | Klien | Karakter penggunaan |
|---|---|---|
| **Owner** | Web (browser) | Dashboard, master data, laporan, persetujuan |
| **Warehouse** | Web (browser) | Produksi, stok, opname, packing |
| **Sales** | Mobile (Android) | Keliling rute — **sering tanpa sinyal**, wajib jalan offline |

Perbedaan karakter itulah yang membentuk arsitekturnya: **web = server-rendered + BFF**
(selalu online, tidak perlu cache lokal), **mobile = offline-first** (SQLite lokal + outbox,
server hanya disinkronkan saat ada jaringan).

Backend adalah **modular monolith** — satu unit deployment (satu `.jar`), tetapi batas antar
domain ditegakkan **secara fisik** lewat pemisahan modul Maven, bukan sekadar konvensi package.

Repository ini adalah **hybrid monorepo**: workspace pnpm/Turborepo (frontend) dan reactor
Maven (backend) hidup berdampingan di satu root, dengan tooling yang sepenuhnya terpisah.

```
aneka_snack_system/            (akar repo — jalur absolutnya bebas)
├── apps/web            Next.js App Router (BFF)  — Owner + Warehouse
├── apps/mobile         Expo React Native         — Sales, offline-first
├── packages/*          TypeScript murni: types constants contracts format calc mock theme
├── aneka-snack-system/ Reactor Maven — 16 modul Spring Boot
├── snack-common/       Library teknis MANDIRI (bukan modul reactor)
├── db-migration/       V001..V016 SQL (init + seed per schema) — dijalankan MANUAL
├── docs/               PRD, PDD, DB_SCHEMA, API_CONTRACT, + dokumen ini
└── spike/              Spike risiko R-11 (printer ESC/POS), R-12 (offline sync)
```

---

## 2. Diagram konteks & komponen

```mermaid
graph TB
    subgraph klien["Klien"]
        SALES["Sales — Expo React Native<br/>SQLite lokal + outbox"]
        BROWSER["Owner / Warehouse — Browser"]
    end

    subgraph bff["apps/web — Next.js (server)"]
        RSC["React Server Components<br/>+ Server Actions"]
        SC["server-client.ts<br/>(BFF)"]
        MOCK["route mock /api/**<br/>(dipakai saat API_BASE_URL kosong)"]
    end

    subgraph be["Backend — Spring Boot :8080"]
        APP["snack-app<br/>modular monolith"]
    end

    subgraph infra["Infrastruktur"]
        PGB["PgBouncer :6433<br/>pool_mode=transaction"]
        PG[("PostgreSQL 16 :5433")]
        REDIS[("Redis 7 :6379<br/>sesi · cache · idempotency")]
    end

    BROWSER -->|HTTPS, cookie asnack_sid| RSC
    RSC --> SC
    SC -.->|API_BASE_URL kosong| MOCK
    SC -->|API_BASE_URL terisi| APP
    SALES -->|Bearer JWT + X-Idempotency-Key| APP
    APP --> PGB --> PG
    APP --> REDIS
```

**Dua jalur klien yang sengaja berbeda:**

- Web **tidak pernah** memanggil backend dari browser. Semua panggilan lewat server Next.js
  (pola BFF). Konsekuensinya: JWT tidak pernah sampai ke browser — browser hanya memegang
  cookie sesi opaque `asnack_sid` (httpOnly).
- Mobile memanggil backend **langsung** dengan Bearer token, karena tidak ada server perantara
  dan aplikasi harus tetap berfungsi saat backend tak terjangkau.

---

## 3. Backend — modular monolith

### 3.1 Peta modul

Reactor `aneka-snack-system/` berisi **16 modul**: 8 modul implementasi domain, 7 modul kontrak
`-client`, dan 1 modul aplikasi. Ditambah `snack-common` sebagai library eksternal.
(PRD §13.A menargetkan 15 — angka itu ditulis saat `snack-sales-client` belum ada
alasan untuk lahir; targetnya batas atas yang wajar, bukan kuota.)

| Modul | Tanggung jawab | Punya `-client`? | Status |
|---|---|---|---|
| `snack-platform` | Generator nomor dokumen, idempotency (`@Idempotent`, filter, cleanup job), scheduling, **perakit `GET /sync/pull`** | ✅ | ✅ Selesai |
| `snack-auth` | Users, roles, permissions, JWT, sesi web di Redis | ✅ | ✅ Selesai |
| `snack-master` | Categories, products, outlets, harga per outlet, routes | ✅ | ✅ Selesai |
| `snack-stock` | Locations, production batch, movements, balances, opname | ✅ | ✅ Selesai |
| `snack-trip` | Trips, van loading, cargo (+ selisih terima), expenses, closure | ✅ | ✅ Selesai (12 Agu 2026; `cargo_pickup_items` 21 Agu 2026) |
| `snack-notification` | Notifikasi (event-driven) | ✅ | ⏳ Entity saja |
| `snack-sales` | Activity, quotation, invoice, receipt, FOC, swap | ✅ | 🟡 Sisi BACA lengkap + dua jalur TULIS (`POST /receipts/office`, `POST /receipts/{id}/void`, 15 Agu 2026); sisi tulis penjualan menunggu T-2 |
| `snack-reporting` | Dashboard, performance, forecast, **ekspor laporan**, bulk import | Apache POI + OpenPDF | 🟢 Dashboard (owner/gudang/sales), forecast, performance & **ekspor (UC-O-26, 5 Sep 2026)** selesai; bulk import di luar cakupan |
| `snack-app` | `@SpringBootApplication`, `application.yml`, Swagger, `ArchitectureTest` | — | ✅ Selesai |

Sumber status: [DEV_TASKS.md](DEV_TASKS.md) (tracker hidup — perbarui saat menyelesaikan item).

> `snack-reporting` belum punya `-client` karena belum ada modul lain yang membutuhkan
> datanya. Modul `-client` dibuat **saat dibutuhkan**, bukan di muka — `snack-sales-client`
> adalah contoh persisnya: ia baru lahir 11 Agu 2026, saat dashboard owner benar-benar
> perlu membaca omzet & piutang tanpa menyentuh repository sales.

### 3.2 Mengapa batasnya fisik

Sebuah "modul" di sini bukan sekadar package Java — ia adalah **modul Maven terpisah dengan
classpath sendiri**. Modul `snack-trip` tidak pernah mencantumkan `snack-master` di `pom.xml`-nya;
yang dicantumkan adalah `snack-master-client`.

```mermaid
graph LR
    subgraph impl["Modul implementasi (punya DB, service, controller)"]
        TRIP["snack-trip"]
        MASTER["snack-master"]
    end
    subgraph kontrak["Modul kontrak (pure Java: interface + record)"]
        MC["snack-master-client<br/>ProductClient, OutletClient, PriceClient"]
    end

    TRIP -->|import| MC
    MASTER -->|implements| MC
    TRIP -.->|"DILARANG — tidak ada di classpath"| MASTER
```

Efeknya: pelanggaran batas **gagal saat kompilasi**, bukan saat review. Kelas
`com.anekasnack.master.service.ProductService` secara harfiah tidak ada di classpath
`snack-trip`, jadi tidak bisa di-import bahkan bila seseorang mau.

### 3.3 Anatomi satu modul

Struktur kanonik (contoh nyata: `snack-master`):

```
com.anekasnack.master
├── controller/          *Controller — tipis: validasi + delegasi
├── service/             *Service — interface
│   ├── impl/            *ServiceImpl — logic bisnis
│   └── cache/           MasterDataCache — cache Redis
├── repository/          *Repository — Spring Data JPA
├── entity/              JPA entity + enum status
└── model/               *Request / *Response — Java record  ← DTO di sini, BUKAN dto/
```

Modul `-client` berisi **hanya** interface + record DTO, tanpa Spring dan tanpa JPA:

```
com.anekasnack.master.client
├── ProductClient.java            interface
├── ProductClientResponse.java    record
└── package-info.java
```

Setiap package layer punya `package-info.java` berisi satu baris Javadoc berbahasa Indonesia
yang menerangkan perannya — konvensi yang berlaku di seluruh backend.

### 3.4 Penegakan otomatis

Compiler adalah lapis pertama. Lapis kedua adalah
[`ArchitectureTest.java`](../aneka-snack-system/snack-app/src/test/java/com/anekasnack/architecture/ArchitectureTest.java)
(ArchUnit), yang menangkap pelanggaran yang lolos compiler — misalnya bila seseorang menambahkan
dependency antar modul impl ke `pom.xml`.

| Test | Aturan yang dijaga |
|---|---|
| `aksesLintasDomainHanyaLewatInterfaceClient` | Domain A tidak boleh menyentuh `controller`/`service`/`repository`/`entity` domain B — hanya `..B.client..` |
| `snackCommonTidakBolehTahuDomain` | `com.anekasnack.common..` tidak boleh bergantung ke domain manapun |
| `modulClientTidakBolehBergantungFramework` | `..client..` tidak boleh menyentuh `org.springframework..` atau `jakarta.persistence..` |

Ketiganya jalan pada `mvn test` dan — sejak
[`backend-ci.yml`](../.github/workflows/backend-ci.yml) — pada setiap push/PR.

### 3.5 `snack-common` — library mandiri

`com.anekasnack:snack-common` **bukan** modul reactor. Ia proyek terpisah di
[`../snack-common/`](../snack-common/) dengan versi sendiri (saat ini `1.1.0`), di-`mvn install`
ke `~/.m2` sebelum reactor bisa di-build.

Isinya murni teknis, **nol pengetahuan domain**:

| Package | Isi |
|---|---|
| `web` | `ApiResponse<T>`, `PageResponse<T>` |
| `exception` | `GlobalExceptionHandler`, `ErrorCode` (interface), `CommonErrorCode`, `BusinessException`, `ResourceNotFoundException` |
| `paging` | `PageResponses` — jembatan `Page` Spring Data → `PageResponse` |
| `redis` | `RedisResilienceGuard` — circuit breaker + retry |
| `idempotency` | `@Idempotent`, `IdempotencyFilter`, `IdempotencyStore` |

Semua dependency Spring di dalamnya `<optional>true</optional>`, sehingga modul kontrak pure-Java
seperti `snack-platform-client` boleh bergantung ke library ini **tanpa menyeret Spring** ke
classpath-nya.

**Konsekuensi build order:** urutan `snack-common` → reactor bersifat wajib, dan setiap perubahan
`snack-common` menuntut bump semver + `mvn install` ulang. Ini harga yang dibayar untuk reusability
lintas project (dan portabilitas bila modul monolith kelak dipecah jadi microservice).

---

## 4. Frontend — web & mobile

### 4.1 Arah dependensi (berlaku di kedua app)

```
app → features → (services · db · shared)
                 features TIDAK boleh impor features lain
db · services → shared
shared = lapisan terbawah, tidak pernah impor ke atas
```

Larangan **feature → feature** adalah aturan paling ketat di FE. Bila dua feature butuh saling
tahu, orkestrasinya naik ke lapisan app (contoh nyata: `apps/mobile/src/sync/engine.ts` ditaruh di
`src/sync/`, bukan di dalam `features/`, justru untuk menghindari `features/sales` mengimpor
`features/catalog`).

Untuk `packages/*`:

```mermaid
graph LR
    TYPES["types"]
    CONST["constants"]
    THEME["theme"]
    CONTRACTS["contracts"]
    CALC["calc"]
    FORMAT["format"]
    MOCK["mock"]
    APPS["apps/web · apps/mobile"]

    CONTRACTS --> TYPES
    CONTRACTS --> CONST
    MOCK --> TYPES
    APPS --> TYPES
    APPS --> CONST
    APPS --> THEME
    APPS --> CONTRACTS
    APPS --> CALC
    APPS --> FORMAT
    APPS --> MOCK
```

`packages/*` adalah TypeScript murni dan **dilarang** mengimpor React, `next/*`, `react-native`,
API DOM, atau I/O apa pun (`fetch`, `fs`, `AsyncStorage`). Itulah yang membuatnya bisa dipakai
kedua app sekaligus dan bisa diuji dengan vitest tanpa environment.

### 4.2 Web — Next.js App Router dengan pola BFF

Titik pusatnya: [`apps/web/src/server/server-client.ts`](../apps/web/src/server/server-client.ts).
File ini **permanen** — tidak dihapus saat backend siap.

```mermaid
sequenceDiagram
    participant B as Browser
    participant RSC as Server Component / Action
    participant SC as server-client.ts
    participant M as route mock /api/**
    participant BE as Spring Boot

    B->>RSC: request halaman (cookie asnack_sid)
    RSC->>SC: serverApiGet("/api/products", schema)
    alt API_BASE_URL kosong
        SC->>M: GET http://localhost:3000/api/products
        M-->>SC: ApiResponse<T>
    else API_BASE_URL terisi
        Note over SC: strip prefix /api
        SC->>BE: GET {API_BASE_URL}/products<br/>Cookie: asnack_sid, X-Client-Type: web
        BE-->>SC: ApiResponse<T>
    end
    SC->>SC: schema.safeParse(json.data)
    SC-->>RSC: T | null
    RSC-->>B: HTML
```

Detail yang penting dipahami:

- `API_BASE_URL` adalah env **server-only** (bukan `NEXT_PUBLIC_`). Kosong ⇒ base di-resolve ke
  host Next sendiri sehingga route mock `src/app/api/**` yang melayani. Inilah realisasi janji
  "BE ready = cukup isi env".
- Backend memakai path kontrak **tanpa** prefix `/api`, jadi prefix di-strip saat mode eksternal.
- Cookie diteruskan **apa adanya**; backend me-resolve cookie → JWT internal. Header
  `X-Client-Type: web` menandai bahwa autentikasi lewat sesi cookie, bukan Bearer.
- Respons BE **divalidasi** dengan skema dari `@anekasnack/contracts` sebelum dipercaya
  (boundary validation). `server-client.ts` sendiri tidak mengimpor `zod` — ia hanya menerima
  antarmuka struktural `ResponseValidator<T>`.

**Auth & otorisasi web:** login lewat Server Action → `getSessionUser()` (dibungkus React `cache`,
jadi satu request = satu panggilan `/auth/me`) → guard halaman `requirePermissionPage`. Gating
menu dan tombol memakai **permission granular** dari `user.role.permissions`, **bukan** nama role —
supaya penambahan role baru tidak menuntut perubahan kode.

**Struktur route:**

```
apps/web/src/app/
├── (auth)/login              grup () = shell, TIDAK muncul di URL
├── (owner)/owner/*           → /owner/...
├── (warehouse)/warehouse/*   → /warehouse/...
└── api/**                    route mock (KLASTER MOCK — dihapus saat BE siap)
```

**State = URL-first.** Filter, paging, dan sorting hidup di `searchParams`, bukan di state React.
Di Next 16, `searchParams` dan `params` adalah **Promise** dan wajib di-`await`.

### 4.3 Mobile — Expo React Native offline-first

Mobile memakai pendekatan **hybrid**: feature-sliced untuk sebagian besar layar, ditambah
**inti ports & adapters** (`src/core/`) khusus untuk logika yang menyangkut uang dan
tidak reversibel. Bukan Clean Architecture di semua tempat — hanya di tempat yang membayar.

```mermaid
graph TB
    subgraph atas["Lapisan atas"]
        SCREEN["features/*/screens — layar"]
        HOOKS["shared/hooks · sync/hooks"]
        ENGINE["sync/engine.ts — guard re-entrancy"]
    end

    subgraph inti["core/ — bebas framework, DAPAT DIUJI di Node"]
        UC["usecases/ — push-outbox · enqueue-mutation"]
        PORTS["ports.ts — OutboxPort · SyncTransportPort<br/>ClockPort · IdPort"]
        CONT["container.ts — composition root"]
    end

    subgraph bawah["Adapter — implementasi konkret"]
        DAO["db/dao/*.dao.ts"]
        TRANSPORT["adapters/http-transport.ts"]
        SYS["adapters/system.ts — jam · uuid"]
        SQLITE[("SQLite — Drizzle + expo-sqlite")]
        HTTP["services/http/client.ts"]
        BE["Spring Boot"]
    end

    SCREEN --> HOOKS
    HOOKS --> DAO
    ENGINE --> CONT
    CONT --> UC
    UC -->|hanya kenal| PORTS
    CONT -.->|merakit| DAO
    CONT -.->|merakit| TRANSPORT
    CONT -.->|merakit| SYS
    DAO --> SQLITE
    TRANSPORT --> HTTP
    HTTP --> BE
```

Perhatikan arah panah `UC → PORTS`: usecase **tidak pernah** mengimpor adapter. Yang tahu
implementasi konkret hanya `container.ts`. Itulah yang membuat `pushOutbox` bisa diuji di
Node tanpa emulator, SQLite, maupun jaringan — dan mengapa `apps/mobile` akhirnya punya test.

**Mengapa hanya dua usecase?** Kriterianya: menyangkut uang/integritas data, tidak reversibel,
dan mustahil diuji lewat UI. `push-outbox` (urutan push, retry, batas percobaan) dan
`enqueue-mutation` (kelahiran kunci idempotensi) memenuhi ketiganya. Katalog dan auth tidak —
keduanya tetap screen → hook → DAO langsung, tanpa seremoni tambahan.

Aturan intinya: **screen tidak pernah menyentuh DB atau HTTP langsung.** Selalu lewat
hooks → dao (baca) / services (mutasi online) / outbox (mutasi tertunda).

Aturan ini **ditegakkan otomatis** oleh `no-restricted-imports` di
[`apps/mobile/eslint.config.js`](../apps/mobile/eslint.config.js) — perannya setara ArchUnit di
backend: pelanggaran gagal di `pnpm lint` dan di CI, bukan menunggu tertangkap saat review.

| Rule | Yang dijaga |
|---|---|
| 1 | Driver SQLite hanya boleh diimpor `src/db/client.ts` & `src/db/reactive.ts` |
| 2 | `features/*` tidak saling impor, dan tidak menembus `db/client`/`db/schema` |
| 3 | `services/*` & `shared/*` tidak boleh mengimpor `features/*` (lapisan terbawah) |

- **`app/` = route tipis** yang hanya me-re-export screen dari `src/`. Semua logic di `src/`.
  Jangan pernah membuat `src/app/` — akan bentrok dengan konvensi Expo Router.
  Komposisi lintas-feature (mis. tombol keluar di header tab) adalah tugas **lapisan app**,
  bukan screen.
- **Driver SQLite terisolasi** di [`src/db/client.ts`](../apps/mobile/src/db/client.ts) dan
  `src/db/reactive.ts`. Hanya dua file itu yang menyentuh `expo-sqlite`/`drizzle-orm/expo-sqlite`,
  sehingga swap ke `op-sqlite` untuk produksi cukup mengganti keduanya — schema, DAO, dan fitur
  tidak berubah. Runner migrasi di-re-export lewat `db/client.ts` agar `bootstrap/` tidak menjadi
  titik sentuh ketiga.
- **DAO menyediakan dua bentuk baca**: `*Query()` mengembalikan query builder yang **belum**
  dieksekusi (untuk `useLiveQuery`), sementara `list*()` mengeksekusinya. Tanpa bentuk pertama,
  hook reaktif akan terpaksa menyusun query sendiri dan menembus lapisan DAO.
- **Bentuk tabel berhenti di `db/`.** `db/mappers/*.mapper.ts` menerjemahkan row ⇄ domain;
  yang keluar dari DAO adalah `Product` dari `@anekasnack/types`, bukan `ProductRow` bentukan
  Drizzle. Mapper-nya murni (hanya impor tipe) sehingga ikut diuji di Node bersama `core/`.
  Aturan lengkap + peringatannya: [conventions.md §4.6](conventions.md).
- **Sync**: PULL adalah **agregat** `GET /api/sync/pull` (satu panggilan untuk semua domain,
  bukan per-resource). PUSH adalah **per-endpoint**, dijalankan dalam urutan dependency
  (`OUTBOX_PUSH_ORDER` dari `@anekasnack/contracts`) dan setiap entri membawa
  `X-Idempotency-Key` miliknya sendiri. Retry sampai `MAX_ATTEMPTS = 5`, lalu entri ditandai
  `needs_review`.
- **`services/http` tidak mengimpor `features`.** Auth mendaftarkan callback refresh-token lewat
  `setAuthCallbacks()` — memutus siklus yang akan terjadi bila HTTP client memanggil modul auth
  secara langsung.
- Auth mobile memakai Bearer + **refresh token rotation**.

---

## 5. Model data

Detail DDL 45 tabel, kamus data, indexing, dan trigger ada di [DB_SCHEMA.md](DB_SCHEMA.md).
Berikut agregat utama pada tingkat modul:

```mermaid
erDiagram
    users }o--|| roles : "punya"
    roles ||--o{ role_permissions : "memberi"
    permissions ||--o{ role_permissions : "tercantum"

    categories ||--o{ products : "mengelompokkan"
    price_codes ||--o{ price_code_items : "berisi"
    products ||--o{ price_code_items : "diberi harga"
    price_codes ||--o{ outlets : "dipakai"
    routes ||--o{ route_outlets : "berisi"
    outlets ||--o{ route_outlets : "termasuk"

    products ||--o{ stock_movements : "bergerak"
    stock_movements }o--|| stock_locations : "di lokasi"

    routes ||--o{ trips : "dijadwalkan"
    users ||--o{ trips : "dikendarai"
    trips ||--o{ trip_van_loadings : "memuat"
    trips ||--o{ cargo_shipments : "mengirim"
    trips ||--o{ activities : "mengunjungi"

    activities ||--o{ invoices : "menghasilkan"
    invoices ||--o{ receipts : "dibayar"
```

Batas modul di kode **tidak** dicerminkan sebagai batas skema: seluruh tabel berada di satu
database. FK lintas domain tetap ada di DDL. Yang dilarang adalah `@ManyToOne` lintas modul di
JPA — relasi lintas domain disimpan sebagai `UUID` polos. Ini kompromi sadar terhadap risiko R-14
(lihat [§10](#10-keputusan-arsitektur--alasannya)).

**Konvensi struktural yang wajib diketahui:**

- **`StockMovement` adalah satu-satunya pintu perubahan saldo stok.** Tidak ada kode yang
  meng-`UPDATE` balance secara langsung; semuanya lewat `StockMovementService` dengan lock
  pesimistik dan penolakan bila stok kurang. Saldo adalah turunan, bukan sumber kebenaran.
- Uang selalu **integer Rupiah** (`bigint` untuk agregat) — tidak ada tipe desimal di mana pun.
- Waktu disimpan `TIMESTAMP` tanpa timezone berisi **UTC**; konversi ke WIB hanya terjadi di
  lapisan presentasi lewat `@anekasnack/format`.
- Soft delete `deleted_at TIMESTAMP NULL`; baris aktif = `NULL`.

---

## 6. Alur end-to-end

### 6.1 Login web — sesi cookie opaque

```mermaid
sequenceDiagram
    participant B as Browser
    participant SA as Server Action
    participant SC as server-client.ts
    participant BE as snack-auth
    participant R as Redis

    B->>SA: submit form login
    SA->>SC: POST /api/auth/login<br/>{ email, password, platform: "WEB" }
    SC->>BE: POST /auth/login (X-Client-Type: web)
    BE->>BE: verifikasi kredensial
    BE->>R: simpan sesi → sid opaque
    BE-->>SC: Set-Cookie: asnack_sid (httpOnly)
    SC-->>SA: ApiResponse
    SA-->>B: redirect + cookie
    Note over B: JWT TIDAK PERNAH sampai ke browser
```

`platform` dikirim di **body**, bukan header — keputusan terkunci yang membedakan alur `WEB`
(sesi cookie) dari `MOBILE` (Bearer).

### 6.2 Login mobile + sync pull

```mermaid
sequenceDiagram
    participant S as Screen
    participant A as features/auth/api
    participant E as sync/engine.ts
    participant BE as Spring Boot
    participant DB as SQLite

    S->>A: login(email, password, platform: "MOBILE")
    A->>BE: POST /auth/login
    BE-->>A: { accessToken, refreshToken, user }
    A->>A: simpan token (secure storage)
    S->>E: sync()
    E->>BE: GET /api/sync/pull?since=... (Bearer)
    BE-->>E: agregat semua domain
    E->>DB: upsert per tabel + catat sync-meta
    DB-->>S: useLiveQuery memicu re-render
```

Pull bersifat **agregat**: satu endpoint mengembalikan perubahan seluruh domain sejak
timestamp terakhir, bukan satu panggilan per resource. Ini mengurangi round-trip pada jaringan
lapangan yang buruk.

### 6.3 Transaksi offline → outbox → push idempoten

```mermaid
sequenceDiagram
    participant S as Screen
    participant O as outbox.dao
    participant DB as SQLite
    participant E as sync/engine.ts
    participant BE as snack-platform
    participant R as Redis

    Note over S,DB: OFFLINE
    S->>O: enqueue(endpoint, method, payload, idempotencyKey=UUIDv4)
    O->>DB: INSERT outbox (status=pending)
    S->>DB: tulis data lokal (optimistic)

    Note over E,R: ONLINE kembali
    E->>O: listAll() → urutkan per OUTBOX_PUSH_ORDER
    loop tiap entri pending
        E->>BE: POST endpoint (X-Idempotency-Key)
        alt kunci belum pernah dilihat
            BE->>BE: proses
            BE->>R: cache respons 2xx
        else kunci sudah ada
            R-->>BE: respons tersimpan
        end
        BE-->>E: ApiResponse
        E->>O: status=synced
    end
```

Idempotency menyelesaikan masalah paling khas offline-first: perangkat kehilangan sinyal
**setelah** server memproses tapi **sebelum** respons diterima. Saat retry, server mengenali
`X-Idempotency-Key` yang sama dan mengembalikan respons tersimpan alih-alih memproses ulang —
sehingga satu invoice tidak menjadi dua. Hanya respons **2xx** yang di-cache, agar kegagalan
sementara tetap bisa di-retry.

---

## 7. Perhatian lintas-cutting

| Aspek | Implementasi | Lokasi |
|---|---|---|
| **Autentikasi** | Mobile: JWT Bearer + refresh rotation. Web: sesi opaque di Redis, cookie httpOnly `asnack_sid` | `snack-auth` |
| **Otorisasi** | RBAC **granular per-permission** (`stock:view`, `outlet:create`, …), bukan pengecekan nama role. Cache permission langsung berlaku saat diubah (evict) | `snack-auth` + `requirePermissionPage` (web) |
| **Idempotency** | Anotasi `@Idempotent` + `IdempotencyFilter`; header `X-Idempotency-Key` (UUID v4); hanya 2xx di-cache; cleanup job terjadwal | `snack-platform` + `snack-common` |
| **Caching** | Redis 2 lapis dengan versioning list (invalidasi list tanpa menyapu seluruh key) | `MasterDataCache` |
| **Ketahanan Redis** | `RedisResilienceGuard` — circuit breaker + retry (resilience4j core, bukan starter Spring) | `snack-common` |
| **Penomoran dokumen** | `DocumentNumberService.next(prefix)`, reset per tahun, row lock agar aman dari race | `snack-platform` |
| **Error handling** | `GlobalExceptionHandler` → envelope `ApiResponse`; katalog `ErrorCode` project di `snack-platform-client` yang `implements` interface `ErrorCode` milik common | `snack-common` + `snack-platform-client` |
| **Dokumentasi API** | springdoc 3.x → Swagger UI di `/swagger-ui.html`, OpenAPI di `/v3/api-docs` | `snack-app/config` |

---

## 8. Strategi mock-first

> **Dihentikan untuk pekerjaan BARU sejak 13 Agustus 2026.** Bagian ini menggambarkan
> mekanisme yang masih hidup dan tetap dirawat — saklarnya permanen, mock yang ada tidak
> dibongkar — tetapi **fitur baru tidak lagi menyediakan sisi mock-nya**. Layar/endpoint
> yang lahir setelah tanggal ini hanya berjalan dengan env terisi dan backend menyala,
> dan itu keputusan sadar (deadline), bukan celah yang belum ditambal. Konsekuensinya
> klaim "frontend berjalan penuh tanpa backend" di bawah kini hanya benar untuk layar
> yang dibangun SEBELUM tanggal itu. Aturannya di `CLAUDE.md`; daftar mock yang ada
> dibekukan di [FE-MOCK-CHECKLIST.md](FE-MOCK-CHECKLIST.md).

Prinsipnya: **frontend berjalan penuh tanpa backend**, dan peralihan ke backend nyata cukup
mengisi env — tanpa mengubah kode layar. Saklarnya diletakkan di **lapisan yang tepat**, sedekat
mungkin ke batas I/O.

| App | Saklar | Mekanisme |
|---|---|---|
| **Web** | `API_BASE_URL` | Kosong ⇒ `server-client.ts` mengarah ke host sendiri ⇒ route `src/app/api/**` melayani. Terisi ⇒ forward ke Spring Boot. |
| **Mobile — domain** | `env.useMock` | `sync/engine.ts` short-circuit: pull inert, push langsung menandai entri `synced` **lewat jalur data yang sama**. Satu-satunya cabang mock di engine. |
| **Mobile — auth** | `env.useMock` | `features/auth/api/index.ts` memilih `authMock` atau `authHttp`. Terpisah karena auth dipanggil **sebelum** sync engine hidup. |

**Yang dibuang saat backend siap** — `apps/web/src/app/api/**`, `apps/web/src/server/mock-store.ts`,
`apps/mobile/src/features/auth/api/auth.mock.ts`, `apps/mobile/src/bootstrap/seed.ts`, dan blok
`if (env.useMock)` di `sync/engine.ts`.

**Yang PERMANEN** — `server-client.ts`, `views.ts`, `actions.ts`, guard/session, `services/http`,
**mesin** `sync/engine.ts`, seluruh dao, dan `packages/*`.

Checklist lengkap + langkah verifikasi: [FE-MOCK-CHECKLIST.md](FE-MOCK-CHECKLIST.md).

---

## 9. Deployment & infrastruktur

### 9.1 Lokal

`docker-compose.yml` di root menyediakan **lima** service — seluruh stack dalam satu file:

| Service | Image | Port host | Catatan |
|---|---|---|---|
| `postgres` | `postgres:16` | **5433** | 5432 sengaja dihindari — dipakai service PostgreSQL Windows lokal |
| `pgbouncer` | `bitnamilegacy/pgbouncer` | **6433** | `pool_mode=transaction` |
| `redis` | `redis:7` | 6379 | Sesi, cache, idempotency |
| `backend` | build dari `aneka-snack-system/Dockerfile` | 8080 | Opsional — bisa juga `mvn spring-boot:run` |
| `web` | build dari `apps/web/Dockerfile` (context = **root**) | 3000 | Env dari `apps/web/.env`, dibaca saat container jalan |

Aplikasi normalnya konek lewat PgBouncer (`DB_PORT=6433`); `DB_PORT=5433` menembus langsung ke
Postgres.

> **`API_BASE_URL` punya dua nilai benar.** Di dalam container, `localhost` adalah container
> web itu sendiri — bukan backend. Untuk `pnpm web` di host pakai `http://localhost:8080/api`;
> lewat compose pakai `http://backend:8080/api` (nama service, satu network); kosongkan untuk
> mode mock. Menyatukan compose web ke root-lah yang membuat bentuk kedua mungkin: sebelumnya
> web mendapat network sendiri dan tak bisa me-resolve nama `backend` sama sekali.

### 9.2 Migrasi database — manual

**Deviasi sadar dari PDD §2.4.1 (keputusan 15 Juli 2026):** Flyway **tidak** dijalankan dari
backend. Skema di-apply manual dari `db-migration/` (V001–V016) sebelum aplikasi boot, dan
`spring.jpa.hibernate.ddl-auto=validate` menjadi pengaman — boot **gagal** bila skema DB tidak
cocok dengan entity.

```bash
cd db-migration && flyway -configFiles=configfile.conf migrate
```

Flyway CLI konek **langsung ke 5433**, bukan lewat PgBouncer.

> Selama fase reset-and-rerun, mengubah `V001`/`V002` berarti `docker compose down -v` +
> migrate ulang — Flyway tidak menerapkan ulang migrasi yang sudah ter-apply.

Konsekuensi menarik: `PostgresIT` (basis seluruh integration test) menyalin `V001` dan `V002`
**yang sama persis** ke container Testcontainers lewat `docker-entrypoint-initdb.d`. Jadi test
berjalan di atas skema **dan** seed produksi yang asli — bukan fixture buatan.

### 9.3 Artefak yang dihasilkan

| Artefak | Cara build | Tujuan |
|---|---|---|
| Backend `.jar` | `aneka-snack-system/Dockerfile` (multi-stage `maven:3.9-eclipse-temurin-21` → `eclipse-temurin:21-jre`, user non-root `snack`) | Image `aneka-snack-backend` |
| Image web | `apps/web/Dockerfile` (multi-stage Node alpine + pnpm, Next standalone, non-root) | GHCR `ghcr.io/<owner>/anekasnack-web` |
| APK/AAB mobile | EAS cloud (`ci.yml`) **atau** Gradle di runner (`mobile-apk.yml`) | Artifact GitHub / EAS |

Detail pipeline: [CICD.md](CICD.md).

---

## 10. Keputusan arsitektur & alasannya

| # | Keputusan | Alasan | Konsekuensi |
|---|---|---|---|
| 1 | **Modular monolith**, bukan microservice | Tim satu orang, skala UMKM. Batas modul tetap dijaga agar bisa dipecah kelak | Satu deployment, satu DB — tapi refactor lintas modul jadi mahal (harus lewat `-client`) |
| 1b | **Batas modul ditegakkan di database juga: schema per modul + FK lintas schema DILARANG** (8 Agu 2026) | Nama schema saja tidak memutus kopling — PostgreSQL mengizinkan FK lintas schema. Yang mengunci modul jadi satu deployment adalah CONSTRAINT-nya, jadi **61 FK lintas modul dilepas**; kolomnya tetap sebagai UUID polos. Ditegakkan `SchemaBoundaryIT` (membaca `pg_constraint` pada skema hasil migrasi asli), bukan sekadar ditulis | Sebuah modul kini bisa dipindah ke database/service tersendiri tanpa membongkar tabel modul lain. **Harganya, sadar:** PostgreSQL tak lagi mencegah baris yatim lintas modul — pencegahannya pindah ke service (pola: guard `existsByCategoryId` di `CategoryServiceImpl.delete`). Konsekuensi turunan: **baca data modul lain lewat `-client`, bukan view lintas schema** (forecast → `StockForecastClient`; view `receivables` dijadikan murni `sales`, `outlet_name` diisi `OutletClient`) |
| 2 | Batas modul = **modul Maven**, bukan package | Compiler menegakkan aturan; review manual tidak perlu | Menambah dependency antar domain menuntut membuat modul `-client` dulu |
| 3 | **`@ManyToOne` lintas modul dilarang** → simpan `UUID` polos | Entity domain lain tidak ada di classpath (konsekuensi #2). Kompromi risiko **R-14** | Kehilangan lazy-loading JPA lintas domain; join dilakukan eksplisit atau lewat `-client` (batch, anti-N+1) |
| 4 | **`snack-common` = artefak mandiri ber-semver** | Reusable lintas project; ikut terbawa bila modul dipecah jadi microservice | Wajib `mvn install` duluan; setiap perubahan menuntut bump versi |
| 5 | **Tanpa Flyway di runtime**, migrasi manual | Kontrol penuh atas kapan skema berubah pada fase pengembangan | `ddl-auto=validate` jadi pengaman wajib; setup pertama punya langkah manual ekstra |
| 6 | **Port 5433/6433**, bukan 5432/6432 | 5432 dikuasai service PostgreSQL Windows lokal di mesin pengembangan | Semua perintah wajib menyebut port eksplisit |
| 7 | **PgBouncer `pool_mode=transaction`** | Efisiensi koneksi | Prepared statement bernama & session-level state tidak boleh dipakai |
| 8 | **Web = BFF**, browser tak pernah panggil BE | JWT tidak pernah sampai ke browser; CORS lenyap; satu titik switch mock | Semua data-fetch harus lewat server — tidak ada `fetch` dari client component |
| 9 | **Mobile offline-first** (SQLite + outbox) | Sales bekerja di area tanpa sinyal — kebutuhan bisnis, bukan optimasi | Kompleksitas sync, konflik, dan idempotency harus ditangani eksplisit |
| 10 | **Mock-first & env-switchable** | FE bisa dibangun paralel dengan BE; demo tanpa infrastruktur | Ada klaster mock yang harus dihapus terencana ([FE-MOCK-CHECKLIST.md](FE-MOCK-CHECKLIST.md)) |
| 11 | **`platform` di body login**, bukan header | Satu endpoint melayani dua alur auth yang berbeda hasilnya (cookie vs Bearer) | Klien wajib mengirimnya; tidak bisa di-infer server-side |
| 12 | **`X-Idempotency-Key` (UUID v4)** untuk mutasi create/payment mobile | Retry offline tidak boleh menggandakan transaksi | Klien wajib membuat & menyimpan kunci bersama entri outbox |
| 13 | **Sync pull agregat**, push per-endpoint | Pull: minimalkan round-trip di jaringan buruk. Push: reuse endpoint yang sudah ada + urutan dependency | Satu endpoint pull jadi besar dan harus dijaga versinya |
| 14 | **Uang = integer Rupiah**, waktu UTC | Menghilangkan seluruh kelas bug pembulatan floating-point & timezone | Konversi WIB hanya boleh lewat `@anekasnack/format` |
| 15 | **Wire JSON camelCase**, tanpa konversi snake↔camel | Menghapus satu lapisan transformasi dan sumber bug | Nama kolom DB (`snake_case`) dan field JSON (`camelCase`) memang berbeda — itu disengaja |
| 16 | **`packages/*` TypeScript murni**, tanpa React/RN/DOM/I/O | Dipakai bersama web + mobile; bisa diuji tanpa environment | Logic apa pun yang menyentuh I/O harus tinggal di app, bukan package |
| 17 | **`nodeLinker: hoisted`** di pnpm | Metro (Expo) tidak mendukung symlink pnpm default | Kehilangan isolasi dependency ketat khas pnpm |
| 18 | ~~**UI/UX sengaja netral** pada fase ini~~ — **TIDAK LAGI BERLAKU sejak 8 Agu 2026** | Fase desain sudah dimulai; 17 layar digarap sungguhan | Acuannya di CLAUDE.md & conventions.md §4. Yang masih berlaku: layar yang BELUM digarap tetap `under-construction` dan komposisinya belum boleh dikunci |

---

## 11. Batasan yang diketahui & arah lanjut

**Yang belum selesai:**

- `snack-sales` (sisi TULIS), `snack-notification`, dan sebagian `snack-reporting` **baru
  sampai entity** — logika bisnis, service, dan controller belum ada. Entity-nya sudah lolos
  `SchemaValidationIT`. **`snack-trip` SELESAI 12 Agu 2026** (5 controller, 7 service,
  seluruh repository) beserta layar web-nya.
- Endpoint `POST /outlets/{id}/reject` di `snack-master` masih terbuka.
- Fitur domain web/mobile menyusul mengikuti pola slice referensi yang sudah ada
  (web: produk; mobile: katalog).

**Batasan arsitektur saat ini:**

- **Fase desain sudah dimulai (8 Agu 2026)** — 17 layar digarap sungguhan, 10 sisanya masih
  `under-construction`. Yang belum digarap tetap tidak boleh dikunci komposisinya; acuan
  visual & arsitekturnya ada di CLAUDE.md.
- **Tidak ada auto-deploy.** Image web berhenti di GHCR; belum ada target server.
- **Monolit modular, belum microservice — dan yang menahannya bukan kode.** Audit 12 Agu 2026
  (TECH_DEBT T-16) menemukan modularnya sudah bersih: nol impor lintas-modul ke implementasi,
  `snack-auth`/`snack-platform` ber-`scope=test` di keempat modul bisnis, dan **nol FK
  lintas-schema** (aturan conventions.md §5 benar-benar ditegakkan). Yang menahan adalah
  jaminan RUNTIME: satu `DataSource` membuat `CargoServiceImpl.createShipment` menulis
  dokumen + memindahkan stok dalam satu transaksi. Memecahnya menuntut saga/outbox, dan itu
  keputusan yang jauh lebih besar daripada gateway atau service discovery.
- **Tidak ada e2e test** (Playwright/Detox) dan **tidak ada coverage gate** (jacoco belum dipasang).
- **Yang teruji hanya lapisan murni.** Mobile: `src/core/**` + `src/db/mappers/**`.
  Web: `src/shared/**`. Komponen, hook, DAO, Server Component/Action, dan view-model belum —
  semuanya butuh runtime framework. Batas `include` di tiap `vitest.config.ts` sekaligus
  menjadi petunjuk ke mana logic layak dipindah bila ingin bisa diuji.
- **Baru entity `Product` yang punya mapper.** `Outlet`, `Invoice`, `Receivable`, dan `Trip`
  masih di-upsert langsung oleh `sync/pull.ts` dan belum pernah dibaca layar — begitu salah
  satunya dipakai UI, ia wajib dapat mapper lebih dulu ([conventions.md §4.6](conventions.md)).
- **Lima usecase kini di balik port**: `push-outbox`, `enqueue-mutation`,
  `single-flight-refresh`, `pull-delta`, dan `session` (login/logout/restore/refresh).
  Sisa logic mobile masih di hook/screen — memang disengaja (kriteria di
  [conventions.md](conventions.md) §4.6), tapi fitur sales mendatang harus sadar
  kapan naik ke `core/`.
- **Penegakan arsitektur kini simetris** (web + mobile + packages), tetapi mekanismenya berbeda:
  mobile `import/no-restricted-paths`, web & packages `no-restricted-imports`. Aturan yang
  bersifat *penempatan* (route tipis, anotasi return type hook) tetap tak bisa dilinter.
- Backend belum punya observabilitas terstruktur di luar Actuator (tanpa tracing/metrics export).

**Arah lanjut yang wajar:** selesaikan modul `-client` yang dibutuhkan trip & sales lebih dulu
(lihat [DEV_TASKS.md](DEV_TASKS.md) bagian "Kontrak antar modul"), karena kontrak itulah yang
memblokir pengembangan dua modul terbesar berikutnya.
