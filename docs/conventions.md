# Konvensi Kode — Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 1.0 |
| **Tanggal** | 29 Juli 2026 |
| **Cakupan** | Backend (Java/Spring Boot), Frontend (TypeScript), Database, API, Testing |

Satu tempat untuk seluruh konvensi kode. Setiap aturan disertai **alasannya** — aturan tanpa
alasan akan dilanggar begitu terasa merepotkan.

**Dokumen terkait:** [architecture.md](architecture.md) (mengapa strukturnya begini) ·
[../CONTRIBUTING.md](../CONTRIBUTING.md) (alur kerja) · [API_CONTRACT.md](API_CONTRACT.md) ·
[DB_SCHEMA.md](DB_SCHEMA.md)

---

## Daftar Isi

1. [Prinsip lintas stack](#1-prinsip-lintas-stack)
2. [Bahasa & komentar](#2-bahasa--komentar)
3. [Backend — Java / Spring Boot](#3-backend--java--spring-boot)
4. [Frontend — TypeScript](#4-frontend--typescript)
5. [Database](#5-database)
6. [API](#6-api)
7. [Testing](#7-testing)
8. [Dokumentasi](#8-dokumentasi)

---

## 1. Prinsip lintas stack

Lima aturan yang berlaku di **setiap** lapisan. Melanggarnya menimbulkan bug yang mahal dilacak.

| Aturan | Alasan |
|---|---|
| **Uang = integer Rupiah.** Tidak ada `double`, `float`, `BigDecimal`, atau `number` desimal untuk uang. `bigint` untuk agregat. | Rupiah tidak punya pecahan. Floating-point menimbulkan selisih pembulatan yang tidak bisa direkonsiliasi pada laporan keuangan. |
| **Waktu disimpan UTC, ditampilkan memakai zona PEMBUATAN dokumen.** Kolom `TIMESTAMP` tanpa timezone berisi UTC; tabel dokumen menyimpan zonanya di `created_tz` dan layar memanggil `formatDateTime(iso, doc.createdTz)`. WIB hanya DEFAULT untuk waktu yang tak punya zona (master data, notifikasi). Konversi **hanya** lewat `@anekasnack/format`. | Satu titik konversi = satu titik yang bisa salah. UTC saja tidak cukup: yang tercetak di struk adalah jam dinding perangkat sales, dan memaku tampilan ke WIB membuat dokumen dari WITA/WIT meleset 1-2 jam — menjelang tengah malam bahkan salah TANGGAL. |
| **Wire JSON camelCase**, tanpa konversi snake↔camel di mana pun. | Menghapus satu lapisan transformasi beserta seluruh kelas bug-nya. Kolom DB `snake_case` dan field JSON `camelCase` memang berbeda — itu disengaja, bukan inkonsistensi. |
| **Enum = `UPPERCASE_SNAKE_CASE`** di DB, di JSON, dan di TypeScript. | Nilai enum melintasi tiga sistem; satu bentuk berarti tidak ada mapping. |
| **Semua id = UUID v4.** | Aman digenerate klien saat offline (mobile membuat id sebelum server tahu). |

### Matematika uang

Perhitungan uang di frontend **hanya** boleh lewat `@anekasnack/calc` — tidak ada aritmetika
uang ad-hoc di komponen atau service.

```ts
// ✅ benar
import { allocateReceipt } from "@anekasnack/calc";
const alokasi = allocateReceipt(pembayaran, daftarInvoice);

// ❌ salah — logic uang tercecer di layar, tidak teruji
const sisa = totalInvoice - pembayaran * 0.9;
```

**Angka agregat selalu datang dari backend.** Frontend tidak menjumlahkan sendiri total penjualan,
saldo piutang, atau ringkasan dashboard. Pengecualiannya hanya matematika uang murni via
`@anekasnack/calc` (alokasi pembayaran, pembulatan, pembagian setoran).

---

## 2. Bahasa & komentar

- **Identifier (nama kelas, method, variabel, file) = bahasa Inggris.**
- **Komentar dan Javadoc = bahasa Indonesia.** Ini konvensi yang sudah berlaku konsisten di
  seluruh backend dan frontend.
- **Komentar menyebut sumber keputusan secara inline.** Pola nyata di kode:

  ```java
  // Kontrak -client harus pure Java (interface + record) agar tidak
  // menyeret Spring/JPA ke classpath pemanggil (PDD §2.4.1).
  ```

  Rujukan seperti `PDD §2.4.2`, `PRD §13.A.3 / R-14`, `API_CONTRACT §15.3` membuat pembaca
  bisa melacak *mengapa*, bukan hanya *apa*.

- **Komentar menerangkan alasan, bukan mekanisme.** Kode sudah menunjukkan apa yang terjadi;
  komentar mengisi yang tidak terlihat.

- **`package-info.java` wajib di setiap package layer backend** — satu baris Javadoc Indonesia
  yang menerangkan peran package itu.

  ```java
  /** Endpoint HTTP modul master — tipis, delegasi ke service. */
  package com.anekasnack.master.controller;
  ```

- **Blok mock diberi tanda eksplisit** agar mudah dihapus saat backend siap:

  ```ts
  // MOCK-ONLY: tanpa server, antrian dianggap diterima → synced (jalur data sama
  // dengan mode BE). Hapus BLOK IF INI SAJA saat BE rilis — engine tetap permanen.
  ```

---

## 3. Backend — Java / Spring Boot

### 3.1 Struktur package

Struktur kanonik per domain (contoh nyata: `snack-master`):

```
com.anekasnack.<domain>
├── controller/        *Controller           + package-info.java
├── service/           *Service (interface)  + package-info.java
│   ├── impl/          *ServiceImpl
│   └── cache/         *Cache (opsional)
├── repository/        *Repository           + package-info.java
├── entity/            <Entity> + enum status
└── model/             *Request / *Response  + package-info.java   ← DTO DI SINI
```

Modul `-client` terpisah:

```
com.anekasnack.<domain>.client
├── <Noun>Client.java              interface
├── <Noun>ClientResponse.java      record
└── package-info.java
```

### 3.2 Penamaan

| Elemen | Pola | Contoh nyata |
|---|---|---|
| Controller | `<Noun>Controller` | `OutletProductPriceController` |
| Service | interface `<Noun>Service` + `<Noun>ServiceImpl` | `ProductService` / `ProductServiceImpl` |
| Service BACA-saja | `<Noun>QueryService` — lihat catatan di bawah tabel | `InvoiceQueryService` |
| Repository | `<Noun>Repository` | `CategoryRepository` |
| Entity | `<Noun>` tunggal | `Outlet`, `StockMovement` |
| **DTO request** | `<Verb><Noun>Request` | `ApproveOutletRequest`, `UpsertOutletProductPriceRequest` |
| **DTO response** | `<Noun>Response` | `BulkUpsertPricesResponse` |
| **DTO lintas modul** | `<Noun>ClientResponse` (di modul `-client`) | `ProductClientResponse` |
| Test unit/slice | `<Noun>Test` | `ProductServiceTest` |
| Test integration | `<Noun>IT` | `MasterRepositoryIT` |

> **DTO ada di `model/`, bukan `dto/`.** Konvensi ini sudah dipakai konsisten di keempat modul
> yang selesai — jangan buat package `dto/` baru.

**Semua DTO adalah Java `record`**, bukan kelas dengan getter/setter. Immutable secara default
dan tidak butuh Lombok.

**Service selalu interface + impl.** Interface di `service/`, implementasi di `service/impl/`.
Ini bukan seremoni kosong — interface-lah yang di-mock pada unit test controller slice.

#### Akhiran `QueryService` — dan kenapa ini BUKAN CQRS

Sebagian service memakai akhiran `QueryService` (`InvoiceQueryService`,
`ActivityQueryService`, `ReceiptQueryService`, `FocQueryService`, `QuotationQueryService`,
`ReceivableQueryService`, `SalesDashboardQueryService`).

**Artinya cuma satu: kelas itu HARI INI hanya membaca.** Seluruh method-nya
`@Transactional(readOnly = true)` dan tak satu pun mengubah data.

**Alasannya bukan pola arsitektur, melainkan perebutan nama.** Sisi TULIS modul penjualan
belum ada (TECH_DEBT T-2): tidak ada `POST /quotations`, `POST /receipts`, maupun
`POST /checkout`. Nama `QuotationService`, `ReceiptService`, `ActivityService` adalah nama
yang berhak dimiliki sisi tulis itu. Kalau kelas baca mengambilnya sekarang, saat sisi
tulis akhirnya dibuat hanya tersisa dua pilihan yang sama-sama buruk: menamai yang baru
`QuotationWriteService` (canggung, dan yang salah justru yang dinamai), atau mengganti nama
kelas baca — perubahan yang menyentuh setiap controller pemakainya. Menyisakan namanya
lebih murah daripada merebut lalu mengembalikan.

**INI BUKAN CQRS, dan jangan dijadikan alasan untuk menjadikannya CQRS.** CQRS berarti
model baca dan model tulis yang BERBEDA — entity terpisah, kerap penyimpanan terpisah yang
sudah didenormalisasi, perintah lewat pipeline sendiri, dan sisi baca yang boleh tertinggal
(*eventually consistent*). Di sini tak satu pun berlaku: entity JPA sama, repository sama,
database sama, transaksi sama. Yang berbeda hanya nama kelasnya.

**Kenapa TIDAK memakai CQRS** — empat sebab, dan yang pertama yang menentukan:

1. **Sistem ini butuh baca-setelah-tulis yang seketika.** Sales mencatat pembayaran lalu
   langsung menatap layar untuk memastikannya masuk; gudang mencatat opname lalu membaca
   saldo barunya. Read model yang *eventually consistent* melahirkan tepat kelas bug
   "sudah saya simpan kok belum muncul" — dan di aplikasi lapangan yang jaringannya
   memang sudah tidak bisa dipercaya, pengguna akan menyimpulkan datanya hilang lalu
   mencatat ulang. Sisi mobile SUDAH membawa satu lapis ketidakpastian sendiri (outbox
   offline); menambahkan lapis kedua di server melipatgandakannya.
2. **Tidak ada masalah skala yang dijawabnya.** CQRS membayar dirinya ketika beban baca
   dan tulis harus diskalakan terpisah. Di sini keduanya menyentuh tabel yang sama dengan
   volume UMKM — ratusan baris per bulan, bukan jutaan.
3. **Manfaat nyatanya sudah didapat lewat cara yang jauh lebih murah.** Yang benar-benar
   berguna dari CQRS adalah "bentuk baca tidak dipaksa mengikuti bentuk tulis" — dan itu
   sudah dilakukan: DTO respons tak pernah sama dengan entity (`InvoiceResponse` ≠
   `Invoice`), dan agregat dihitung DI DATABASE lewat query native
   (`ReceivableRepository.summarize`, `FocTransactionRepository.sumByReason`). Itu read
   model dalam arti yang murah, tanpa penyimpanan kedua yang harus dijaga tetap sinkron.
4. **Ongkosnya nyata dan berulang.** Dua model berarti setiap perubahan skema menyentuh
   dua tempat, dan projection/event handler menuntut infrastruktur pesan yang belum ada di
   monolit modular ini. Dikerjakan satu orang menjelang tenggat, itu ongkos yang dibayar
   setiap minggu demi manfaat yang tidak dibutuhkan.

**Saat sisi tulis sebuah domain akhirnya dibuat**, putuskan PER DOMAIN: gabungkan ke satu
service bila logikanya memang satu, atau biarkan terpisah bila memang berbeda. Jangan
pernah membuat model baca terpisah tanpa hasil pengukuran yang menunjukkan query bacanya
benar-benar tak tertolong lagi oleh indeks dan query native.

### 3.3 Controller wajib tipis

Controller hanya melakukan: validasi input (`@Valid`), delegasi ke service, dan pembungkusan
respons. **Nol logic bisnis.**

```java
// ✅ benar
@PostMapping("/{id}/approve")
public ApiResponse<OutletResponse> approve(
        @PathVariable UUID id,
        @Valid @RequestBody ApproveOutletRequest request) {
    return ApiResponse.success(outletService.approve(id, request));
}
```

Alasan: logic di controller tidak bisa dipanggil ulang dari service lain, dan hanya bisa diuji
lewat MockMvc yang lambat.

### 3.4 Tiga aturan modul — dan penegaknya

Ini adalah aturan paling penting di backend. Ketiganya **dijaga otomatis** oleh
[`ArchitectureTest.java`](../aneka-snack-system/snack-app/src/test/java/com/anekasnack/architecture/ArchitectureTest.java).

| # | Aturan | Test penegak |
|---|---|---|
| 1 | Akses lintas domain **hanya** lewat `..<domain>.client..`. Package `controller`/`service`/`repository`/`entity` milik domain lain terlarang. | `aksesLintasDomainHanyaLewatInterfaceClient` |
| 2 | `com.anekasnack.common..` **tidak boleh** bergantung ke domain manapun. | `snackCommonTidakBolehTahuDomain` |
| 3 | `..client..` **tidak boleh** menyentuh `org.springframework..` atau `jakarta.persistence..`. | `modulClientTidakBolehBergantungFramework` |
| 4 | **Tabel tiap modul tinggal di schema-nya sendiri, dan FK lintas schema DILARANG.** Relasi ke tabel modul lain = `UUID` polos tanpa constraint. | `SchemaBoundaryIT` (snack-app) — membaca `pg_constraint` pada skema hasil migrasi asli |

Compiler adalah lapis pertama (modul impl tidak ada di classpath modul lain); ArchUnit menangkap
pelanggaran yang lolos — misalnya bila seseorang menambahkan dependency antar modul impl ke `pom.xml`.

#### Konsekuensi aturan 4 pada kode sehari-hari

- **Integritas lintas modul jadi tanggung jawab service.** DB tidak lagi mencegah baris
  yatim (mis. menghapus produk yang masih dirujuk `stock_movements`). Polanya sudah ada:
  `CategoryServiceImpl.delete` menolak menghapus kategori yang masih dipakai produk lewat
  `existsByCategoryId`, bukan mengandalkan constraint.
- **Jangan membaca tabel modul lain lewat VIEW.** View lintas schema mengunci dua modul ke
  satu database — persis kopling yang dilepas dengan membuang FK. Pakai interface `-client`.
  Contoh: forecast membaca stok lewat `StockForecastClient`, bukan menjoin `stock_balances`.
- **SQL mentah wajib berkualifikasi schema** — `@SQLDelete`, `nativeQuery = true`, dan
  migrasi. Tanpa itu ia jatuh ke `search_path` dan gagal, atau lebih buruk: mengenai tabel
  bernama sama di schema lain.

### 3.5 `@ManyToOne` lintas modul dilarang

Relasi ke entity domain lain disimpan sebagai **`UUID` polos**. FK tetap ada di DDL database.

```java
// ✅ benar — snack-trip merujuk outlet milik snack-master
@Column(name = "outlet_id", nullable = false)
private UUID outletId;

// ❌ salah — Outlet tidak ada di classpath snack-trip (dan tidak boleh ada)
@ManyToOne
private Outlet outlet;
```

Butuh data outlet-nya? Panggil `OutletClient` dari `snack-master-client`. Untuk banyak id
sekaligus, gunakan method batch — **jangan memanggil client di dalam loop** (N+1). Pola batch
sudah ada contohnya di `ProductClient`.

Ini kompromi sadar terhadap risiko **R-14**: kehilangan lazy-loading lintas domain adalah harga
untuk batas modul yang benar-benar ditegakkan.

### 3.6 `snack-common` vs `<domain>-client`

Pohon keputusan saat hendak menaruh kode yang dipakai lebih dari satu tempat:

```
Apakah kode ini tahu sesuatu tentang domain bisnis
(outlet, produk, stok, invoice, …)?
│
├── YA  → apakah dipakai modul LAIN?
│         ├── YA  → <domain>-client   (interface + record DTO)
│         └── TIDAK → tetap di dalam modulnya
│
└── TIDAK (murni teknis, generik, reusable lintas project)
          → snack-common
```

Aturan tambahan untuk `snack-common`:

- **Hanya helper generik & stateless.** Tanpa entity, tanpa konfigurasi kebijakan, tanpa
  pengetahuan domain.
- **Bump semver pada setiap perubahan**, lalu `mvn install` ulang. Ia artefak mandiri —
  konsumen membaca jar dari `~/.m2`, bukan source.
- Dependency Spring di dalamnya wajib `<optional>true</optional>` agar tidak menyeret Spring ke
  classpath modul kontrak pure-Java.

Katalog `ErrorCode` milik project tetap di `snack-platform-client` dan `implements` interface
`ErrorCode` milik `snack-common` — bukan sebaliknya.

### 3.7 Aturan Spring lain

- **Constructor injection** (via `@RequiredArgsConstructor`), bukan `@Autowired` pada field.
- **`@Transactional` di service**, bukan di controller atau repository.
- **Otorisasi memakai permission granular**, bukan nama role:

  ```java
  @PreAuthorize("hasAuthority('outlet:delete')")   // ✅
  @PreAuthorize("hasRole('OWNER')")                 // ❌ — role baru akan menuntut ubah kode
  ```

- **Perubahan saldo stok hanya lewat `StockMovementService`.** Tidak ada kode yang meng-`UPDATE`
  balance langsung. Saldo adalah turunan dari movement, bukan sumber kebenaran.

### 3.8 Waktu — JVM WAJIB berjalan di UTC

Semua field waktu entity bertipe `LocalDateTime` (jam dinding **tanpa zona**) sedangkan kolomnya
`timestamp without time zone` berisi **UTC** (DB_SCHEMA §1). Hibernate menerjemahkan keduanya lewat
**zona default JVM**, jadi di zona lain setiap timestamp bergeser sebesar offsetnya — pada baca,
tulis, maupun sebagai parameter rentang query.

Ini pernah terjadi dan tidak terlihat sama sekali (11 Agu 2026): di JVM WIB,
`auth.users.created_at` yang berisi `14:54:45` dikirim `GET /users` sebagai `21:54:45`, dan karena
`@anekasnack/format` menggeser lagi UTC→WIB layar meleset 14 jam. Tidak ada error, status tetap
200 — hanya angkanya yang salah.

- Jalankan dengan `TZ=UTC` (sudah di `Dockerfile`) atau `-Duser.timezone=UTC`.
- `UtcTimeZoneVerifier` (`snack-app`) **menolak boot** bila zonanya bukan UTC. Jangan dilemahkan
  jadi peringatan: peringatan akan terlewat persis di lingkungan tempat cacat ini paling mahal.
- Surefire juga dipaksa `-Duser.timezone=UTC` supaya test tidak lulus di mesin developer lalu
  berperilaku beda di server.
- **Jangan menghitung batas periode dengan `LocalDate.now()`/`LocalDateTime.now()` langsung.**
  Pakai `Clock` yang di-inject (lihat `DashboardPeriodRange`) — selain bisa diuji, ia memaksa
  zonanya ditulis eksplisit alih-alih diwarisi dari setelan mesin.

### 3.9 Zona pembuatan dokumen — `createdTz` (12 Agu 2026)

JVM di UTC menyelesaikan "angka yang tersimpan benar". Ia TIDAK menyelesaikan "angka yang
DITAMPILKAN cocok dengan yang dilihat pembuatnya" — untuk itu zona pembuatan harus ikut
disimpan (`created_tz`, DB_SCHEMA §1). Aturannya:

- **Klien mengirim `createdTz` di BODY**, divalidasi `@NotBlank @ValidTimeZone`
  (`snack-platform-client`). Bukan header: mobile offline-first memasang header saat PUSH,
  jadi yang tercatat akan jadi zona waktu sinkron — bukan zona waktu pembuatan.
- **Jangan mengisinya di server.** Server berjalan di UTC (§3.8); membacanya di sana
  menghasilkan `"UTC"` untuk setiap dokumen dan mengembalikan cacat yang baru dilunasi.
- **Dokumen turunan MEWARISI zona induknya** — movement dari batch/opname, invoice dari
  quotation. Polanya `MovementCommand.createdTz` (`StockMovementService`), ber-test di
  `ProductionBatchServiceImplTest`/`StockOpnameServiceImplTest`.
- **Response ikut membawanya** untuk setiap DTO yang memajang waktu, termasuk slice
  lintas modul (`RecentInvoiceSlice`, `RecentMovementSlice`).

---

## 4. Frontend — TypeScript

### 4.1 Arah dependensi

```
app → features → (services · db · shared)      features TIDAK impor features lain
db · services → shared                          shared = terbawah, tak impor ke atas
packages: types/theme leaf ; contracts ← types,constants ; app → semua   (acyclic)
```

**Impor lintas-feature dilarang mutlak.** Bila dua feature perlu saling tahu, orkestrasinya naik
ke lapisan app. Contoh nyata: `apps/mobile/src/sync/engine.ts` ditaruh di `src/sync/` justru
supaya `features/sales` tidak perlu mengimpor `features/catalog`.

### 4.2 Aturan `packages/*`

`packages/*` adalah **TypeScript murni**. Dilarang mengimpor:

- `react`, `react-dom`, `next/*`, `react-native`, `expo-*`
- API DOM (`window`, `document`, `localStorage`, `navigator`)
- I/O apa pun: `fetch`, `fs`, `path`, `AsyncStorage`, SQLite

Alasan: paket-paket ini dipakai **kedua** app sekaligus dan diuji dengan vitest tanpa environment.
Begitu satu I/O masuk, paket itu terikat ke satu platform.

Bila sebuah logic butuh I/O — tempatnya di app, bukan di package.

**Ditegakkan otomatis** oleh [`@anekasnack/eslint-config/library`](../packages/eslint-config/library.js),
yang dipakai setiap paket lewat `eslint.config.mjs`-nya masing-masing:
`no-restricted-imports` untuk framework & modul I/O, `no-restricted-globals` untuk API DOM
(yang bukan `import` sehingga butuh rule terpisah). Setiap paket punya script `lint`, jadi
`pnpm lint` benar-benar menyentuh `packages/*` — sebelumnya tidak satu pun paket ter-lint.

### 4.3 Layering tipe

`@anekasnack/types` adalah **BASE**, mengikuti DTO backend. App **memproyeksikan**, tidak
mendeklarasi ulang.

```ts
// ✅ benar — proyeksi dari BASE
import type { Product } from "@anekasnack/types";
export type ProductView = Pick<Product, "id" | "name" | "basePrice"> & {
  hargaTampil: string;
};

// ❌ salah — entity dideklarasi ulang, akan menyimpang dari backend
export interface Product { id: string; name: string; basePrice: number; }
```

`features/*/types.ts` hanya boleh berisi tipe turunan: `*FormValues`, `*Stats`, `*View`.
Satu entity = satu titik mapping.

Validasi boundary memakai skema zod dari `@anekasnack/contracts` — data dari backend divalidasi
sebelum dipercaya.

### 4.4 Penamaan

| Elemen | Pola | Contoh |
|---|---|---|
| Komponen React | `PascalCase`, file **`kebab-case.tsx`** | `ProductsTable` di `products-table.tsx` |
| Hook | `use*`, file `kebab-case.ts` | `useOutboxCount` di `use-outbox-count.ts` |
| Util / modul biasa | file `kebab-case.ts`, fungsi `camelCase` | `formatRupiah` di `format-rupiah.ts` |
| DAO mobile | `<noun>.dao.ts` | `invoices.dao.ts` |
| Konstanta | `UPPER_SNAKE_CASE` | `OUTBOX_PUSH_ORDER` |
| Tipe / interface | `PascalCase` | `ProductView`, `AuthApi` |
| Barrel | `index.ts` per folder publik | `src/db/dao/index.ts` |

> Baris komponen di atas sempat tertulis "file `PascalCase.tsx`", padahal **23 dari 23** komponen
> di `apps/web/src` memakai kebab-case sejak awal. Yang salah dokumennya, bukan kodenya —
> dikoreksi 8 Agu 2026. Nama *ekspor*-nya tetap PascalCase.

Impor tipe memakai inline type import (ditegakkan ESLint `consistent-type-imports`):

```ts
import { authHttp } from "./auth.http";
import type { AuthApi } from "../types";
```

### 4.5 Web (`apps/web`)

- **State URL-first.** Filter, paging, dan sorting hidup di `searchParams` — bukan `useState`.
  Halaman jadi bisa di-bookmark, di-share, dan di-refresh tanpa kehilangan konteks.

  ```tsx
  // Next 16: searchParams & params adalah Promise — WAJIB di-await
  export default async function Page({
    searchParams,
  }: {
    searchParams: Promise<{ page?: string }>;
  }) {
    const { page } = await searchParams;
  }
  ```

- **Mutasi lewat Server Action**, bukan route handler + fetch dari client.
- **Fetch data hanya di server.** Tidak ada `fetch` ke backend dari client component — semuanya
  lewat `serverApiGet`/`serverApiSend` di [`src/server/server-client.ts`](../apps/web/src/server/server-client.ts).
- **Guard halaman `requirePermissionPage`** memakai permission granular dari
  `user.role.permissions` (`/auth/me`), bukan nama role. Berlaku untuk gating menu dan tombol juga.
- **Grup route `()` adalah shell, bukan segmen URL.** `(owner)/owner/products` → `/owner/products`.

Tiga aturan berikut **ditegakkan otomatis** oleh
[`apps/web/eslint.config.mjs`](../apps/web/eslint.config.mjs) — sejajar dengan mobile:

| Aturan | Perbaikan bila melanggar |
|---|---|
| `features/*` tidak saling impor | Naikkan komposisinya ke `src/app`, atau turunkan yang dipakai bersama |
| `shared/` · `components/` · `server/` tidak mengimpor `features/*` | Terima sebagai **prop/slot** dan rakit di `src/app` |
| `features/*` tidak mengimpor `app/*` (termasuk route mock) | Akses backend lewat `src/server/server-client` |

> Aturan kedua bukan teoretis: saat penegak ini dipasang, `shared/ui/app-shell.tsx` dan
> `shared/ui/logout-button.tsx` **sudah melanggarnya**. Pola perbaikannya jadi contoh baku —
> `AppShell` menerima `logoutSlot: React.ReactNode` yang diisi layout, dan tipe user diambil
> dari BASE `@anekasnack/types` alih-alih alias milik `features/auth`.

Web memakai `no-restricted-imports` (berbasis specifier `@/…`), bukan `import/no-restricted-paths`
seperti mobile — `eslint-plugin-import` tidak dideklarasikan sebagai dependency web, jadi
mengandalkannya lewat hoisting akan rapuh.

**Gate halaman diturunkan dari `nav-config`, tidak ditulis ulang.** Halaman memanggil
`requirePermissionPage(permissionForRoute("/owner/users"))` — bukan menyebut `PERMISSIONS.*`
secara literal. Alasannya, `shared/nav/nav-config.ts` sudah memasangkan `href` dengan
`permission` untuk menyaring menu; menuliskannya lagi di halaman menciptakan dua sumber
kebenaran yang bisa berbeda tanpa ada yang gagal — menu menyembunyikan sesuatu yang halamannya
justru mengizinkan, atau sebaliknya. Rute yang sengaja tak muncul di menu didaftarkan di
`UNLISTED_ROUTE_PERMISSIONS`, supaya tetap terbaca sebagai pengecualian.

Ingat batasnya: ini gate **UX**, bukan kontrol keamanan. Otorisasi sesungguhnya ada di backend;
guard di sini hanya memastikan user tanpa izin mendapat `/403` yang jelas alih-alih halaman yang
terbuka lalu penuh panel gagal-muat.

`route-permissions.test.ts` membaca pohon `src/app` sungguhan dan menggagalkan build bila ada
entri menu yang tak punya `page.tsx`. Penjaga ini dipasang setelah kejadian nyata: `nav-config`
sempat menunjuk **17 rute tanpa halaman**, jadi setiap entri menu yang permission-nya dimiliki
user berujung 404. Rute yang fiturnya belum digarap memakai `shared/ui/under-construction.tsx`.

### 4.6 Mobile (`apps/mobile`)

Aturan di bawah **ditegakkan otomatis** oleh [`apps/mobile/eslint.config.js`](../apps/mobile/eslint.config.js)
— pelanggaran gagal di `pnpm lint` dan di CI. Perannya setara `ArchitectureTest` di backend.
Dua mekanisme dipakai sengaja: `import/no-restricted-paths` untuk arah dependensi antar folder
(zone lintas-feature di-generate otomatis dari isi `src/features/`), dan `no-restricted-imports`
untuk nama paket driver yang tidak punya path lokal.

- **`features/*` tidak boleh saling impor.** Butuh komposisi lintas-feature? Naikkan ke lapisan
  app (`app/` atau `src/sync/`). Contoh: tombol keluar dipasang di header tab layout, bukan
  diimpor `features/sync` dari `features/auth`.
- **Screen tidak menyentuh DB atau HTTP langsung.** Selalu: screen → hooks → dao (baca) /
  services (mutasi online) / outbox (mutasi tertunda). Feature dilarang mengimpor
  `@/src/db/client` maupun `@/src/db/schema`.
- **Driver SQLite hanya di dua file**: `src/db/client.ts` dan `src/db/reactive.ts`. Tidak ada
  file lain yang mengimpor `expo-sqlite` atau `drizzle-orm/expo-sqlite` — inilah yang membuat
  swap ke `op-sqlite` menjadi perubahan dua file. Yang dibatasi adalah **path driver**;
  `drizzle-orm` polos (query builder, `eq`, `sqlite-core`) bebas dipakai DAO dan schema.
- **Kamera hanya di `src/services/camera`.** `expo-camera` diblokir di seluruh `src/` dan `app/`
  lainnya, pola yang sama dengan driver SQLite. Pagarnya sengaja dipasang **sebelum** ada
  pemakainya: layar foto (activity, FOC, swap, struk biaya) belum dibuat, dan itulah saat
  termurah — begitu lima layar sudah mengimpor `expo-camera` sendiri-sendiri, seam-nya tinggal
  komentar.
- **`services/*` dan `shared/*` tidak mengimpor `features/*`.** Auth mendaftarkan callback lewat
  `setAuthCallbacks()`; memanggil modul auth langsung dari HTTP client akan menciptakan siklus.
- **`app/` = route tipis** yang hanya me-re-export screen dari `src/`. **Jangan pernah membuat
  `src/app/`** — bentrok dengan konvensi Expo Router.

### Kapan menulis usecase (`src/core/`)

Mobile memakai pola **hybrid**: sebagian besar layar cukup screen → hook → DAO, tetapi logika
tertentu diangkat ke `core/usecases/` di balik port. Naikkan sebuah logic ke usecase **hanya
bila memenuhi ketiganya**:

1. menyangkut **uang atau integritas data** (pembayaran, antrian mutasi, penutupan trip);
2. **tidak reversibel** — salah sekali berarti transaksi ganda atau uang hilang;
3. **mustahil diuji lewat UI** dengan biaya wajar.

Katalog, profil, dan daftar outlet **tidak** memenuhi — biarkan lewat DAO langsung. Menambah
lapisan untuk logic yang tidak berisiko hanya menambah file tanpa menambah keyakinan.

Bentuk bakunya:

```ts
// core/ports.ts — kontrak DIMILIKI usecase
export interface OutboxPort { listAll(): OutboxEntry[]; update(e: OutboxEntry): void; }

// core/usecases/push-outbox.ts — buta terhadap SQLite/HTTP
export interface PushOutboxDeps { outbox: OutboxPort; transport: SyncTransportPort; clock: ClockPort; }
export async function pushOutbox(deps: PushOutboxDeps): Promise<PushOutboxResult> { … }

// adapters/outbox.ts — memasang DAO ke port (row ⇄ domain lewat mapper)
export const outboxAdapter: OutboxPort = { listAll: () => outboxDao.listAll(), … };

// core/container.ts — SATU-SATUNYA yang tahu implementasi konkret
export const pushOutboxDeps: PushOutboxDeps = { outbox: outboxAdapter, transport: httpTransport, clock: systemClock };
```

> **Port diisi ADAPTER, bukan DAO mentah.** Menyuntik DAO langsung memang ter-compile bila
> bentuk barisnya kebetulan sama dengan tipe domain — dan justru itu bahayanya: menambah satu
> kolom device-local diam-diam mengubah arti port. Adapter setipis satu baris per method
> membuat kecocokan itu jadi pernyataan yang diperiksa compiler di satu tempat.

Usecase **tidak harus fungsi murni**. Bila logic-nya memang menyimpan state antar panggilan
(mis. koordinasi single-flight), pakai **factory** yang menyimpan state di closure — tanpa I/O,
sehingga tetap bisa diuji di Node:

```ts
// core/usecases/single-flight-refresh.ts
export function createSingleFlightRefresh(deps: { auth: AuthRefreshPort }): SingleFlightRefresh;
```

> **Perakitan tidak selalu lewat `core/container.ts`.** Container mengimpor adapter, dan
> adapter mengimpor `services/http` — jadi bila `services/http` menarik dari container akan
> terbentuk **siklus**. Untuk kasus itu, rakit di titik registrasinya (`setAuthCallbacks`).
> Port-nya sendiri sudah cukup memutus arah dependensi.

Aturan turunannya:

- **`ClockPort` dan `IdPort` wajib** untuk apa pun yang memakai `new Date()` atau UUID.
  Tanpa keduanya, hasil usecase tidak deterministik dan tidak bisa diasersi.
- **Percabangan mock jadi adapter, bukan `if` di dalam logic.** `mockTransport` vs
  `httpTransport` dipilih di container — usecase tidak pernah tahu ada mode mock.
- **Test usecase memakai fake, bukan mock library.** Lihat `core/usecases/fakes.ts`.
- Usecase dilarang mengimpor `db`, `services`, `adapters`, `sync`, `features` — ditegakkan zone ESLint.
- **Penolakan skema diterjemahkan lewat `core/validation.ts`, jangan dilempar apa adanya**
  (21 Agu 2026). Kelima usecase dulu melempar `parsed.error.issues[0]?.message`, sehingga
  layar Titipan memajang *"Too small: expected string to have >=1 characters"* kepada sales —
  padahal `issue.path` (`["titipPlace","name"]`) tersedia dan cukup untuk berbunyi "Nama
  tempat belum diisi." `pesanValidasi(issues, label, fallback)` melakukannya dengan tiga
  aturan: ia **tidak mengimpor zod** (bentuk issue-nya struktural, jadi `core/` tak terkunci
  ke versi zod); **indeks larik dibuang** dari kunci peta dan tidak disebut di kalimat hasil,
  sebab layar sudah menyaring baris kosong sehingga indeks payload BUKAN indeks yang dilihat
  pengguna; dan ia mencari **issue pertama yang path-nya DIKENALI**, bukan `issues[0]`, sebab
  satu payload cacat kerap melahirkan beberapa issue dan menyerah ke fallback hanya karena
  yang teratas kebetulan field internal (`tripId`, `createdTz`) membuang keterangan yang
  sudah dipegang. **Skema adalah jaring TERAKHIR, bukan yang pertama** — layar tetap memasang
  pagarnya sendiri lebih dulu, dengan pola "tombol tetap hidup, sebabnya dikatakan".

### ⚠ Tipe tabel DILARANG keluar dari lapisan `db/`

`ProductRow`, `OutboxRow`, dan sejenisnya adalah tipe yang **di-infer Drizzle dari skema
SQLite** — bentuk penyimpanan, bukan kontrak domain. Bila tipe itu sampai ke layar, skema
tabel menjadi kontrak UI: mengganti nama kolom, menambah field device-local, atau mengubah
nullability akan memecahkan layar yang sama sekali tidak berurusan dengan penyimpanan.

**Aturannya:**

1. **Yang keluar dari DAO adalah tipe domain** (`Product` dari `@anekasnack/types`), bukan Row.
2. **Terjemahannya di satu tempat**: `db/mappers/<entity>.mapper.ts` — file **murni** yang
   hanya mengimpor tipe, sehingga bisa diuji di Node (`vitest`).
3. **Hook reaktif wajib memetakan.** `useLiveQuery` menuntut query builder yang belum
   dieksekusi, jadi `*Query()` mau tak mau berbentuk row — itu satu-satunya pengecualian,
   dan pemanggilnya harus melewatkan hasilnya ke `toDomain()`.
4. **Anotasi return type hook secara eksplisit.** Tanpa itu bentuk tabel bocor lewat
   inferensi meski tak ada satu pun `import` yang melanggar.
5. Field **penyimpanan** berhenti di `db/`. `synced` adalah penanda baris cache — ia tidak
   pernah muncul di tipe domain. (`attempts`/`lastError` berbeda: keduanya milik domain
   `OutboxEntry` di `core/types`, karena antrian offline memang konsep klien.)
6. **Mapper untuk SETIAP entity**, bukan hanya yang terasa rumit. Pemetaan inline di dalam
   DAO tampak hemat sampai satu `...row` menyeret kolom cache ke objek domain — pernah
   terjadi di `invoicesDao.list()` dan tak ada yang menyadarinya sampai audit.

```ts
// db/mappers/catalog.mapper.ts — MURNI, ber-test
export function productToDomain(row: ProductRow): Product {
  return { id: row.id, /* … */ categoryName: row.categoryName ?? undefined };
  //                                          ^ kolom nullable → field opsional
}

// db/dao/catalog.dao.ts — yang keluar = domain
listProducts(): Product[] { return productsToDomain(this.productsQuery().all()); }

// features/catalog/hooks.ts — return type DIANOTASI, bukan di-infer
export function useProducts(): { data: Product[] } {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  return { data: useMemo(() => catalogDao.toDomain(data), [data]) };
}
```

> ESLint melarang **semua** lapisan di atas `db/` (features, sync, adapters, bootstrap,
> providers, stores, app) mengimpor `db/schema`, **dan** melarang deep-import ke `db/dao/*.dao`
> — impor DAO wajib lewat barrel `@/src/db/dao`. Aturan kedua itu penting: sebelumnya satu
> `export type { InvoiceRow }` di file dao sudah cukup untuk menembus larangan pertama tanpa
> suara. Yang tetap **tidak** bisa dijaga linter adalah kebocoran lewat **inferensi** — itulah
> sebabnya aturan 3 dan 4 di atas harus dijaga saat review.

### Bentuk DAO

DAO menyediakan **dua bentuk baca**, karena `useLiveQuery` membutuhkan query yang belum
dieksekusi sementara pemanggil non-reaktif membutuhkan hasilnya:

| Method | Bentuk | Untuk |
|---|---|---|
| `*Query()` | query builder (row, belum dieksekusi) | `useLiveQuery` — **wajib dipetakan pemanggil** |
| `toDomain()` | row → domain | Dipakai hook setelah `useLiveQuery` |
| `list*()` | domain, sudah dieksekusi | Pemanggil non-reaktif (usecase, bootstrap) |

Tanpa `*Query()`, hook reaktif terpaksa menyusun query sendiri dan menembus lapisan DAO —
persis pelanggaran yang dicegah rule ESLint di atas.
- **Mutasi offline wajib punya `idempotencyKey` (UUID v4)** yang disimpan bersama entri outbox
  dan dipakai ulang pada setiap retry — kunci yang sama, bukan kunci baru.
- **Kegagalan yang mustahil membaik dilempar sebagai `PermanentDispatchError`** (`core/errors.ts`),
  bukan `Error` biasa. `pushOutbox` memperlakukan setiap lemparan sebagai gangguan sementara dan
  mengulangnya sampai `MAX_ATTEMPTS`; untuk hal seperti payload outbox yang rusak, lima percobaan
  itu pasti gagal semua — memakan kuota retry, menunda entri di belakangnya, dan menyamarkan
  sebabnya sebagai "gagal jaringan". Entri seperti ini langsung diparkir `needs_review`.
  Ini **bukan** untuk penolakan server (4xx): sebagiannya, mis. 409 idempotency, justru aman diulang.

### 4.7 Styling

- **Tidak ada nilai hex hardcoded** di komponen. Warna, spacing, dan tipografi diambil dari
  token `packages/theme` (web) / `src/shared/theme` (mobile). Ini berlaku juga untuk berkas
  hasil `shadcn add`: `bg-black/50` dan `text-white` bawaannya **wajib** diganti token — hitam
  pekat menutup mode gelap jauh lebih berat daripada terang, dan putih kehilangan kontras di
  atas latar `danger` versi gelap.
- Slot desain: `apps/web/src/components/ui` (shadcn, lihat `apps/web/components.json`) dan
  `apps/mobile/src/shared/ui`. Di web, **tambah primitif lewat `pnpm dlx shadcn@latest add`,
  jangan menulis ulang**; dan jangan menjalankan `shadcn init` — ia menimpa `globals.css`
  beserta cerminan token `packages/theme`. Nama khas shadcn (`popover`, `accent`, `secondary`,
  `destructive`) sudah tersedia di `globals.css` sebagai **alias** ke token brand.

> **Status fase desain (8 Agu 2026, diperbarui 12 Agu 2026):** blok ini dulu berbunyi "UI/UX
> sengaja netral, layar adalah placeholder". Sudah tidak berlaku untuk layar yang digarap.
> Acuannya berbeda per PERAN layar: `owner/dashboard` untuk layar **ringkasan** (KPI, grafik,
> pemilih periode), `owner/products` untuk layar **kerja** (daftar padat, filter di URL, panel
> geser), `owner/outlets` untuk layar ber-**alur** & detail ber-agregat, `owner/pricing/[id]`
> untuk layar **draf**, dan `owner/trips` untuk layar ber-**akibat** (status berpindah karena
> hal lain terjadi, bukan karena tombol). Daftar lengkapnya di CLAUDE.md. Layar yang belum
> digarap tetap memakai `shared/ui/under-construction` dan komposisinya belum boleh dikunci.

---

## 5. Database

Konvensi lengkap + DDL: [DB_SCHEMA.md](DB_SCHEMA.md) §1. Ringkasnya:

| Aspek | Konvensi |
|---|---|
| **Schema** | **Satu schema per modul** — `auth`, `platform`, `master`, `stock`, `trip`, `sales`, `notification`, `reporting`. Tidak ada tabel di `public`. FK lintas schema **dilarang** (§3.4 aturan 4) |
| Nama tabel | `snake_case`, **plural**, selalu berkualifikasi schema — `auth.users`, `master.products` |
| Nama kolom | `snake_case` |
| Primary key | `id UUID DEFAULT gen_random_uuid()` (extension `pgcrypto`) |
| Foreign key | `<tabel_tunggal>_id` — `outlet_id`, `created_by_user_id` |
| Timestamp wajib | `created_at` & `updated_at TIMESTAMP NOT NULL DEFAULT NOW()` |
| Soft delete | `deleted_at TIMESTAMP NULL` — baris aktif = `NULL` |
| Currency | Integer Rupiah; `bigint` untuk total agregat |
| Enum | `VARCHAR` + CHECK constraint, nilai `UPPERCASE_SNAKE_CASE` (lebih portable daripada tipe ENUM PostgreSQL) |
| Boolean | `BOOLEAN NOT NULL DEFAULT FALSE` |
| Audit | `created_by_user_id`, `updated_by_user_id` di tabel transaksional |
| Timezone | `TIMESTAMP` tanpa timezone, berisi **UTC**; tabel dokumen + `created_tz VARCHAR(64)` (id IANA) |
| Charset | UTF-8 |

### Aturan migrasi

- **Migrasi** ada di [`../db-migration/`](../db-migration/): satu berkas `V0NN__initial_<schema>_schema.sql` + satu `V0NN__seed_initial_<schema>_data.sql` per schema (lihat README di sana). Setelah rilis, perubahan = **file baru** bernomor berikutnya.
- **Jangan pernah mengedit migrasi yang sudah ter-apply** — **selama Flyway benar-benar
  menjalankannya.** Di repo ini ia TIDAK: `ddl-auto: validate` dan berkasnya di-apply manual,
  jadi argumen checksum di atas belum menggigit. Selama fase reset-and-rerun, **tabel baru
  masuk ke berkas init schema-nya sendiri** — `reporting.report_exports` (UC-O-26) masuk ke
  `V014`, sama seperti `sales.swaps` (UC-S-12) yang masuk ke `V011` dan izin baru yang masuk
  ke `V003`. Dasarnya `db-migration/README.md`: "satu berkas init per schema… supaya semua
  yang menyangkut sebuah tabel bisa ditemukan di satu tempat". Aturan "file baru bernomor
  berikutnya" mulai berlaku begitu ada lingkungan yang tidak bisa di-reset.
- Selama fase reset-and-rerun, mengubah `V001`/`V002` berarti `docker compose down -v` +
  migrate ulang.
- Setelah menambah migrasi, jalankan `SchemaValidationIT` — `ddl-auto=validate` akan menangkap
  ketidakcocokan entity vs skema.

> `PostgresIT` menyalin `V001` dan `V002` **yang sama persis** ke container Testcontainers.
> Artinya perubahan seed di `V002` langsung memengaruhi seluruh integration test.

---

## 6. API

Kontrak lengkap per endpoint: [API_CONTRACT.md](API_CONTRACT.md). Konvensi globalnya:

### Envelope

Setiap respons dibungkus `ApiResponse<T>`:

```json
{
  "success": true,
  "message": "Operation successful",
  "data": {},
  "errors": null,
  "timestamp": "2026-05-27T10:30:00",
  "path": "/api/auth/login",
  "status": 200
}
```

Respons berhalaman memakai `PageResponse<T>` (`content` + `metadata`), dengan query
`?page=&size=&sort=`.

### Header & autentikasi

| Aspek | Aturan |
|---|---|
| **Mobile** | `Authorization: Bearer <accessToken>` + refresh token rotation |
| **Web** | Cookie sesi opaque httpOnly `asnack_sid`; BFF menambahkan `X-Client-Type: web` |
| **`platform`** | Dikirim di **body** login (`"WEB"` / `"MOBILE"`), **bukan** header |
| **Idempotency** | Header `X-Idempotency-Key` (UUID v4) wajib untuk mutasi create/payment dari mobile |

### Aturan penulisan endpoint

- Path kontrak **tanpa** prefix `/api` di backend. Prefix `/api` hanya ada di sisi web (route mock
  dan BFF, yang men-strip-nya saat forward).
- Field JSON `camelCase`, nilai enum `UPPERCASE_SNAKE_CASE`, waktu ISO-8601, id UUID v4.
- Kode error project ada di katalog `ErrorCode` milik `snack-platform-client`
  ([API_CONTRACT.md §16](API_CONTRACT.md)); jangan mengarang kode baru tanpa mendaftarkannya.
- **Hanya respons 2xx yang di-cache idempotency** — kegagalan sementara harus tetap bisa di-retry.
- Sync mobile: PULL adalah agregat `GET /api/sync/pull`; PUSH per-endpoint mengikuti urutan
  dependency `OUTBOX_PUSH_ORDER`.

---

## 7. Testing

> ## ⛔ Pekerjaan BARU tidak menulis test (13 Agustus 2026)
>
> Deadline mendekat dan kecepatan implementasi didahulukan. Seluruh bagian §7 di bawah
> menggambarkan **test yang SUDAH ada dan aturan yang berlaku saat ditulis** — ia tetap
> berguna dibaca untuk memahami suite yang berjalan hari ini, tetapi **bukan lagi kewajiban
> bagi fitur berikutnya**.
>
> Yang berhenti: unit test service BE, slice `@WebMvcTest`, integration test `*IT` ke
> Postgres, unit test fitur web, dan test mobile (usecase `core/`, `db/mappers/*`, adapter).
>
> Yang TETAP: **TDD `packages/calc` dan `packages/contracts`** (golden fixtures) — keduanya
> menentukan kebenaran uang dan bentuk data, yang salahnya tidak muncul di layar mana pun.
> Dan seluruh test yang sudah ada **harus tetap hijau**: `pnpm test` / `mvn test` tetap
> bagian gate. Penjaga arsitektur (`ArchitectureTest`, `SchemaValidationIT`,
> `SchemaBoundaryIT`, `route-permissions.test.ts`) tidak boleh dibongkar — ia menegakkan
> batas, bukan memverifikasi fitur.
>
> Verifikasi fitur baru pindah ke pemakaian langsung: jalankan layar/endpoint terhadap
> backend yang menyala. Aturan lengkapnya di `CLAUDE.md`.

### Backend

| Jenis | Penamaan | Alat | Kapan dipakai |
|---|---|---|---|
| Unit | `*Test` | JUnit 5 + Mockito | Logic service — dependency di-mock |
| Controller slice | `*Test` | `@WebMvcTest` + `spring-security-test` | Kontrak HTTP, status code, otorisasi |
| Integration | `*IT` | Testcontainers `postgres:16` | Apa pun yang tidak bisa dibuktikan tanpa DB nyata |
| Arsitektur | `ArchitectureTest` | ArchUnit | Batas modul |

**`*IT` ikut berjalan pada fase `test`** — bukan `verify`. Poms `snack-platform`, `snack-master`,
dan `snack-app` menambahkan `**/*IT.java` ke `<includes>` surefire. Konsekuensinya: **`mvn test`
membutuhkan Docker berjalan.**

Kapan sebuah test harus jadi `*IT`, bukan unit test? Ketika yang dibuktikan hanya ada di DB nyata:
`SELECT FOR UPDATE`, constraint UNIQUE, perilaku cast tipe PostgreSQL, kolom generated. Contoh
nyata: bug binding `lower(bytea)` tidak akan pernah muncul di DB in-memory.

Basis `PostgresIT` memuat skema **dan** seed dari `V001`+`V002` asli, jadi test cukup membaca data
seed tanpa membuat fixture. Container-nya singleton per JVM modul — satu container dipakai bersama
semua IT agar suite tidak membayar ~30 detik startup per kelas.

### Frontend

- **vitest**, file test **colocated**: `foo.ts` → `foo.test.ts` di folder yang sama.
- **TDD wajib** untuk `packages/calc` dan `packages/contracts` — tulis test dulu, dengan **golden
  fixtures** (lihat `packages/calc/fixtures/`). Kedua paket ini menentukan kebenaran uang dan
  kontrak data; keduanya harus bisa dibuktikan, bukan diyakini.
- **Kedua app menguji lapisan murni saja** (`environment: "node"`):
  [mobile](../apps/mobile/vitest.config.ts) → `src/core/**` + `src/db/mappers/**` + `src/adapters/**`;
  [web](../apps/web/vitest.config.ts) → `src/shared/**` **dan modul murni di `src/features/**`**
  (parser query `params.ts`, turunan tampilan `selectors.ts`, terjemahan form `form.ts`).
  Yang tetap TIDAK diuji di `features/`: Server Component, Server Action, `api/views.ts`, dan
  komponen — semuanya butuh runtime Next. Perluasan ini dilakukan 8 Agu 2026 karena batas lama
  (`src/shared/**` saja) punya kegagalan diam-diam: test yang ditulis di dalam `features/` tidak
  gagal — ia **tidak pernah dijalankan**. Semuanya bisa berjalan di Node karena
  tidak menyentuh I/O — usecase lewat port, mapper & helper hanya mengimpor tipe, dan adapter
  diuji dengan DAO yang di-`vi.mock` (wiring port→DAO adalah pemetaan tangan yang paling sunyi
  saat tertukar: `upsertPrices` → `upsertMany` tetap ter-compile).
  Komponen, hook, DAO, Server Component/Action, dan view-model sengaja tidak diuji —
  butuh runtime framework.
  **Batas `include` ini sekaligus petunjuk ke mana logic layak dipindah bila ingin bisa diuji:**
  keluarkan keputusannya jadi fungsi murni, lalu komponen tinggal memanggilnya. Contoh nyata:
  filter menu RBAC dulu tertanam di JSX `AppShell`, kini `shared/nav/visible-sections.ts` ber-test.
- **Mapper wajib punya test round-trip** (`row → domain → row`) — itu yang menangkap field
  yang lupa dipetakan saat skema bertambah kolom.
- Test usecase memakai **fake** dari `core/usecases/fakes.ts` (outbox in-memory, transport yang
  bisa dibuat gagal, jam beku, id berurutan) — bukan mock library.
- `pnpm test` meng-cover `packages/{calc,contracts,format}`, `apps/mobile`, dan `apps/web`.

---

## 8. Dokumentasi

Kapan dokumen mana harus ikut diperbarui:

| Perubahan | Dokumen yang wajib disentuh |
|---|---|
| Menyelesaikan fitur / mengubah status modul | [DEV_TASKS.md](DEV_TASKS.md) — tanda `[x]` / `[~]` / `[ ]` |
| Menambah / mengubah endpoint | [API_CONTRACT.md](API_CONTRACT.md) |
| Menambah migrasi / mengubah tabel | [DB_SCHEMA.md](DB_SCHEMA.md) |
| Menambah / menghapus file mock | [FE-MOCK-CHECKLIST.md](FE-MOCK-CHECKLIST.md) — daftar hapus & daftar permanen |
| Menambah modul Maven / mengubah batas modul | [architecture.md](architecture.md) §3 + [`../aneka-snack-system/README.md`](../aneka-snack-system/README.md) |
| Mengubah workflow CI | [CICD.md](CICD.md) |
| Menambah konvensi baru | Dokumen ini — jangan tinggalkan aturan hanya di kepala atau di review PR |

Dokumen produk ([PRD.md](PRD.md), [PDD.md](PDD.md), [OWNER_FLOW.md](OWNER_FLOW.md)) diperbarui
hanya bila **kebutuhan atau desainnya** yang berubah, bukan implementasinya.
