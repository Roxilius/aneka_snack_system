# Product Design Document (PDD)
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 2.0 |
| **Tanggal** | 15 Juli 2026 |
| **Penulis** | Fajri Khairan Masti (NIM 02032311021) |
| **Program Studi** | Sistem Informasi, UNIPA Pasim |
| **Status** | Final — Fase Elaboration RUP |

### Revision History

| Versi | Tanggal | Penulis | Catatan Perubahan |
|---|---|---|---|
| 1.0 | 27 Mei 2026 | Fajri K. M. | Draft awal fase Elaboration: use case, activity, sequence, class, & state diagram; wireframe per peran |
| 2.0 | 15 Juli 2026 | Fajri K. M. | Menyesuaikan [PRD.md](PRD.md) v3.0: §2.4 Pola Arsitektur backend **modular monolith** (`-client`/`-impl` + ArchUnit) beserta pemetaan modul & aturan relasi antar modul; §9.6 alur autentikasi web (httpOnly cookie via BFF) vs mobile (Keychain); §2.2 deployment dua service aplikasi |
| 2.1 | 16 Juli 2026 | Fajri K. M. | Amandemen §9.1/§9.4/§9.6 mengikuti implementasi FR-AUTH: refresh token disimpan **Redis** (bukan tabel `refresh_tokens`); login web `platform=WEB` memakai **opaque session di backend** (cookie sid `asnack_sid`, JWT server-side, transparent refresh) — menggantikan penyimpanan token oleh BFF; endpoint `/auth/refresh` menjadi mobile-only. Lihat [API_CONTRACT.md](API_CONTRACT.md) v2.1 §2 dan [DB_SCHEMA.md](DB_SCHEMA.md) v1.1 §3.1 |
| 2.2 | 19 Juli 2026 | Fajri K. M. | Penyesuaian dari pendalaman alur bisnis (lihat §7): opname van akhir trip dikerjakan gudang, stok van dikosongkan tiap trip, konsinyasi dan titip barang bisa lintas trip, pembayaran berdiri sendiri, dan urutan kegiatan di outlet diperjelas. Cakupan MVP bertambah (cargo, titip, biaya trip, setoran) dengan tiga fitur baru: permintaan top-up, swap, dan packing list. Selaras dengan PRD, DB_SCHEMA, dan API_CONTRACT. |
| 2.3 | 12 Sep 2026 | Fajri K. M. | §4 Activity Diagram **dipindah** ke [activity-diagram.md](activity-diagram.md): satu diagram UML (PlantUML, ber-*swimlane*) per use case aktif di [USE_CASE_MODEL.md](USE_CASE_MODEL.md). Tiga diagram lama di §4 dihapus karena sudah menyimpang dari alur yang berlaku. |
| 2.4 | 12 Sep 2026 | Fajri K. M. | §5 Sequence Diagram **dipindah** ke [diagrams/sequence/](diagrams/sequence/): satu berkas draw.io per use case, gaya BCE dengan nama Controller/Service/Entity dan method sesuai kode. Tiga diagram lama di §5 dihapus. |
| 2.5 | 12 Sep 2026 | Fajri K. M. | §6.3 Class Diagram Backend **dipindah** ke [diagrams/class/](diagrams/class/): ikhtisar + halaman rinci per modul (57 entity, atribut & tipe dari kode, relasi JPA vs rujukan UUID dibedakan). §6.1/§6.2 (model frontend) tetap. |

### Daftar Isi
1. [Pendahuluan](#1-pendahuluan)
2. [Arsitektur Sistem](#2-arsitektur-sistem)
3. [Use Case Diagram](#3-use-case-diagram)
4. [Activity Diagram](#4-activity-diagram)
5. [Sequence Diagram](#5-sequence-diagram)
6. [Class Diagram](#6-class-diagram)
7. [State Diagram](#7-state-diagram)
8. [Entity Relationship Diagram (ERD Ringkas)](#8-entity-relationship-diagram-erd-ringkas)
9. [Desain Keamanan](#9-desain-keamanan)
10. [Desain Offline-First](#10-desain-offline-first)
11. [Desain Thermal Printer](#11-desain-thermal-printer)
12. [Mapping FR PRD → Komponen PDD](#12-mapping-fr-prd--komponen-pdd)
13. [Lampiran](#13-lampiran)

---

## 1. Pendahuluan

### 1.1 Tujuan Dokumen
Product Design Document (PDD) ini merupakan dokumen perancangan teknis sistem yang menjabarkan **bagaimana** setiap persyaratan di [PRD.md](PRD.md) akan direalisasikan: arsitektur sistem, model domain, alur kerja per fitur, dan rancangan antarmuka. Dokumen ini berfungsi ganda — sebagai bahan akademik skripsi dan sebagai referensi praktis bagi developer (frontend web Next.js, frontend mobile React Native, dan backend Spring Boot) saat fase Construction.

### 1.2 Lingkup
PDD mencakup desain:
- Arsitektur sistem keseluruhan (deployment, layer, pola arsitektur).
- Use Case Diagram & spesifikasi detail untuk 3 use case kritis.
- Activity Diagram — sejak 12 Sep 2026 di berkas tersendiri, [activity-diagram.md](activity-diagram.md) (satu per use case).
- Sequence Diagram untuk 3 skenario kritis (per peran).
- Class Diagram domain frontend & backend.
- State Diagram untuk lifecycle entity penting (Trip, Activity, Quotation, Invoice, Receipt, Outlet, Sync queue).
- ERD ringkas (detail lengkap di [DB_SCHEMA.md](DB_SCHEMA.md)).
- Desain non-fungsional: keamanan, offline-first, thermal printer.

### 1.3 Referensi
- [PRD.md](PRD.md) — definisi requirement & user stories.
- [DB_SCHEMA.md](DB_SCHEMA.md) — DDL & kamus data lengkap.
- [API_CONTRACT.md](API_CONTRACT.md) — spesifikasi REST endpoint.

### 1.4 Singkatan & Istilah
Lihat [PRD.md §8 Domain Glossary](PRD.md#8-domain-glossary). Tambahan:
- **UML** — Unified Modeling Language.
- **JPA** — Java Persistence API (Spring Boot ORM layer).
- **Modular Monolith** — arsitektur satu unit deployment dengan batas antar domain ditegakkan secara fisik lewat pemisahan modul Maven (`-client` / `-impl`). Lihat [PRD.md §13.A](PRD.md#13a-arsitektur-backend--modular-monolith).
- **ArchUnit** — pustaka pengujian yang memvalidasi aturan arsitektur saat build; build gagal bila batas modul dilanggar.
- **BFF (Backend for Frontend)** — Route Handler Next.js yang menjadi perantara browser ↔ backend, dipakai agar token tidak pernah menyentuh JavaScript browser (§9.6).
- **TanStack Query / Zustand** — pengelolaan server state & client state di Next.js.
- **Drizzle ORM** — ORM type-safe untuk SQLite di React Native.

---

## 2. Arsitektur Sistem

### 2.1 High-Level Architecture

**Gambar 2.1** Arsitektur Tingkat Tinggi Sistem

```mermaid
graph TB
    subgraph "Client Layer"
        Mobile["📱 React Native<br/>(Android, Sales Staff)<br/>Offline-First + op-sqlite"]
        Browser["💻 Browser<br/>(Owner & Warehouse)"]
        BFF["▲ Next.js Route Handler<br/>(BFF — set httpOnly cookie)"]
    end

    subgraph "API Layer — Spring Boot 4.1 / Java 21 (Modular Monolith, 1 JAR)"
        Gateway["🔐 Spring Security<br/>JWT Filter + Idempotency Interceptor"]
        Auth["snack-auth"]
        Master["snack-master"]
        Trip["snack-trip<br/>(trip, van loading, cargo, expense)"]
        Sales["snack-sales<br/>(activity, quotation, invoice,<br/>receipt, FOC, swap)"]
        Stock["snack-stock<br/>(location, production, movement, opname)"]
        Notif["snack-notification"]
        Reporting["snack-reporting<br/>(dashboard, performance, export)"]
        Platform["snack-platform<br/>(doc_no generator, idempotency)"]
    end

    subgraph "Persistence Layer"
        Postgres[("🗄️ PostgreSQL 14+<br/>UUID PK, Soft Delete<br/>Audit columns")]
        FileStore[("📷 File Storage<br/>(local FS / S3-compatible)<br/>Foto outlet & evidence")]
    end

    Mobile -- "HTTPS REST + Bearer JWT" --> Gateway
    Browser -- "HTTPS + httpOnly cookie" --> BFF
    BFF -- "HTTPS REST + Bearer JWT" --> Gateway

    Gateway --> Auth
    Gateway --> Master
    Gateway --> Trip
    Gateway --> Sales
    Gateway --> Stock
    Gateway --> Reporting

    Sales -. "via -client" .-> Stock
    Sales -. "via -client" .-> Master
    Sales -. "via -client" .-> Trip
    Sales -. "via -client" .-> Platform
    Trip -. "via -client" .-> Stock
    Stock -. "via -client" .-> Platform
    Sales -. "event" .-> Notif
    Stock -. "event" .-> Notif

    Auth --> Postgres
    Master --> Postgres
    Trip --> Postgres
    Sales --> Postgres
    Stock --> Postgres
    Notif --> Postgres
    Reporting --> Postgres
    Platform --> Postgres
    Trip --> FileStore
    Sales --> FileStore
```

**Keterangan diagram:**
- Garis **putus-putus** menandai komunikasi antar modul yang **wajib melalui interface `-client`** — modul tidak boleh meng-`import` kelas implementasi modul lain. Aturan ini ditegakkan compiler (Maven) dan ArchUnit. Lihat [PRD.md §13.A](PRD.md#13a-arsitektur-backend--modular-monolith).
- **`snack-reporting` tidak dipanggil modul manapun** (hanya memanggil), sehingga tidak memerlukan modul `-client`.
- Klien **mobile** memanggil API secara langsung dengan `Bearer` token; klien **web** melewati **Route Handler Next.js (BFF)** agar token tidak pernah terekspos ke JavaScript browser (§9.6).

### 2.2 Deployment Diagram

**Gambar 2.2** Deployment Production

```mermaid
graph LR
    subgraph "Mobile Device"
        APK["📱 React Native APK<br/>op-sqlite (offline store)"]
    end

    subgraph "Browser"
        WebApp["💻 Browser<br/>(Owner & Warehouse)"]
    end

    subgraph "VPS Production"
        Nginx["🌐 Nginx<br/>(TLS termination, reverse proxy)"]
        NextJS["▲ Next.js<br/>(Node.js, systemd service)"]
        SpringBoot["☕ Spring Boot JAR<br/>(systemd service)"]
        PG["🗄️ PostgreSQL 14"]
        Storage["📂 Local Storage<br/>/var/storage/photos"]
    end

    APK -- "HTTPS:443 /api/*" --> Nginx
    WebApp -- "HTTPS:443" --> Nginx
    Nginx -- "http://localhost:3000" --> NextJS
    Nginx -- "http://localhost:8080" --> SpringBoot
    NextJS -- "http://localhost:8080 (server-side)" --> SpringBoot
    SpringBoot -- JDBC --> PG
    SpringBoot -- Filesystem --> Storage
```

Untuk fase MVP, sistem deploy di **1 VPS** (4 vCPU / 8 GB RAM / 100 GB SSD) yang menjalankan Nginx + Next.js (Node.js) + Spring Boot + PostgreSQL + storage filesystem. Skala ini cukup untuk target 10 user aktif.

**Dua service aplikasi pada satu VPS.** Next.js bukan aset statis — ia membutuhkan **proses Node.js yang berjalan** untuk Server Component, Route Handler (BFF), dan middleware role guard. Karena itu VPS menjalankan dua service aplikasi berdampingan: Node.js (port 3000) dan Spring Boot (port 8080). Konsekuensinya:

| Aspek | Dampak |
|---|---|
| Routing Nginx | `/api/*` → Spring Boot; sisanya → Next.js |
| Panggilan BFF | Next.js → Spring Boot lewat `localhost:8080` (tidak keluar jaringan, tidak butuh TLS internal) |
| CORS | **Tidak diperlukan untuk web** — browser hanya berbicara dengan origin Next.js (§9.3) |
| Memori | Bertambah sebesar footprint proses Node.js — **diukur saat deployment**, bukan diasumsikan. Anggaran 8 GB RAM memberi kelonggaran untuk Spring Boot + PostgreSQL + Node.js pada skala 10 user |
| Proses systemd | Bertambah satu unit service yang perlu dipantau & di-restart otomatis |

### 2.3 Tech Stack Detail

**Backend**

| Layer | Teknologi | Versi | Justifikasi |
|---|---|---|---|
| Framework | Spring Boot | **4.1** | Jalur 3.x sudah EOL sejak 30 Juni 2026; 4.1 didukung s/d 31 Juli 2027 |
| JDK | OpenJDK LTS | **21** | LTS, virtual threads, dukungan pustaka luas; kompatibel dengan Spring Boot 4.1 (mendukung Java 17–26) |
| Arsitektur | **Modular monolith** (Maven multi-module) | — | Batas domain ditegakkan compiler; 1 unit deployment |
| Penegakan batas modul | **ArchUnit** | 1.4+ | Build gagal bila batas modul dilanggar (bukti empiris konsistensi arsitektur) |
| Auth | Spring Security + jjwt | latest | Standar industri |
| ORM | Spring Data JPA + Hibernate | latest | Produktivitas tinggi |
| Migration | Flyway | latest | Version control schema |
| Database | PostgreSQL | 14+ | UUID native, JSONB, matang |
| API Docs | springdoc-openapi | **3.x** | Generate OpenAPI dari anotasi; jalur 3.x adalah yang mendukung Spring Boot 4.x (2.x hanya untuk 3.x) |
| Web server | Nginx | 1.24+ | Reverse proxy + TLS |

**Frontend Web — Owner & Warehouse**

| Layer | Teknologi | Versi | Justifikasi |
|---|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | 15+ | Server Component, Route Handler (BFF), middleware role guard |
| Server state | **TanStack Query** | 5+ | Cache, refetch, polling (dipakai FR-NOTIF-03 & FR-TRIPMON-04) |
| Client state | **Zustand** | 5+ | Ringan, minim boilerplate |
| Routing & guard | Next.js file-based routing + middleware | — | Role guard di server, sebelum halaman dikirim |
| UI | **Tailwind CSS + shadcn/ui** | latest | Komponen aksesibel, konsisten |
| Chart | **Recharts** | 2+ | Deklaratif, cocok dengan React |
| Map | **react-leaflet** | 5+ | OpenStreetMap, gratis (FR-TRIPMON-02) |
| HTTP client | **axios** | 1.x | Interceptor chain (Auth/Idempotency) |
| Token storage | **httpOnly cookie** via Route Handler | — | Tidak terjangkau XSS (§9.6) |

**Frontend Mobile — Sales Staff**

| Layer | Teknologi | Versi | Justifikasi |
|---|---|---|---|
| Framework | **React Native (Expo + Dev Client)** | 0.8x | Dev Client diperlukan karena BLE & kamera butuh native module |
| Local DB | **op-sqlite + Drizzle ORM** | latest | Type-safe; queue sync ditulis sendiri sesuai FR-OFFLINE-02/03 |
| HTTP client | **axios** | 1.x | Interceptor chain (Auth/Idempotency) |
| Secure storage | **react-native-keychain** | latest | Refresh token di Android Keystore |
| Thermal printer | **react-native-ble-plx** + **@point-of-sale/receipt-printer-encoder** | 3.5.x / 3.0.x | Byte ESC/POS disusun sendiri; tidak bergantung pembungkus tak terpelihara (R-11) |
| GPS | **expo-location** | latest | Penangkapan lokasi check-in outlet (FR-ACT-01b — di luar MVP 1) |
| Kamera | **react-native-vision-camera** | 5+ | Foto outlet, evidence, FOC |
| Kompresi foto | **react-native-compressor** | latest | Memenuhi NFR < 500 KB per foto |

### 2.4 Pola Arsitektur

#### 2.4.1 Backend — Modular Monolith

Backend dibangun sebagai **satu unit deployment** (satu `.jar`) dengan batas antar domain ditegakkan **secara fisik** melalui pemisahan modul Maven. Setiap domain yang dipanggil domain lain dipecah menjadi dua modul:

| Modul | Isi | Aturan |
|---|---|---|
| `<domain>-client` | Interface kontrak + DTO (Java `record`) | **Satu-satunya** modul yang boleh di-`import` domain lain |
| `<domain>` (impl) | Controller, Service, Repository, JPA Entity | Disembunyikan; tidak boleh di-`import` lintas domain |

```
aneka-snack-system/                     -- parent pom (packaging: pom)
├── snack-app/                          -- @SpringBootApplication + application.yml
│   ├── (migrasi TIDAK di resources — ada di db-migration/ di akar repo,
│   │    di-apply manual; lihat db-migration/README.md)
│   └── src/test/java/.../ArchitectureTest.java  -- aturan ArchUnit
├── snack-platform/ + snack-platform-client/    -- doc_no generator, idempotency,
│                                                  ApiResponse<T>, @RestControllerAdvice
├── snack-auth/     + snack-auth-client/        -- users, roles, permissions, refresh_tokens
├── snack-master/   + snack-master-client/      -- categories, products, outlets, prices, routes
├── snack-stock/    + snack-stock-client/       -- locations, production, movements, balances, opname
├── snack-trip/     + snack-trip-client/        -- trips, van loading, cargo, expenses, closures
├── snack-notification/ + snack-notification-client/  -- notifications (event-driven)
├── snack-sales/                                -- activity, quotation, invoice, receipt, FOC, swap
└── snack-reporting/                            -- dashboard, performance, forecast, export, bulk import
```

Struktur package di dalam tiap modul impl konsisten: `controller/`, `service/`, `repository/`, `entity/`, `model/` (request/response `record`).

**Perakitan modul.** `snack-app` cukup memuat satu kelas `@SpringBootApplication` pada package induk `com.anekasnack`. Karena seluruh modul memakai package turunannya (`com.anekasnack.sales.*`, `com.anekasnack.stock.*`, dst.), component scan, entity scan, dan repository scan berjalan otomatis tanpa `@ComponentScan`/`@EntityScan` tambahan. Perakitan sesungguhnya terjadi lewat daftar `<dependencies>` di `snack-app/pom.xml`.

**Tiga keputusan penopang arsitektur:**

| Aspek | Keputusan | Alasan |
|---|---|---|
| Versi platform | **Spring Boot 4.1 / Java 21 LTS** | Jalur Spring Boot 3.x telah EOL pada 30 Juni 2026, sehingga tidak layak menopang sistem yang *go-live* Desember 2026; 4.1 didukung s/d 31 Juli 2027. Java **21** LTS dipertahankan (bukan 25) karena Spring Boot 4.1 mendukung Java 17–26 dan ketersediaan referensi pada Java 21 jauh lebih luas — menentukan pada pengerjaan berjadwal ketat oleh satu orang |
| Migrasi skema | **Flyway, terpusat di `snack-app`** | [DB_SCHEMA.md](DB_SCHEMA.md) mewajibkan version control skema. Migrasi ditempatkan terpusat, bukan tersebar per modul, agar urutan eksekusi `V001…Vnnn` tetap deterministik — penomoran yang tersebar akan saling bertabrakan saat modul dikembangkan paralel |
| Foreign key | **FK tetap di DDL; `@ManyToOne` lintas modul dilarang di JPA** | Menjaga integritas referensial di basis data tanpa melanggar batas modul di lapisan aplikasi (§2.4.2) |

#### 2.4.2 Aturan Relasi Antar Modul

Terdapat konflik nyata: [DB_SCHEMA.md](DB_SCHEMA.md) bersifat FK-berat lintas domain (`quotations.outlet_id → outlets(id)`, `quotations.trip_id → trips(id)`), sedangkan modular monolith melarang relasi ORM lintas modul. Kompromi yang diambil:

| Lapis | Keputusan |
|---|---|
| DDL PostgreSQL | **FK tetap ada** — integritas referensial dijaga basis data |
| JPA lintas modul | **`@ManyToOne` dilarang** — simpan UUID polos (`private UUID outletId;`) |
| JPA dalam satu modul | `@ManyToOne` / `@OneToMany` **tetap boleh** (mis. `Invoice` ↔ `InvoiceItem`) |
| Akses data lintas modul | **Wajib** lewat interface `-client`, bukan repository modul lain |

Contoh konkret pada `snack-sales`:

```java
// ❌ DILARANG — mengimpor entity milik modul lain
@ManyToOne private Outlet outlet;

// ✅ BENAR — cukup simpan identifier
@Column(name = "outlet_id", nullable = false)
private UUID outletId;      // FK tetap ada di DDL; relasi ORM tidak dibuat

// ✅ BENAR — data outlet diambil lewat kontrak -client
OutletClientResponse outlet = outletClient.getOutlet(outletId)
        .orElseThrow(() -> new NotFoundException("Outlet tidak ditemukan: " + outletId));
```

Aturan ini divalidasi otomatis oleh ArchUnit di `snack-app/src/test/java`:

```java
noClasses().that().resideInAPackage("..anekasnack.sales..")
        .and().resideOutsideOfPackage("..anekasnack.sales.client..")
        .should().dependOnClassesThat().resideInAnyPackage(
                "..anekasnack.stock.entity..", "..anekasnack.stock.repository..",
                "..anekasnack.master.entity..", "..anekasnack.master.repository..")
        .check(importedClasses);
```

#### 2.4.3 Frontend Web — Next.js App Router

```
apps/web/
├── middleware.ts              -- role guard (baca cookie, redirect per role)
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (owner)/           -- route group: dashboard, outlets, pricing, trips, reports, ...
│   │   ├── (warehouse)/       -- route group: dashboard, production, stock, cargo, ...
│   │   └── api/auth/          -- Route Handler (BFF): login, refresh, logout
│   ├── features/<feature>/    -- api/ (query & mutation), components/, schemas/ (zod)
│   ├── components/ui/         -- shadcn/ui
│   └── lib/                   -- axios instance + interceptor, utils
```

#### 2.4.4 Frontend Mobile — React Native

```
apps/mobile/
├── src/
│   ├── app/                   -- expo-router: (auth)/, (sales)/
│   ├── db/                    -- Drizzle schema + migrations (op-sqlite)
│   ├── sync/                  -- pending queue, sync worker, conflict handler
│   ├── printer/               -- Adapter Pattern (BLE / USB / Network / NoOp)
│   ├── features/<feature>/    -- api/, components/, hooks/
│   └── lib/                   -- axios + interceptor, keychain wrapper, connectivity
```

**Pola Pendukung**:
- **Modular Monolith `-client`/`-impl`** (backend) — batas domain ditegakkan compiler + ArchUnit.
- **Repository Pattern** (backend & **mobile**) — abstraksi akses data. Di mobile, repository memutuskan sumber data (remote vs lokal) dan mengantre mutasi offline (§6.2). **Tidak dipakai di web** — Next.js selalu online, TanStack Query sudah menanganinya.
- **BFF (Backend for Frontend)** (web) — Route Handler Next.js menyimpan token di httpOnly cookie; JS browser tidak pernah memegang token (§9.6).
- **Adapter Pattern** (mobile printer) — `PrinterAdapter` interface + `BlePrinterAdapter`, `UsbPrinterAdapter`, `NetworkPrinterAdapter`, `NoOpPrinterAdapter`.
- **Interceptor Chain** (axios di web & mobile + Spring di backend) — Auth → Idempotency → Logging.
- **Strategy Pattern** (backend receipt allocation) — FIFO oldest-first sebagai strategy default.
- **Event-Driven** (backend notification) — `ApplicationEventPublisher`; modul pemanggil tidak mengenal tipe event, sehingga migrasi ke message broker di masa depan tidak mengubah kode pemanggil.

---

## 3. Use Case Diagram

### 3.1 Diagram

**Gambar 3.1** Use Case Diagram Sistem

```mermaid
graph LR
    Owner((👤 Owner))
    Warehouse((👤 Warehouse Staff))
    Sales((👤 Sales Staff))

    Login([Login])
    Dashboard([Lihat Dashboard])

    ManageMaster([Kelola Master Data])
    KelolaOutlet([Kelola Outlet])
    SetPrice([Set Harga Outlet-Product])
    ViewForecast([Lihat Forecasting])

    InputProduction([Input Production Batch])
    ManageVan([Van Loading H-1])
    ManageCargo([Kelola Cargo Shipment])
    StockMovement([Stock Movement])
    StockOpname([Stock Opname])

    CreateTrip([Buat Trip])
    StartActivity([Check-in Outlet])
    StockInSlip([Stock In Slip<br/>Konsinyasi / Direct])
    BalanceStock([Balance Stock<br/>+ Auto-Invoice])
    PickupCargo([Pickup Cargo])
    WalkIn([Walk-in Sale])
    Payment([Terima Pembayaran<br/>Multi-Invoice])
    RecordExpense([Catat Expense])
    PrintReceipt([Cetak Struk Thermal])
    CloseTrip([Tutup Trip])

    Owner --> Login
    Owner --> Dashboard
    Owner --> ManageMaster
    Owner --> ApproveOutlet
    Owner --> SetPrice
    Owner --> ViewForecast
    Owner --> CreateTrip
    Owner --> CloseTrip

    Warehouse --> Login
    Warehouse --> Dashboard
    Warehouse --> InputProduction
    Warehouse --> ManageVan
    Warehouse --> ManageCargo
    Warehouse --> StockMovement
    Warehouse --> StockOpname

    Sales --> Login
    Sales --> Dashboard
    Sales --> StartActivity
    Sales --> StockInSlip
    Sales --> BalanceStock
    Sales --> PickupCargo
    Sales --> WalkIn
    Sales --> Payment
    Sales --> RecordExpense
    Sales --> PrintReceipt
```

> **Trip = wewenang Owner** (dikoreksi 11 Agu 2026). Versi sebelumnya menggambar
> Sales membuat dan menutup trip, padahal `trip:create` & `trip:close` hanya
> diberikan ke OWNER di seed V003 dan API_CONTRACT §6.1 juga menandai
> `POST /trips/{id}/close` sebagai Owner. Sales menjalankan trip dan menyetorkan
> uangnya; yang menjadwalkan dan yang merekonsiliasi setoran adalah owner.

### 3.2 Daftar Use Case

> ⚠ **Katalog ini TIDAK LENGKAP — pakai [USE_CASE_MODEL.md](USE_CASE_MODEL.md).**
> Dua puluh tiga baris di bawah melewatkan ±40 kapabilitas yang sudah dirancang di
> PRD §10 dan API_CONTRACT: manajemen pengguna & permission role, price code,
> permintaan top-up, titip barang, swap, checkout + FOC, piutang, audit log, system
> settings, export laporan, bulk import, notifikasi, dan sinkronisasi offline. Dari 23
> baris ini pun hanya tiga yang punya spesifikasi penuh (§3.3).
>
> Daftar ini **tetap dipertahankan** karena diagram §3.1 dan bab-bab berikutnya
> merujuknya, dan karena `USE_CASE_MODEL.md` memetakan nomor barunya kembali ke sini.
> Untuk daftar yang lengkap beserta spesifikasi tiap use case, mulai dari sana.

| ID | Nama Use Case | Aktor Utama | Deskripsi Singkat |
|---|---|---|---|
| UC-01 | Login | Semua | Autentikasi via email + password, terima JWT |
| UC-02 | Lihat Dashboard | Semua (role-specific) | Tampilkan KPI sesuai role |
| UC-03 | Kelola Outlet | Owner | Ubah, nonaktifkan, atau hapus outlet — termasuk yang didaftarkan sales |
| UC-04 | Set Harga Outlet-Product | Owner | Atur harga unik per (outlet, product) |
| ~~UC-05~~ | ~~Approve/Reject Refund~~ | — | **DICABUT 14 Agu 2026** (PRD §10.15). Kebutuhan mengoreksi uang dijawab void receipt (`receipt:void`, owner) |
| UC-06 | Lihat Forecasting | Owner | Lihat moving average + reorder suggestion |
| UC-07 | Input Production Batch | Warehouse | Catat batch produksi masuk warehouse |
| UC-08 | Van Loading H-1 | Warehouse | Muat stok ke van sales H-1 sebelum trip. Izinnya `van_loading:create` sejak 12 Agu 2026, bukan `stock:movement` — izin itu juga membuka mutasi manual tanpa dokumen |
| UC-09 | Kelola Cargo Shipment | Warehouse | Kirim cargo via ekspedisi ke titik rute |
| UC-10 | Stock Movement Manual | Warehouse | IN/OUT/ADJUSTMENT/TRANSFER antar lokasi |
| UC-11 | Stock Opname | Warehouse | Cek fisik vs sistem, generate adjustment |
| UC-12 | Buat Trip | **Owner** | Schedule trip sales ke route. Dikoreksi 11 Agu 2026: `trip:create` hanya dimiliki OWNER (seed V003), bukan warehouse maupun sales. Dikoreksi lagi 12 Agu 2026: sisi BACA dipisah ke `trip:read` (OWNER + WAREHOUSE_STAFF) — gudang harus bisa memilih trip mana yang mau dimuat vannya |
| UC-13 | Check-in Outlet (Activity) | Sales | GPS + foto saat tiba di outlet |
| UC-14 | Stock In Slip | Sales | Input produk ke outlet (konsinyasi / direct sale) |
| UC-15 | Balance Stock | Sales | Catat return + auto-invoice (untuk PENDING quotation) |
| UC-16 | Pickup Cargo | Sales | Ambil cargo di loket. **Tanpa "opsi titip sebagian"**: penitipan sisa adalah dokumen tersendiri (`POST /stock/titips`, §6.4), bukan bagian dari pengambilan — satu endpoint yang menerbitkan dua jenis dokumen membuat titip yang lahir di sana tak bisa dibatalkan tanpa membatalkan pengambilannya |
| UC-17 | Walk-in Sale | Sales | 1-klik untuk pelanggan walk-in, wajib full payment |
| UC-18 | Terima Pembayaran Multi-Invoice | Sales | Receipt dengan alokasi FIFO oldest-first |
| ~~UC-19~~ | ~~Request Refund~~ | — | **DICABUT 14 Agu 2026**. Retur dijawab **swap** (tukar barang), bukan uang |
| UC-20 | Catat Expense | Sales | Real-time selama trip aktif |
| UC-21 | Cetak Struk Thermal | Sales | Print receipt via printer Bluetooth/USB/Network |
| UC-22 | Cancel Activity | Sales | Cancel saat outlet tutup (rollback) |
| UC-23 | Tutup Trip | **Owner** (setelah opname van oleh Warehouse) | Rekonsiliasi setoran + tutup trip. Dikoreksi 11 Agu 2026: `trip:close` hanya dimiliki OWNER, dan API_CONTRACT §6.1 juga menandainya Owner. Sales menyetorkan uang; yang mencocokkan dan menutup adalah owner |

### 3.3 Use Case Specification Detail

#### UC-14: Stock In Slip (Konsinyasi / Direct Sale)

| Atribut | Nilai |
|---|---|
| **ID** | UC-14 |
| **Nama** | Stock In Slip |
| **Aktor Primer** | Sales Staff |
| **Aktor Sekunder** | (Sistem) |
| **Tujuan** | Mencatat barang yang dimasukkan ke outlet sebagai konsinyasi (Quotation `PENDING`) atau penjualan langsung (Quotation `SUCCESS` + Invoice). |
| **Trigger** | Sales menekan menu "Stock In Slip" pada activity yang sedang berlangsung. |
| **Pre-condition** | (1) Sales sudah login. (2) Activity berstatus `STARTED` di outlet aktif. (3) Trip status `IN_PROGRESS`. (4) Sales pegang stok produk di van. |
| **Post-condition** | (1) Quotation tercatat. (2) Stock movement OUT dari van. (3) (Opsional) Invoice tercatat bila direct sale. (4) Idempotency key tersimpan. |
| **Main Flow** | 1. Sales pilih produk dan input qty per produk. <br/>2. Sales konfirmasi total + harga unit per outlet (otomatis dari `outlet_product_prices`).<br/>3. Sales klik tombol submit, muncul modal "Confirm with invoice?" dengan opsi YA/TIDAK.<br/>4. Sales pilih opsi.<br/>5. Mobile generate idempotency key UUID v4, build payload `POST /quotations`.<br/>6. Bila offline: simpan ke pending queue.<br/>7. Bila online: kirim ke server.<br/>8. Server validasi: stok van cukup, harga sesuai.<br/>9. Server generate `doc_no` SI-MMyy-NNNNNN.<br/>10. Bila `confirmWithInvoice=true`: server generate juga `doc_no` IN-MMyy-NNNNNN + invoice items snapshot.<br/>11. Server return response, mobile update UI. |
| **Alternative Flow A — Konsinyasi (confirmWithInvoice=false)** | Step 10 di-skip. Quotation `PENDING`, no invoice. |
| **Alternative Flow B — Offline** | Step 7–11 ditunda, item masuk queue. Saat online, sync worker push ke server. |
| **Exception Flow E1 — Stok tidak cukup** | Server return 422 `STOCK_INSUFFICIENT`. Mobile tampil error, sales bisa ubah qty atau cancel. |
| **Exception Flow E2 — Idempotency duplicate** | Server return cached response (200/201 dengan body sebelumnya). Mobile tidak duplikasi data lokal. |

#### UC-15: Balance Stock

| Atribut | Nilai |
|---|---|
| **ID** | UC-15 |
| **Nama** | Balance Stock |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Mencatat barang yang diretur outlet pada kunjungan berikutnya; bila last quotation `PENDING`, auto-generate invoice untuk qty laku. |
| **Pre-condition** | (1) Activity aktif di outlet. (2) Outlet punya quotation sebelumnya (last quotation). |
| **Post-condition** | (1) Stock return tercatat (movement IN ke van per kondisi). (2) Bila last quotation `PENDING` → invoice tergenerate, quotation status `SUCCESS` + `is_returned=true`. (3) Bila last quotation `SUCCESS` → hanya stock return; **tidak ada jalur uang** (refund dicabut 14 Agu 2026). |
| **Main Flow (Quotation PENDING)** | 1. Sales buka menu Balance Stock dari activity.<br/>2. Sistem tampilkan last quotation outlet ini + daftar items (product, qty awal).<br/>3. Sales input return per item: `qty_good`, `qty_obbf`, `qty_spoiled`.<br/>4. Sistem hitung qty laku = qty_quotation − sum return.<br/>5. Sales klik submit.<br/>6. Mobile `POST /balance-stock` dengan idempotency key.<br/>7. Server transaction: create `activity_stock_returns`, stock movements IN per kondisi, create Invoice + invoice_items snapshot (untuk qty laku), update quotation status.<br/>8. Server return response detail invoice baru.<br/>9. Mobile tampil ringkasan + opsi cetak invoice. |
| **Main Flow (Quotation SUCCESS)** | Step 7 hanya create stock returns + movements. Tidak ada invoice baru, dan tidak ada jalur uang — barang yang sudah dibayar dan diretur diselesaikan lewat **swap**. |
| **Exception E1 — Sum return > qty quotation per item** | Server return 422 `RETURN_EXCEEDS_QUOTATION`, dan layar mengarahkan kelebihannya ke menu **Swap** (UC-S-12) — bukan sekadar menolak angkanya. Kelebihan itu berasal dari barang yang sudah TERTAGIH di kunjungan sebelumnya, dan memperlakukannya sebagai retur akan mengurangi tagihan atas uang yang sudah masuk. |

#### UC-17: Walk-in Sale

| Atribut | Nilai |
|---|---|
| **ID** | UC-17 |
| **Nama** | Walk-in Sale |
| **Aktor Primer** | Sales Staff |
| **Tujuan** | Melayani pelanggan walk-in (end user) yang datang ke van; wajib full payment. **Bentuk 1-klik dicabut 26 Agu 2026** — ia KUNJUNGAN ber-`kind = WALK_IN` yang memakai rantai dokumen yang sama dengan kunjungan outlet. |
| **Pre-condition** | Trip status `IN_PROGRESS`. |
| **Post-condition** | (1) Activity `WALK_IN`, Quotation (`is_returned = true`), Invoice (`due_date` null), dan Receipt tercatat dengan `doc_no` masing-masing. (2) Stock movement **OUT van, keluar ledger**. (3) Bila ada transfer/QRIS, receipt evidence ter-upload. (4) Kunjungannya `COMPLETED` lewat checkout. (5) Struk thermal tercetak. |
| **Main Flow** | 1. Sales membuka Rencana kunjungan → tombol lengket "Jual ke pembeli di van" → "Mulai penjualan baru" (`POST /activities`, `kind = WALK_IN`).<br/>2. Pilih produk + qty — harga dari price code ber-`code` `Walk-In`, fallback `products.base_price`; input opsional nama customer + HP. Pilihan "titip dulu" tidak ditawarkan.<br/>3. Kirim slip (`POST /quotations`, `confirmWithInvoice` wajib `true`): barang keluar van, tagihan terbit.<br/>4. Pilih payment: cash, transfer/QRIS, atau kombinasi — jumlahnya wajib PERSIS sisa tagihan.<br/>5. Bila transfer > 0: input transfer_ref + foto bukti; `POST /receipts`.<br/>6. Tutup penjualan lewat `POST /checkout` (FOC opsional).<br/>7. Mobile prompt cetak struk (UC-21). |
| **Exception E1 — Partial payment** | Ditolak layar, usecase, DAN server: 400 `WALK_IN_PAYMENT_MISMATCH`. |
| **Exception E2 — Transfer tanpa evidence** | 400 `RECEIPT_EVIDENCE_REQUIRED`. |
| **Exception E3 — Dikirim sebagai konsinyasi** | 422 `WALK_IN_REQUIRES_INVOICE`. |
| **Exception E4 — Ditutup sebelum lunas** | 422 `WALK_IN_NOT_SETTLED`. |

---

## 4. Activity Diagram

Activity diagram **dipindah ke [activity-diagram.md](activity-diagram.md)** (12 Sep 2026): satu
diagram UML (PlantUML, ber-*swimlane*) untuk setiap use case aktif di
[USE_CASE_MODEL.md](USE_CASE_MODEL.md), ditambah diagram rangkaian kunjungan outlet.

Tiga diagram yang dulu ada di sini (Gambar 4.1–4.3, 27 Mei 2026) sudah dihapus. Diagram itu
ditulis sebelum alur finalnya ada dan sudah menyimpang dari kode — misalnya outlet tutup
digambar sebagai *cancel activity*, padahal yang berlaku adalah check-in dengan
`serviceType = CLOSED` (UC-S-06).

---

## 5. Sequence Diagram

Sequence diagram **dipindah ke [diagrams/sequence/](diagrams/sequence/)** (12 Sep 2026): satu berkas
draw.io per use case aktif di [USE_CASE_MODEL.md](USE_CASE_MODEL.md), bergaya BCE
(Boundary–Control–Entity) dengan nama Controller, Service, Entity, dan method sesuai kode.
Cara membacanya ada di [diagrams/sequence/README.md](diagrams/sequence/README.md).

Tiga diagram yang dulu ada di sini (5.1 Owner Dashboard Load, 5.2 Warehouse Submit Stock
Movement, 5.3 Sales Quotation Offline → Online Sync) sudah dihapus: ketiganya ditulis sebelum
implementasinya ada, dan padanannya kini adalah UC-O-01, UC-W-02/UC-W-03, dan UC-S-03/UC-S-10.

---

## 6. Class Diagram

### 6.1 Domain Model Frontend (TypeScript)

**Gambar 6.1** Class Diagram Frontend (Domain Layer)

> Tipe data ditulis dalam notasi **TypeScript**. Model domain dipakai bersama oleh klien web (Next.js) dan mobile (React Native), sehingga definisi tipe dapat ditempatkan di paket bersama. Kelas `PendingSync` hanya ada di klien mobile karena melayani kebutuhan offline-first (§10). Skema divalidasi runtime dengan **zod** pada batas jaringan — response backend tidak dipercaya begitu saja oleh compiler.

```mermaid
classDiagram
    class User {
        +string id
        +string email
        +string fullName
        +string phone
        +Role role
        +Date|null lastLoginAt
    }

    class Role {
        +string name
        +Permission[] permissions
    }

    class Permission {
        +string resource
        +string action
    }

    class Product {
        +string id
        +string sku
        +string name
        +string categoryId
        +number basePrice
        +string unit
        +number lowStockThreshold
        +boolean isActive
    }

    class Outlet {
        +string id
        +string|null code
        +string name
        +string address
        +string city
        +string province
        +OutletStatus status
        +number|null latitude
        +number|null longitude
    }

    class OutletProductPrice {
        +string outletId
        +string productId
        +number price
    }

    class Trip {
        +string id
        +string routeId
        +string salesUserId
        +TripStatus status
        +Date plannedStartDate
        +Date|null actualStartAt
    }

    class Activity {
        +string id
        +string tripId
        +string outletId
        +Date checkInAt
        +number|null lat
        +number|null lng
        +ActivityStatus status
        +ActivityPhoto[] photos
    }

    class Quotation {
        +string id
        +string docNo
        +string|null outletId
        +string tripId
        +QuotationStatus status
        +boolean isReturned
        +boolean isWalkIn
        +number subtotal
        +QuotationItem[] items
    }

    class Invoice {
        +string id
        +string docNo
        +string quotationId
        +number totalAmount
        +number paidAmount
        +InvoiceStatus status
        +InvoiceItem[] items
    }

    class Receipt {
        +string id
        +string docNo
        +string outletId
        +number totalAmount
        +number cashAmount
        +number transferAmount
        +string|null transferRef
        +Allocation[] allocations
        +Evidence[] evidences
    }

    class TripExpense {
        +string id
        +string docNo
        +string tripId
        +ExpenseCategory category
        +number amount
        +string|null photoUrl
        +Date spentAt
    }

    class FocTransaction {
        +string id
        +string docNo
        +string|null activityId
        +string|null outletId
        +string tripId
        +boolean isWalkIn
        +FocReason reason
        +number totalValue
        +FocItem[] items
        +FocPhoto[] photos
    }

    class PendingSync {
        +string id
        +string idempotencyKey
        +string entityType
        +string payloadJson
        +SyncStatus status
        +string|null remoteId
        +Date createdAt
    }

    User --> Role
    Role --> "*" Permission
    Outlet --> "*" OutletProductPrice
    Product --> "*" OutletProductPrice
    Trip --> "*" Activity
    Activity --> "*" Quotation
    Quotation --> "0..1" Invoice
    Invoice --> "*" Receipt : paid by allocations
    Trip --> "*" TripExpense
    Activity --> "*" FocTransaction
    Outlet --> "*" FocTransaction
```

### 6.2 Repository Interfaces (Frontend Mobile)

**Gambar 6.2** Class Diagram Repository Pattern — Klien Mobile

> Pola Repository diterapkan **hanya pada klien mobile**, karena offline-first menuntut satu lapisan yang memutuskan sumber data (remote vs lokal), mengantre mutasi ke `pending_sync`, dan menangani konflik — lihat `QuotationRepositoryImpl` di bawah. **Klien web tidak memakai pola ini**: Next.js selalu online sehingga cukup memakai **TanStack Query** (cache, refetch, invalidation) langsung di atas fungsi api per fitur (§2.4.3); menambahkan lapisan repository di sana hanya menghasilkan abstraksi tanpa manfaat.

```mermaid
classDiagram
    class AuthRepository {
        <<interface>>
        +login(email, password) Promise~AuthResult~
        +refresh() Promise~AuthResult~
        +me() Promise~User~
        +logout() Promise~void~
    }

    class QuotationRepository {
        <<interface>>
        +create(payload) Promise~Quotation~
        +list(filter) Promise~PageResponse~
        +getById(id) Promise~Quotation~
    }

    class SyncRepository {
        <<interface>>
        +pull(since) Promise~SyncBundle~
        +enqueue(entity) Promise~void~
        +flushQueue() Promise~SyncResult~
    }

    class AuthRepositoryImpl {
        -AuthRemoteDataSource remote
        -KeychainStorage storage
    }

    class QuotationRepositoryImpl {
        -QuotationRemoteDataSource remote
        -QuotationLocalDataSource local
        -SyncRepository sync
        -ConnectivityService connectivity
    }

    AuthRepository <|.. AuthRepositoryImpl
    QuotationRepository <|.. QuotationRepositoryImpl
```

### 6.3 Class Diagram Backend (Spring Boot)

Class diagram entity backend **dipindah ke [diagrams/class/](diagrams/class/)** (12 Sep 2026): satu
ikhtisar seluruh modul ditambah satu halaman rinci per modul, berisi 57 entity JPA dengan atribut dan
tipe persis seperti di kode. Cara membaca dan cara memasukkannya ke Word ada di
[diagrams/class/README.md](diagrams/class/README.md). §6.1 dan §6.2 di atas tetap di sini — keduanya
model TypeScript di sisi frontend/mobile, bukan entity backend.

### 6.4 Pattern yang Diterapkan

| Pattern | Lokasi | Tujuan |
|---|---|---|
| **Modular Monolith** (`-client`/`-impl`) | Backend (seluruh modul) | Batas domain ditegakkan compiler + ArchUnit; 1 unit deployment (§2.4.1) |
| Repository | Backend & Mobile | Abstraksi akses data, mudah di-mock saat test. Tidak dipakai di web (§6.2) |
| Adapter | Mobile (printer module) | `PrinterAdapter` interface dengan implementasi BLE/USB/Network/NoOp |
| **BFF** | Web (Next.js Route Handler) | Token disimpan di httpOnly cookie; JS browser tidak memegang token (§9.6) |
| Interceptor Chain | axios (web & mobile) + Backend Spring filter | Auth, Idempotency, Logging |
| Strategy | Backend `ReceiptAllocationStrategy` | FIFO oldest-first (extensible kalau butuh strategy lain) |
| Factory | Backend `DocumentNumberFormatter` | Format `[PREFIX]-{MMyy}-{seq}` |
| **Event-Driven** | Backend `snack-notification` | `ApplicationEventPublisher`; pemanggil tidak mengenal tipe event |
| Singleton (Zustand store) | Web & Mobile | Service stateful seperti `ConnectivityService`, sesi user |

---

## 7. State Diagram

Pendalaman alur bisnis pada Juli 2026 menghasilkan beberapa penegasan. State diagram di bawah tetap berlaku, dengan catatan-catatan berikut.

Opname van di akhir trip dilakukan gudang saat van kembali, bukan sales. Urutan tutup trip dari sisi gudang: hitung opname van, kembalikan barang yang masih layak ke gudang, catat barang rusak sebagai kerugian sampai van kosong, lalu setoran dicocokkan (tunai penjualan dikurangi biaya) dan trip ditutup. Stok van memang dikosongkan setiap trip — muatan diisi dari nol saat van loading dan dikosongkan lagi saat tutup.

Konsinyasi diselesaikan pada trip berikutnya, jadi quotation yang masih menunggu bisa melintasi batas trip: dibuat di satu trip, invoicenya terbit di trip lain saat balance stock. Trip yang ditutup tidak memaksa quotation menunggu ini ikut selesai. Titip barang (parkir stok) berbeda dari konsinyasi: barang keluar dari van ke lokasi titip yang bebas (loket, outlet, atau tempat lain), boleh diambil sebagian, dan bisa lintas trip.

Pembayaran tidak menahan penyelesaian kunjungan — sebuah kunjungan boleh selesai walau invoicenya belum lunas — tetapi ia PUNYA tempatnya di dalam urutan, dan sekaligus punya pintu di luarnya (menu pembayaran tingkat trip, untuk menyapu piutang lama). Urutan kegiatan di outlet ada ENAM langkah: check-in, balance stock, stock in slip, **swap**, pembayaran, lalu checkout (FOC dan catatan). Urutannya bukan selera — barang dibereskan lebih dulu, uang ditagih belakangan; menagih sebelum swap berarti menghitung uang atas keadaan barang yang masih akan berubah di langkah berikutnya. Langkah yang tak punya pekerjaan HILANG dari rantainya, bukan dipajang mati: balance stock absen bila outlet tak punya slip terbuka, swap absen bila outlet belum pernah menerima satu pun slip, dan pembayaran absen bila tak ada tagihan beredar.

Ada beberapa alur baru yang model datanya dirinci di [DB_SCHEMA.md](DB_SCHEMA.md) §3.12: permintaan top-up dari sales ke gudang, swap (tukar barang), dan pencatatan packing list per kardus/plastik. Cakupan MVP juga bertambah dengan cargo, titip, biaya trip, serta tutup trip dan opname.

Beberapa penyederhanaan state: kunjungan tidak lagi memakai status "sedang berjalan" (cukup dimulai, selesai, atau batal); cargo tidak lagi punya status "tiba" tersendiri; invoice hanya bisa dibatalkan lewat pembatalan kunjungan; persetujuan outlet DICABUT 2 Sep 2026 sehingga outlet buatan sales lahir langsung `ACTIVE`; dan refund **dicabut seluruhnya** 14 Agu 2026 sehingga tak ada lagi jalur uang keluar di lapangan.

### 7.1 Trip Status

**Gambar 7.1** State Diagram Trip

```mermaid
stateDiagram-v2
    [*] --> PLANNED : Trip created
    PLANNED --> IN_PROGRESS : Van Loading completed
    IN_PROGRESS --> CLOSED : POST /trips/id/close
    CLOSED --> [*]
```

### 7.2 Activity Status

**Gambar 7.2** State Diagram Activity

```mermaid
stateDiagram-v2
    [*] --> STARTED : check-in serviceType NORMAL
    [*] --> STARTED : POST /activities kind WALK_IN
    [*] --> COMPLETED : check-in serviceType CLOSED (outlet tutup)
    STARTED --> COMPLETED : Checkout
    STARTED --> CANCELED : Catatan keliru (salah outlet / salah input)
    COMPLETED --> [*]
    CANCELED --> [*]
    note right of CANCELED
        Rollback penuh: quotation void,
        invoice direct VOID, movement dibalik,
        FOC ikut batal. Receipt ikut di-void
        HANYA bila alokasinya tak menyentuh
        invoice di luar activity ini.
        CANCELED = status akhir; sales
        check-in ULANG untuk kunjungan baru.
    end note
```

> **Outlet tutup BUKAN cancel** (12 Agu 2026). Ia dicatat saat check-in lewat
> `serviceType = CLOSED` dan langsung `COMPLETED` — kunjungan itu **sah dan benar-benar
> terjadi**, sedangkan `CANCELED` bermakna "catatan ini keliru, tiadakan". Activity
> `CLOSED` tidak boleh punya transaksi apa pun. Satu outlet boleh punya beberapa activity
> per trip: tutup saat jalan pergi lalu buka saat jalan pulang menghasilkan dua baris,
> `CLOSED` lalu `NORMAL`, dan itulah gambaran yang benar tentang hari itu (FR-ACT-04).

> **`IN_PROGRESS` sudah dibuang** (19 Jul 2026; diagram ini dikoreksi 12 Agu 2026).
> Transisinya dulu `STARTED → IN_PROGRESS : pertama kali transact`, sehingga status itu
> hanya berarti "activity ini sudah punya minimal satu transaksi" — **fakta turunan** yang
> bisa dijawab dengan menanyakan apakah ada quotation/retur/FOC yang menunjuknya.
> Menyimpannya berarti dua sumber kebenaran untuk satu fakta (di jalur offline, quotation
> bisa tersinkron lebih dulu sementara pemutakhiran statusnya gagal), satu tulisan tambahan
> pada tiap transaksi pertama, dan — yang menentukan — **tak satu pun keputusan bergantung
> padanya**: pre-condition UC-14 di §3.3 sendiri berbunyi "`STARTED` **atau** `IN_PROGRESS`",
> dua status yang selalu diperlakukan sama persis. Lihat DB_SCHEMA §3.12.7.4.

### 7.3 Quotation Status

**Gambar 7.3** State Diagram Quotation

```mermaid
stateDiagram-v2
    [*] --> PENDING : Stock In Slip konsinyasi
    [*] --> SUCCESS : Stock In Slip direct sale<br/>atau Walk-in Sale
    PENDING --> SUCCESS : Balance Stock<br/>(is_returned = true)
    SUCCESS --> [*]
```

### 7.4 Invoice Status

**Gambar 7.4** State Diagram Invoice

```mermaid
stateDiagram-v2
    [*] --> UNPAID : Invoice issued
    UNPAID --> PARTIAL : Receipt partial allocation
    PARTIAL --> PAID : Receipt full allocation
    UNPAID --> PAID : Receipt full pay sekaligus
    UNPAID --> VOID : Invoice canceled
    PARTIAL --> VOID : Edge case
    PAID --> [*]
    VOID --> [*]
```

### 7.5 ~~Refund Status~~ — **DICABUT (14 Agu 2026)**

State diagram-nya dihapus. Refund tidak punya lifecycle karena entitasnya tidak ada:
tabel `sales.refunds` / `refund_items` / `refund_approvals` /
`customer_credit_balances` dibuang dari skema, izin `refund:create`/`refund:approve`
dicabut dari katalog, dan endpoint §11 API_CONTRACT dihapus (PRD §10.15).

Retur penjualan langsung diselesaikan lewat **swap** — 1:1, nol uang, invoice asal tak
berubah — sehingga tak ada status yang perlu dilalui. Koreksi penerimaan uang yang salah
dicatat memakai **void receipt**, yang lifecycle-nya sudah tergambar di §7.4
(`ACTIVE → VOID`).

### 7.6 Outlet Status

**Gambar 7.6** State Diagram Outlet

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : Created by sales or owner
    ACTIVE --> INACTIVE : Owner deactivate
    INACTIVE --> ACTIVE : Owner reactivate
```

### 7.7 Checkout + FOC Decision (Mobile Flow)

**Gambar 7.7** State Diagram Checkout + FOC

```mermaid
stateDiagram-v2
    [*] --> CheckoutOpened : Payment/Walk-in sukses
    CheckoutOpened --> NoFoc : Sales klik "Skip FOC, Selesai"
    CheckoutOpened --> FocDraft : Sales pilih produk FOC
    FocDraft --> FocReady : Foto bukti ter-upload (>=1)
    FocReady --> NoFoc : Sales hapus semua items
    FocReady --> Submitted : Sales klik "Simpan FOC & Selesai"
    NoFoc --> Submitted : POST /checkout tanpa foc
    Submitted --> [*]
    note right of FocDraft
        Tombol submit DISABLED
        sampai minimal 1 foto
    end note
```

### 7.8 Pending Sync Queue

**Gambar 7.8** State Diagram Pending Sync (SQLite Lokal — Mobile)

```mermaid
stateDiagram-v2
    [*] --> PENDING : Action dibuat offline
    PENDING --> SYNCING : Sync worker pick up
    SYNCING --> SYNCED : Server return 2xx
    SYNCING --> FAILED : Server return 4xx/5xx
    FAILED --> PENDING : Sales retry manual
    SYNCED --> [*]
```

---

## 8. Entity Relationship Diagram (ERD Ringkas)

Detail lengkap dengan kolom, tipe, dan constraint ada di [DB_SCHEMA.md §2 & §3](DB_SCHEMA.md#2-entity-relationship-diagram-erd). Berikut versi ringkas untuk konteks PDD:

**Gambar 8.1** ERD Ringkas (entity utama saja)

```mermaid
erDiagram
    USERS ||--o{ TRIPS : drives
    USERS }o--|| ROLES : has
    ROLES ||--o{ PERMISSIONS : grants
    OUTLETS ||--o{ OUTLET_PRODUCT_PRICES : priced
    PRODUCTS ||--o{ OUTLET_PRODUCT_PRICES : priced
    ROUTES ||--o{ OUTLETS : via_route_outlets
    ROUTES ||--o{ TRIPS : scheduled
    TRIPS ||--o{ ACTIVITIES : visits
    OUTLETS ||--o{ ACTIVITIES : visited
    ACTIVITIES ||--o{ QUOTATIONS : creates
    QUOTATIONS ||--o{ QUOTATION_ITEMS : has
    QUOTATIONS ||--|| INVOICES : becomes
    INVOICES ||--o{ INVOICE_ITEMS : has
    RECEIPTS ||--o{ INVOICES : paid_via_allocations
    ACTIVITIES ||--o{ FOC_TRANSACTIONS : gives
    OUTLETS ||--o{ FOC_TRANSACTIONS : received_by
    FOC_TRANSACTIONS ||--o{ FOC_ITEMS : has
    FOC_TRANSACTIONS ||--o{ FOC_PHOTOS : has
    TRIPS ||--o{ TRIP_EXPENSES : incurs
    STOCK_MOVEMENTS }o--|| PRODUCTS : moves
    STOCK_MOVEMENTS }o--|| STOCK_LOCATIONS : at
    DOCUMENT_SEQUENCES ||--o{ QUOTATIONS : numbers
    DOCUMENT_SEQUENCES ||--o{ INVOICES : numbers
    DOCUMENT_SEQUENCES ||--o{ RECEIPTS : numbers
```

---

## 9. Desain Keamanan

### 9.1 JWT Lifecycle

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant DB
    Client->>API: POST /auth/login (email, password)
    API->>DB: verify password (bcrypt)
    DB-->>API: ok
    API->>API: generate accessToken (TTL 1h) + refreshToken (TTL 30d)
    API->>DB: INSERT refresh_tokens (hashed)
    API-->>Client: accessToken + refreshToken
    Note over Client: Setelah ~55 menit
    Client->>API: POST /auth/refresh (refreshToken)
    API->>DB: validate & rotate (revoke old, issue new)
    API-->>Client: new accessToken + new refreshToken
    Note over Client: Logout
    Client->>API: POST /auth/logout
    API->>DB: revoke all refresh tokens user
```

> **Amandemen 16 Jul 2026:** "DB" untuk refresh token pada diagram di atas kini
> adalah **Redis** (`auth:refresh:{sha256}` + `auth:user-refresh:{userId}`,
> TTL 30 hari, rotasi atomik GETDEL) — bukan tabel `refresh_tokens` PostgreSQL
> ([DB_SCHEMA.md §3.1](DB_SCHEMA.md)). Alur di diagram ini berlaku untuk klien
> **MOBILE**; klien WEB memakai opaque session (§9.6).

### 9.2 RBAC Enforcement

- **Backend**: Spring Security filter cek JWT, extract `role` + `permissions` claims. Setiap endpoint annotated `@PreAuthorize("hasAuthority('outlet:delete')")` atau cek manual di service. **Ini satu-satunya penegakan yang menentukan** — guard di frontend hanya UX, bukan keamanan.
- **Web (Next.js)**: `middleware.ts` membaca cookie sesi dan melakukan redirect berdasarkan role **di sisi server**, sebelum halaman dikirim ke browser. Sales mencoba akses `/owner/...` → redirect ke `/sales/dashboard`. Karena berjalan di server, guard ini tidak dapat di-*bypass* dengan mengubah state di DevTools.
- **Mobile (React Native)**: route group `expo-router` per role (`(sales)/`); navigasi di luar grup di-*redirect* ke dashboard sales.

### 9.3 Network Security

- **Production**: HTTPS-only, TLS 1.2+. Nginx termination dengan Let's Encrypt cert.
- **Development**: `10.0.2.2:8080` cleartext via `network_security_config.xml` (Android emulator) — di luar dari ini, app tolak HTTP.
- **CORS**: **tidak diperlukan untuk klien web.** Browser hanya berbicara dengan origin Next.js (`https://app.anekasnack.com`); panggilan ke Spring Boot dilakukan Route Handler dari sisi server lewat `localhost:8080`, sehingga tidak melewati *same-origin policy*. Ini keuntungan sampingan dari pola BFF (§9.6) — permukaan serang berkurang karena backend tidak perlu meng-*allowlist* origin browser manapun. Klien mobile tidak tunduk pada CORS.

### 9.4 Storage Sensitif

| Data | Web (Next.js) | Mobile (React Native) |
|---|---|---|
| **Refresh token** | Server-side di **Redis** (`web:session:{sid}`); browser hanya memegang cookie sid `httpOnly` + `Secure` + `SameSite=Lax` — token tidak pernah dikirim ke browser (amandemen 16 Jul 2026, §9.6) | `react-native-keychain` (Android Keystore) |
| **Access token** | Server-side di **Redis** (`web:session:{sid}`); filter backend menukar cookie sid → header `Authorization` per request | Memori proses (Zustand), tidak ditulis ke disk |

- **Password user**: backend simpan `bcrypt` hash (cost 10+).
- **Idempotency cache body**: TEXT JSON, OK karena bukan sensitive data.
- **Foto outlet & evidence**: file system server (chmod 600), URL ditandatangani via JWT bila perlu (future).

### 9.5 Idempotency sebagai Data Integrity

Idempotency key bukan security feature, tapi **data integrity feature**: mencegah duplikat saat retry koneksi lambat. Server simpan response cached, return ulang bila key sama.

### 9.6 Alur Autentikasi Web vs Mobile

> **Amandemen 16 Juli 2026 — bagian ini digantikan implementasi FR-AUTH
> (opaque session di backend, pola referensi Haos-Ek).** Perubahan inti:
>
> 1. `/auth/login` kini menerima field `platform` (`WEB`/`MOBILE`, default
>    MOBILE) + `rememberMe`. Untuk `platform=WEB`, **backend sendiri** (bukan
>    Route Handler BFF) yang membangun sesi: JWT + refresh token disimpan di
>    Redis `web:session:{sid}`, browser hanya menerima cookie httpOnly
>    `asnack_sid` (`__Host-asnack_sid` di HTTPS), dan response body TANPA
>    field token. Untuk MOBILE perilaku lama tetap (token di body).
> 2. Filter backend (`SessionResolveFilter`) menukar cookie sid → header
>    `Authorization: Bearer` per request, termasuk **transparent refresh**
>    (single-flight lock) saat access token kadaluwarsa — `/auth/refresh`
>    menjadi **mobile-only**.
> 3. Revokasi refresh token memakai **Redis** (`auth:refresh:*`), bukan tabel
>    `refresh_tokens` — paragraf "Mengapa tidak perlu Redis" di bawah beserta
>    baris tabel "Revokasi"/"Redis" **tidak berlaku lagi**; Redis kini menjadi
>    dependensi runtime wajib backend.
> 4. Konsekuensi untuk web tier: Route Handler Next.js tidak lagi menyimpan
>    token; cukup meneruskan request/cookie ke backend (atau browser memanggil
>    backend langsung satu origin). `middleware.ts` membaca keberadaan cookie
>    sid untuk guard route.
>
> Detail kontrak: [API_CONTRACT.md v2.1 §2](API_CONTRACT.md). Uraian di bawah
> dipertahankan sebagai jejak desain v2.0 (rasional httpOnly vs localStorage
> tetap berlaku).

Backend menyediakan **satu** endpoint `/auth/login` yang selalu mengembalikan `{ accessToken, refreshToken }` di response body ([API_CONTRACT.md §2.1](API_CONTRACT.md)) — perilakunya identik untuk semua klien. Yang berbeda adalah **siapa yang menerima token itu**:

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant B as Browser (JS)
    participant N as Next.js Route Handler<br/>(server)
    participant API as Spring Boot
    participant RN as React Native

    rect rgb(240, 248, 255)
        Note over U,API: WEB — token tidak pernah menyentuh JavaScript browser
        U->>B: submit form login
        B->>N: POST /api/auth/login (email, password)
        N->>API: POST /auth/login
        API-->>N: 200 { accessToken, refreshToken }
        N->>N: Set-Cookie httpOnly; Secure; SameSite=Lax
        N-->>B: 200 { user, role } — TANPA token di body
        Note over B: document.cookie tidak dapat membaca token → XSS gagal mencurinya
        B->>N: GET /api/outlets (cookie terkirim otomatis)
        N->>API: GET /outlets + Authorization: Bearer
        API-->>N: 200 data
        N-->>B: 200 data
    end

    rect rgb(255, 250, 240)
        Note over U,RN: MOBILE — tidak ada browser, tidak ada permukaan XSS
        U->>RN: submit form login
        RN->>API: POST /auth/login
        API-->>RN: 200 { accessToken, refreshToken }
        RN->>RN: simpan refreshToken ke Keychain (Android Keystore)
        RN->>API: GET /outlets + Authorization: Bearer
    end
```

**Mengapa httpOnly cookie, bukan `localStorage`.** Serangan XSS mengeksekusi JavaScript pada origin aplikasi. Token yang dapat dibaca JavaScript (`localStorage`, `sessionStorage`, cookie biasa, atau variabel di memori) dapat langsung diekstraksi dan dikirim ke penyerang. Cookie ber-flag `httpOnly` tidak dapat dibaca `document.cookie` — script penyerang tidak punya cara mengambilnya. Inilah satu-satunya mekanisme yang memutus jalur pencurian token, dan karena itu dipilih untuk klien web.

**Mengapa tidak perlu penyimpanan sesi server-side (mis. Redis).** Pertanyaan ini wajar muncul karena banyak sumber mengaitkan proteksi XSS dengan "simpan token di server". Perlu ditegaskan: **yang mencegah XSS adalah flag `httpOnly`, bukan lokasi penyimpanan di server.** Token yang tersimpan di Redis tetapi tetap dikirim ke browser lewat response body sama rawannya terhadap XSS. Sebaliknya, JWT tanpa penyimpanan server sama sekali — asalkan berada dalam httpOnly cookie — sudah aman terhadap XSS. Kebutuhan *stateful* yang sesungguhnya pada sistem ini hanyalah **revokasi refresh token** (FR-AUTH-04), dan itu sudah dipenuhi tabel **`refresh_tokens`** di PostgreSQL ([DB_SCHEMA.md](DB_SCHEMA.md)). Menambahkan Redis berarti komponen infrastruktur baru, mode kegagalan baru, dan dua mekanisme autentikasi berbeda di backend (sesi opaque untuk web, JWT untuk mobile) — tanpa manfaat keamanan tambahan pada skala 10 user / 1 VPS ([PRD.md §11](PRD.md#11-persyaratan-non-fungsional)).

| Aspek | Keputusan | Alasan |
|---|---|---|
| Endpoint login | **Satu** untuk semua klien | Backend tidak perlu mengenali jenis klien; [API_CONTRACT.md](API_CONTRACT.md) tetap netral teknologi |
| Penerima token (web) | **Route Handler Next.js** (server) | JS browser tidak pernah memegang token |
| Penerima token (mobile) | **Aplikasi React Native** | Tidak ada browser → tidak ada permukaan XSS |
| Proteksi XSS | **`httpOnly` cookie** | Satu-satunya yang memutus akses JavaScript ke token |
| Revokasi | Tabel **`refresh_tokens`** (PostgreSQL) | Sudah memenuhi FR-AUTH-04 tanpa infrastruktur tambahan |
| Redis | **Tidak dipakai** | Tidak menambah proteksi XSS; skala tidak menuntut; menambah risiko jadwal (R-13) |

> **Catatan CSRF.** Karena cookie ikut terkirim otomatis pada setiap request ke origin Next.js, mekanisme ini memindahkan permukaan risiko dari XSS ke **CSRF**. Mitigasi: `SameSite=Lax` (default untuk mutasi lintas situs) dan seluruh operasi mutasi memakai method non-GET. Trade-off ini disengaja — CSRF jauh lebih mudah dimitigasi secara menyeluruh daripada XSS.

---

## 10. Desain Offline-First

### 10.1 Cache Strategy

- **Pull on startup**: setelah login, `GET /sync/pull` ambil bundle (products, outlets assigned, prices, outstanding invoices, receivables). `customerCreditBalances` dicabut 14 Agu 2026 bersama refund.
- **On-demand refresh**: pull-to-refresh di setiap list page; sync worker incremental pull tiap 5 menit saat online.
- **Storage**: SQLite lokal via **op-sqlite + Drizzle ORM** — tabel mirror untuk semua entity yang di-cache.

### 10.2 Pending Queue Lifecycle

(Lihat State Diagram §7.7)

Tabel local `pending_sync`:
```sql
CREATE TABLE pending_sync (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    idempotency_key TEXT UNIQUE,
    entity_type TEXT,     -- 'quotation', 'receipt', 'expense', ...
    payload_json TEXT,
    status TEXT DEFAULT 'PENDING',  -- PENDING / SYNCING / SYNCED / FAILED
    remote_id TEXT,
    remote_doc_no TEXT,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    created_at INTEGER,   -- epoch ms
    synced_at INTEGER
);
```

### 10.3 Sync Worker

```typescript
// apps/mobile/src/sync/sync-worker.ts
import { asc, eq } from 'drizzle-orm';
import { pendingSync } from '../db/schema';

export class SyncWorker {
  async tryFlush(): Promise<void> {
    if (!(await this.connectivity.isOnline())) return;

    const items = await this.db
      .select()
      .from(pendingSync)
      .where(eq(pendingSync.status, 'PENDING'))
      .orderBy(asc(pendingSync.createdAt));   // in-order, sesuai FR-OFFLINE-03

    for (const item of items) {
      await this.pushOne(item);               // sekuensial — bukan Promise.all
    }
  }

  private async pushOne(item: PendingSyncRow): Promise<void> {
    await this.setStatus(item.id, 'SYNCING');
    try {
      const resp = await this.api.post(item.endpoint, JSON.parse(item.payloadJson), {
        headers: { 'X-Idempotency-Key': item.idempotencyKey },
      });
      await this.db
        .update(pendingSync)
        .set({
          status: 'SYNCED',
          remoteId: resp.data.data.id,
          remoteDocNo: resp.data.data.docNo,
          syncedAt: Date.now(),
        })
        .where(eq(pendingSync.id, item.id));
    } catch (e) {
      const message = e instanceof ApiError ? e.message : String(e);
      await this.db
        .update(pendingSync)
        .set({ status: 'FAILED', errorMessage: message })
        .where(eq(pendingSync.id, item.id));
      this.notifySalesOfFailure(item, message);   // FR-OFFLINE-05
    }
  }
}
```

> **Catatan implementasi.** Antrean di-*push* **sekuensial** (`for … of`, bukan `Promise.all`) karena FR-OFFLINE-03 mensyaratkan pengiriman *in-order* — dokumen yang dibuat lebih dulu harus tercatat lebih dulu, dan sebagian dokumen saling bergantung (mis. receipt merujuk invoice yang lahir dari balance stock). Header `X-Idempotency-Key` dibawa dari baris antrean, bukan di-*generate* ulang saat retry — inilah yang menjamin nol duplikat (FR-OFFLINE-04).

### 10.4 Conflict Resolution

- **Stok kurang di gudang saat sales sync**: server return 422 `STOCK_INSUFFICIENT`. Item ditandai `FAILED`. UX: sales lihat banner "1 transaksi gagal sync", tap → tampil opsi: (a) edit qty, (b) retry, (c) hapus.
- **Master data update di backend (mis. harga berubah)**: incremental sync pull akan refresh `outlet_product_prices` di mobile. Untuk transaksi yang sudah terjadi dengan harga lama, harga snapshot di-preserve (quotation_items.unit_price tetap).
- **Outlet status berubah ke INACTIVE saat sales sedang transaksi**: server tetap accept transaksi (FIFO sales action wins), tapi sync pull berikutnya beri tahu sales bahwa outlet status berubah.

---

## 11. Desain Thermal Printer

### 11.1 Adapter Pattern

**Penyusunan byte ESC/POS dipisahkan dari pengirimannya**: `ReceiptEncoder` (memakai `@point-of-sale/receipt-printer-encoder`) menghasilkan `Uint8Array`, lalu adapter hanya bertugas mengirim byte tersebut ke perangkat. Pemisahan ini memberi dua keuntungan. Pertama, dukungan transport baru cukup menambah satu adapter tanpa menyentuh logika struk. Kedua — dan inilah mitigasi **R-11** — sistem tidak bergantung pada pustaka pembungkus printer yang tidak terpelihara, karena byte ESC/POS disusun sendiri.

```mermaid
classDiagram
    class PrinterAdapter {
        <<interface>>
        +connect(device) Promise~boolean~
        +disconnect() Promise~void~
        +write(bytes) Promise~void~
        +listDevices() Promise~Device[]~
    }

    class BlePrinterAdapter {
        -BleManager manager
        -Device device
        note "react-native-ble-plx"
    }

    class UsbPrinterAdapter {
        -UsbDevice device
    }

    class NetworkPrinterAdapter {
        -string host
        -number port
    }

    class NoOpPrinterAdapter {
        note "fallback: tanpa printer / dev"
    }

    class ReceiptEncoder {
        +encode(receipt, paperSize) Uint8Array
        note "@point-of-sale/receipt-printer-encoder"
    }

    class PrintService {
        -PrinterAdapter adapter
        -ReceiptEncoder encoder
        -PaperProfile defaultProfile
        +setAdapter(adapter)
        +printReceipt(receiptDto) Promise~void~
        +printTestPage() Promise~void~
    }

    PrinterAdapter <|.. BlePrinterAdapter
    PrinterAdapter <|.. UsbPrinterAdapter
    PrinterAdapter <|.. NetworkPrinterAdapter
    PrinterAdapter <|.. NoOpPrinterAdapter
    PrintService --> PrinterAdapter
    PrintService --> ReceiptEncoder
```

### 11.2 Paper Size Handling

```typescript
// apps/mobile/src/printer/receipt-encoder.ts
import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';

/**
 * Profil kertas — hasil spike Elaboration Iterasi 2 (spike/printer-encoder).
 * Pustaka hanya menerima columns ∈ {32, 35, 42, 44, 48}; lebar kolom
 * ditentukan (lebar kertas × DPI × font), bukan lebar kertas semata.
 */
export type PaperProfile = '58mm' | '80mm-180dpi' | '80mm-203dpi';

const PAPER: Record<PaperProfile, { columns: number }> = {
  '58mm':        { columns: 32 },  // portabel 203 dpi, mis. Epson TM-P20II
  '80mm-180dpi': { columns: 42 },  // mis. Bixolon SRP-350
  '80mm-203dpi': { columns: 48 },  // mis. Epson TM-T88, Citizen CT-S310II
};

export class ReceiptEncoder {
  encode(receipt: ReceiptDto, profile: PaperProfile): Uint8Array {
    const cols = PAPER[profile].columns;
    const enc = new ReceiptPrinterEncoder({
      language: 'esc-pos',
      columns: cols,          // encoder menangani wrapping sesuai lebar kertas
    });

    enc.initialize()
       .align('center')
       .bold(true)
       .line(receipt.umkmName)              // dari system_settings (FR-SET-03)
       .bold(false)
       .line(receipt.umkmAddress)
       .align('left')
       .rule()
       .line(`No    : ${receipt.docNo}`)
       .line(`Tgl   : ${formatDate(receipt.issuedAt)}`)
       .line(`Outlet: ${receipt.outletName ?? 'Walk-in'}`)
       .rule();

    // table() menangani lebar kolom & perataan; nama produk wrap otomatis
    enc.table(
      [
        { width: cols - 12, marginRight: 1, align: 'left' },
        { width: 11, align: 'right' },
      ],
      receipt.items.map((item) => [
        `${item.productName} x${item.qty}`,
        formatRupiah(item.subtotal),
      ]),
    );

    enc.rule()
       .table(
         [
           { width: cols - 12, marginRight: 1, align: 'left' },
           { width: 11, align: 'right' },
         ],
         [
           ['TOTAL', formatRupiah(receipt.totalAmount)],
           ['Tunai', formatRupiah(receipt.cashAmount)],
           ['Transfer', formatRupiah(receipt.transferAmount)],
         ],
       )
       .newline(2)
       .align('center')
       .line('Terima kasih')
       .cut();

    return enc.encode();   // Uint8Array — diserahkan ke PrinterAdapter.write()
  }
}
```

Catatan rancangan:
- **Profil kertas** (hasil spike — [spike/printer-encoder](../aneka_snack_system/spike/printer-encoder/README.md)): 58 mm = 32 kolom; 80 mm = 42 kolom (180 dpi, mis. Bixolon) atau 48 kolom (203 dpi, mis. Epson). Tidak ada kertas 72 mm pada printer ESC/POS — "72 mm" adalah lebar *cetak* kertas 80 mm. Nilai kolom diteruskan ke opsi `columns` encoder (hanya menerima 32/35/42/44/48), yang menangani *word wrap* otomatis.
- **Perataan kolom memakai `table()` bawaan encoder**, bukan padding string manual — nama produk panjang di-*wrap* alih-alih dipotong, dan harga tetap rata kanan pada semua ukuran kertas.
- **Nama & alamat UMKM dibaca dari `system_settings`** (FR-SET-03), bukan hardcode.
- `encode()` mengembalikan `Uint8Array`; pengirimannya menjadi tanggung jawab `PrinterAdapter.write()` (§11.1).
- Opsi `printerModel` (mis. `'epson-tm-t88vi'`) tersedia bila merek printer sudah dipastikan saat UAT — opsi ini mengonfigurasi code page & image mode secara otomatis.

### 11.3 Pairing Flow

```
Settings → Printer
  ├── Scan Bluetooth (BLE) → minta izin runtime → list device → tap pair
  ├── Plug USB → detect device → tap connect
  └── Network → input IP + port → connect
  Test Page → print sample
  Pilih profil kertas default (58 mm / 80 mm-180dpi / 80 mm-203dpi)
```

#### 11.4 Izin Bluetooth Android

Target minimum sistem adalah **API 26** ([PRD.md §11](PRD.md#11-persyaratan-non-fungsional)), sedangkan model izin Bluetooth Android berubah total pada API 31. Akibatnya **dua jalur izin wajib ditangani sekaligus**:

| Versi Android | Izin yang dideklarasikan | Runtime? |
|---|---|---|
| **API 31+** (Android 12+) | `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT` | **Ya** — wajib minta persetujuan pengguna |
| **API ≤ 30** (Android 11 ke bawah) | `BLUETOOTH` + `ACCESS_FINE_LOCATION` | `ACCESS_FINE_LOCATION` ya; `BLUETOOTH` tidak |

Deklarasi pada `AndroidManifest.xml`:

```xml
<!-- API ≤ 30: dibatasi agar tidak ikut diminta di Android 12+ -->
<uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />

<!-- API 31+ -->
<uses-permission android:name="android.permission.BLUETOOTH_SCAN"
                 android:usesPermissionFlags="neverForLocation" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
```

**Mengapa `neverForLocation`.** Sejak API 31, `BLUETOOTH_SCAN` secara *default* dianggap dapat menyimpulkan lokasi pengguna, sehingga menyeret kewajiban `ACCESS_FINE_LOCATION`. Sistem ini **tidak** memakai pemindaian BLE untuk menyimpulkan lokasi — penentuan lokasi kunjungan sepenuhnya memakai GPS lewat `expo-location` (FR-ACT-01b), terpisah dari fitur printer. Menyatakan `neverForLocation` membuat pemisahan itu eksplisit dan menghindari permintaan izin lokasi yang tidak diperlukan hanya demi mencetak struk. Konsekuensinya, sebagian BLE beacon tersaring dari hasil pemindaian — tidak berdampak, karena yang dicari hanyalah printer.

Catatan: `ACCESS_FINE_LOCATION` tetap diminta aplikasi untuk keperluan GPS check-in, namun atas dasar kebutuhan yang berbeda dan pada alur yang berbeda.

Penanganan kedua jalur izin ini merupakan bagian dari spike **R-11** pada fase Elaboration Iterasi 2 ([PRD.md §14](PRD.md#14-roadmap-rup)).

---

## 12. Mapping FR PRD → Komponen PDD

> Kolom **UI/UX** sengaja tidak memetakan ke wireframe di dokumen ini — rancangan antarmuka
> (web & mobile) dikerjakan sebagai fase desain UI/UX tersendiri di luar PDD.

| FR (PRD) | UC (§3) | Activity (§4) | Sequence (§5) | Class (§6) | UI/UX |
|---|---|---|---|---|---|
| FR-AUTH-* | UC-01 | §4.1 (intro) | §5.1 (auth flow) | §6.1 User, §6.3 — | — |
| FR-RBAC-* | (cross-cutting) | — | §5.1 | §6.1 Role, Permission | — |
| FR-DASH-01/02/03 | UC-02 | §4.1, 4.2, 4.3 | §5.1 | §6.3 | — |
| FR-MD-* | UC-03/04 | §4.1 | — | §6.1 Outlet, Product | — |
| FR-PRICE-* | UC-04 | §4.1 | — | §6.1 OutletProductPrice | — |
| FR-PROD-* | UC-07 | §4.2 | §5.2 | §6.3 ProductionService | — |
| FR-WH-* | UC-08/10/11 | §4.2 | §5.2 | §6.3 StockMovementService | — |
| FR-TRIP-* | UC-12/23 | §4.3 | — | §6.1 Trip | — |
| FR-CARGO-* | UC-09/16 | §4.2, 4.3 | — | §6.1 CargoShipment | — |
| FR-ACT-* | UC-13/22 | §4.3 | §5.3 (partial) | §6.1 Activity | — |
| FR-SALES-* | UC-14/17 | §4.3 | §5.3 | §6.1 Quotation, Invoice | — |
| FR-BAL-* | UC-15 | §4.3 | §5.3 | §6.1 Quotation, Invoice | — |
| FR-PAY-* | UC-18 | §4.3 | — | §6.1 Receipt | — |
| FR-RET-* | UC-15 | §4.3 | §5.3 | §6.1 (activity_stock_returns) | — |
| FR-CHK-* | (cross-cutting) | §4.3 (CheckoutPage) | — | — | — |
| FR-FOC-* | (new in checkout) | §4.3 | — | §6.1 FocTransaction | — |
| ~~FR-REFUND-*~~ | ~~UC-19~~ | — | — | — | **DICABUT 14 Agu 2026** (PRD §10.15) |
| FR-EXP-* | UC-20 | §4.3 | — | §6.1 TripExpense | — |
| FR-AR-* | (cross-cutting) | §4.1, 4.3 | §5.1 | §6.1 — | — |
| FR-OFFLINE-* | (cross-cutting) | §4.3 | §5.3 | §6.1 PendingSync, §10 | — |
| FR-PRINT-* | UC-21 | §4.3 | — | §11.1 Adapter | — |
| FR-FCST-* | UC-06 | §4.1 | — | — | — |

---

## 13. Lampiran

### A. Catatan Rendering Mermaid

Semua diagram di dokumen ini menggunakan syntax [Mermaid](https://mermaid.js.org). Untuk render:
- **VSCode**: install extension "Markdown Preview Mermaid Support".
- **GitHub web**: render otomatis di tab Preview.
- **Export ke PNG**: pakai [Mermaid Live Editor](https://mermaid.live) atau CLI `mmdc` (mermaid-cli).
- **Untuk skripsi**: export setiap diagram ke PNG resolusi tinggi (≥ 300 DPI) dan sisipkan sebagai gambar di Word/Pages.

### B. Link Silang

- [PRD.md](PRD.md) — definisi requirement & user stories.
- [DB_SCHEMA.md](DB_SCHEMA.md) — DDL & kamus data lengkap.
- [API_CONTRACT.md](API_CONTRACT.md) — spesifikasi REST endpoint.
- [OWNER_FLOW.md](OWNER_FLOW.md) — detail 22 fitur owner + user journey + wireframe.

### C. Catatan untuk Penulis Skripsi

- **Hubungan dengan Usulan Penelitian**: [`Final UP - Fajri.pdf`](../Final%20UP%20-%20Fajri.pdf) adalah dokumen penelitian yang mengikat. PDD ini merancang sistem **secara penuh** sebagai peta jalan produk; cakupan yang diimplementasikan & diuji dalam penelitian dibatasi pada **MVP 1** ([PRD.md §12.3](PRD.md#123-batasan-implementasi--mvp-1)), yang mengikuti UP §1.3.2 Tujuan & §1.4 Batasan Masalah. Diagram dan rancangan untuk fitur di luar MVP 1 (trip, cargo, luring, cetak struk) tetap dipertahankan untuk pengembangan pasca-penelitian.
- **Wireframe / UI/UX**: rancangan antarmuka tidak lagi disertakan di dokumen ini — desain UI/UX (web & mobile) dikerjakan sebagai fase tersendiri di luar PDD.
- **Class Diagram backend** generic karena backend belum di-code. Detail implementasi (annotation JPA, dll) akan di-refine saat Construction.
