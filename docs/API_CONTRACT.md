 # API Contract
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 2.1 |
| **Tanggal** | 16 Juli 2026 (amandemen §2: opaque session web, `platform` di body login) |
| **Target Backend** | Java Spring Boot 4.1 (Java 21 LTS) |
| **Base URL (dev)** | `http://10.0.2.2:8080/api` (Android emulator) / `http://localhost:8080/api` (web/desktop) |
| **Base URL (prod)** | `https://api.anekasnack.com/api` |
| **Auth** | Mobile: JWT Bearer Token · Web: cookie sesi opaque httpOnly (§2.5) |
| **Format Tanggal** | ISO-8601 (`2026-05-27T10:30:00`), server simpan UTC. Dokumen membawa `createdTz` dan ditampilkan memakai zona itu; WIB hanya default bagi waktu tanpa zona — lihat di bawah |
| **Format Currency** | Integer Rupiah (bigint untuk total) |

### `createdTz` — zona pembuatan dokumen (12 Agu 2026)

Setiap endpoint **create dokumen** mewajibkan `createdTz` di body: id zona **IANA**
(`Asia/Makassar`), diisi klien dari perangkatnya —
`Intl.DateTimeFormat().resolvedOptions().timeZone` di web, padanannya di mobile. Tidak
pernah diketik pengguna dan tidak tampil di form mana pun.

```jsonc
POST /api/production-batches
{ "productId": "...", "qty": 200, "batchCode": "B-1",
  "productionDate": "2026-05-27", "warehouseLocationId": "...",
  "createdTz": "Asia/Makassar" }        // WAJIB
```

- **Absen atau tidak dikenal → `400 VALIDATION_FAILED`** dengan `errors.fields.createdTz`.
  Tanpa kode error baru.
- **Yang diterima hanya id WILAYAH.** `"WIB"`, `"GMT+7"`, dan `"+07:00"` DITOLAK — bentuk
  offset membuat `Intl.DateTimeFormat` di klien melempar `RangeError`, sehingga nilai yang
  terlanjur tersimpan akan membuat layar gagal setiap kali dokumennya dibuka.
- **Zona di luar Indonesia DITERIMA** (`Asia/Kuala_Lumpur` sah). Perangkat yang salah-setel
  tetap konsisten dengan struk yang dicetaknya sendiri, dan menolaknya hanya akan
  mendamparkan penjualan sungguhan di outbox mobile.
- **Response ikut membawanya** pada setiap DTO yang memajang waktu, termasuk
  `dashboard.recentOrders[].createdTz` (§14.1 dan §14.3) dan `recentMovements[].createdTz` (§14.2).
- Mobile: nilainya direkam saat dokumen DIBUAT (masuk outbox), bukan saat di-push.
- Endpoint yang SUDAH menerapkannya: `POST /production-batches`, `/stock/opnames`,
  `/stock/movements`. Endpoint tulis penjualan & trip menyusul bersama modulnya —
  field-nya sudah terpasang di DTO request-nya.

---

## Daftar Isi
1. [Konvensi Global](#1-konvensi-global)
2. [Autentikasi & Otorisasi](#2-autentikasi--otorisasi)
3. [Idempotency](#3-idempotency)
4. [Master Data](#4-master-data)
5. [Stock & Production](#5-stock--production)
6. [Trip & Cargo](#6-trip--cargo)
7. [Activity](#7-activity)
8. [Sales: Quotation, Invoice, Receipt](#8-sales-quotation-invoice-receipt)
9. [Balance Stock](#9-balance-stock)
10. [Walk-in Sale](#10-walk-in-sale)
10.A. [Checkout + FOC](#10a-checkout--foc)
11. [Retur Barang (Swap)](#11-retur-barang-swap)
12. [Trip Expense](#12-trip-expense)
13. [Receivable](#13-receivable)
14. [Dashboard, Forecast & Performance](#14-dashboard-forecast--performance)
15. [Sync (Mobile Offline)](#15-sync-mobile-offline)
16. [Error Codes](#16-error-codes)
17. [Penyimpanan Berkas (Foto Bukti)](#17-penyimpanan-berkas-foto-bukti)

---

## 1. Konvensi Global

### 1.1 Wrapper Response — `ApiResponse<T>`

Semua endpoint return dalam format:

```java
public class ApiResponse<T> {
    private boolean success;
    private String message;
    private T data;
    private Object errors;        // null bila success; selalu {code[, fields]} bila gagal
    private LocalDateTime timestamp;
    private String path;
    private Integer status;
}
```

**Sukses (200):**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { "...": "..." },
  "errors": null,
  "timestamp": "2026-05-27T10:30:00",
  "path": "/api/auth/login",
  "status": 200
}
```

**Error (4xx/5xx):**
```json
{
  "success": false,
  "message": "Email atau password salah",
  "data": null,
  "errors": null,
  "timestamp": "2026-05-27T10:30:00",
  "path": "/api/auth/login",
  "status": 401
}
```

**Validation error (400):**
```json
{
  "success": false,
  "message": "Validation failed",
  "data": null,
  "errors": {
    "code": "VALIDATION_FAILED",
    "fields": {
      "email": "Email format tidak valid",
      "password": "Minimal 6 karakter"
    }
  },
  "timestamp": "2026-05-27T10:30:00",
  "path": "/api/auth/login",
  "status": 400
}
```

**Query param / path variable yang salah juga memakai bentuk yang SAMA (400):** param
wajib yang tidak dikirim (`{"outletId": "Parameter wajib diisi"}`) maupun nilai yang tak
bisa dikonversi (`{"outletId": "Nilai 'abc' bukan UUID yang valid"}`) mendarat di
`errors.fields` dengan nama paramnya, bukan sebagai 500. Sampai snack-common 1.2.0
keduanya jatuh ke fallback `Exception` dan klien hanya menerima "terjadi kesalahan pada
server" untuk sesuatu yang sepenuhnya bisa ia perbaiki sendiri — tanpa satu pun petunjuk
parameter mana yang bermasalah. Berlaku untuk SELURUH controller.

> **`errors.code` SELALU berarti kode error katalog §16.2 — tidak pernah nama field.**
> Peta field disarangkan di `errors.fields`. Sebelumnya keduanya berbagi ruang yang
> sama, dan itu pecah pada entitas yang punya field bernama `code`: outlet. Pesan
> validasi kode outlet mendarat persis di tempat kode error, sehingga klien membacanya
> sebagai kode yang tak dikenal, menampilkan "Validation failed" apa adanya, DAN
> membuang error field-nya — isian yang salah tak pernah tersorot.

### 1.2 Paginated Response — `PageResponse<T>`

```json
{
  "success": true,
  "data": {
    "content": [{ "id": "...", "...": "..." }],
    "metadata": {
      "page": 0,
      "size": 20,
      "totalElements": 145,
      "totalPages": 8,
      "first": true,
      "last": false,
      "empty": false
    }
  },
  "timestamp": "2026-05-27T10:30:00",
  "path": "/api/outlets",
  "status": 200
}
```

Query params standar untuk list: `?page=0&size=20&sort=createdAt,desc`.

### 1.3 Header Wajib

| Header | Required | Format | Catatan |
|---|---|---|---|
| `Authorization` | Ya untuk klien MOBILE (kecuali `/auth/login` & `/auth/refresh`) | `Bearer <access_token>` | JWT. Klien WEB tidak mengirim header ini — otentikasi via cookie sesi opaque (§2.5); server me-resolve cookie menjadi Bearer secara internal |
| `X-Idempotency-Key` | Ya untuk POST/PUT/PATCH/DELETE dari mobile | UUID v4 | Lihat §3 |
| `Content-Type` | Ya untuk request berbody | `application/json` atau `multipart/form-data` | |
| `Accept-Language` | Tidak | `id-ID` | Default `id-ID` |

### 1.4 Konvensi Penamaan JSON

- Field JSON: `camelCase` (mis. `outletId`, `createdAt`).
- Enum value: `UPPERCASE_SNAKE_CASE` (mis. `PENDING_APPROVAL`).
- Timestamp: ISO-8601 string.
- UUID: string 36-char format `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx`.

---

## 2. Autentikasi & Otorisasi

### 2.1 POST `/auth/login`

Login dengan email + password. Field `platform` **wajib** dan menentukan alur token:
`MOBILE` menerima token di body; `WEB` memakai opaque session — JWT disimpan
server-side, browser hanya menerima cookie sid (§2.5), dan field token TIDAK
muncul di response body.

**Aturan role × platform (11 Agu 2026).** Tiap role hanya boleh login dari
platform tempat aplikasinya benar-benar ada:

| Role | WEB | MOBILE | Alasan |
|---|---|---|---|
| `OWNER` | ✅ | ❌ | Dashboard, tabel padat, panel geser — tidak ada padanannya di mobile |
| `WAREHOUSE_STAFF` | ✅ | ❌ | Sama; `apps/mobile` hanya memuat katalog + sinkron |
| `SALES_STAFF` | ❌ | ✅ | Alurnya offline-first; `apps/web` tidak punya navigasi untuk peran ini |

Kombinasi lain ditolak **403 `AUTH_PLATFORM_NOT_ALLOWED`** — bukan 401: kredensialnya
benar, dan mengulang login dari perangkat yang sama akan gagal lagi selamanya, jadi
klien tidak boleh menyuruh pengguna login ulang. Pemeriksaan dilakukan **sesudah**
kredensial diverifikasi; mendahulukannya akan membuat beda pesan error menjadi orakel
yang membocorkan role sebuah email.

> `platform` sebelumnya opsional dengan default `MOBILE`. Default itu dihapus bersamaan
> dengan aturan di atas: owner yang lupa mengirim field ini akan ditolak dengan pesan
> yang menyalahkan platform, padahal yang kurang cuma satu field. Sekarang hilangnya
> field menghasilkan `400 VALIDATION_FAILED` yang menyebut `platform`.
> Penegakannya di `RolePlatformPolicy` (snack-auth); mode mock menirukan lewat
> `isPlatformAllowedForRole` (`@anekasnack/constants`).

**Request:**
```json
{
  "email": "owner@anekasnack.com",
  "password": "password123",
  "platform": "WEB",
  "rememberMe": true
}
```

| Field | Required | Default | Catatan |
|---|---|---|---|
| `email` | Ya | — | |
| `password` | Ya | — | |
| `platform` | **Ya** | — | Enum `WEB` / `MOBILE`. Wajib sejak 11 Agu 2026; lihat aturan role × platform di atas |
| `rememberMe` | Tidak | `false` | Hanya relevan untuk WEB: `true` → cookie persisten (Max-Age = TTL refresh); `false` → session cookie (hilang saat browser ditutup) |

**Response 200 (MOBILE):**
```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR...",
    "refreshToken": "dGhpcy1pcy1hLXJlZnJlc2gtdG9rZW4=",
    "accessExpiresIn": 3600,
    "refreshExpiresIn": 2592000,
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "owner@anekasnack.com",
      "fullName": "Bapak Hasan",
      "phone": "+628123456789",
      "role": {
        "name": "OWNER",
        "permissions": ["outlet:approve", "receipt:void", "dashboard:view_owner", "..."]
      }
    }
  },
  "status": 200
}
```

**Response 200 (WEB):** header `Set-Cookie: asnack_sid=<sid>; HttpOnly; SameSite=Lax; Path=/`
(nama cookie `__Host-asnack_sid` bila HTTPS/secure; `Max-Age` hanya ada bila `rememberMe=true`).
Body TANPA field token (di-strip, `@JsonInclude(NON_NULL)`):
```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "owner@anekasnack.com",
      "fullName": "Bapak Hasan",
      "phone": "+628123456789",
      "role": {
        "name": "OWNER",
        "permissions": ["outlet:approve", "receipt:void", "dashboard:view_owner", "..."]
      }
    }
  },
  "status": 200
}
```

**Error 401** (konsisten dengan §16 — `errors.code` selalu diisi):
```json
{
  "success": false,
  "message": "Email atau password salah",
  "data": null,
  "errors": { "code": "AUTH_INVALID_CREDENTIALS" },
  "status": 401
}
```

### 2.2 POST `/auth/refresh` (MOBILE only)

**Request:**
```json
{ "refreshToken": "dGhpcy1pcy1hLXJlZnJlc2gtdG9rZW4=" }
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ...",
    "refreshToken": "newRefresh==",
    "accessExpiresIn": 3600,
    "refreshExpiresIn": 2592000
  }
}
```

Refresh token rotation: refresh token lama di-revoke, return refresh token baru.

Endpoint ini HANYA untuk klien MOBILE. Klien WEB tidak pernah memanggilnya —
saat access token sesi kadaluwarsa, server melakukan **transparent refresh**:
filter sesi merotasi pasangan token di server (single-flight lock, hanya satu
request yang merotasi) lalu memperbarui sesi Redis; request berjalan normal
tanpa 401. Bila refresh gagal (refresh token revoked/invalid), sesi dihapus,
cookie di-clear, dan request dijawab 401 `AUTH_TOKEN_INVALID` — web client
harus mengarahkan user ke halaman login.

**Error 401** (token tak dikenal / sudah dipakai / user nonaktif):
```json
{
  "success": false,
  "message": "Refresh token invalid atau sudah di-revoke",
  "errors": { "code": "AUTH_REFRESH_INVALID" },
  "status": 401
}
```

### 2.3 GET `/auth/me`

**Response 200:**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "owner@anekasnack.com",
    "fullName": "Bapak Hasan",
    "role": { "name": "OWNER", "permissions": ["..."] },
    "lastLoginAt": "2026-05-27T08:00:00"
  }
}
```

### 2.4 POST `/auth/logout`

**Header (MOBILE):** `Authorization: Bearer <access>`
**Cookie (WEB):** cookie sid ikut terkirim otomatis.
**Body kosong.**

**Response 200:** `{ "success": true, "message": "Logout berhasil" }`

Server: revoke SEMUA refresh token milik user (semua sessions). Untuk WEB,
sesi opaque di Redis ikut dihapus dan cookie sid di-clear (`Max-Age=0`).

### 2.5 JWT Spec & Penyimpanan Token

| Atribut | Nilai |
|---|---|
| Algorithm | HS256 |
| Access TTL | 1 jam |
| Refresh TTL | 30 hari |
| Refresh rotation | Ya, refresh lama revoked saat dipakai |
| Claims | `sub` (user id), `email`, `role`, `iat`, `exp` |

**Penyimpanan refresh token (amandemen 16 Jul 2026, menggantikan tabel
`refresh_tokens` DB_SCHEMA §3.1):** refresh token adalah string opaque acak
(48 byte → Base64URL), disimpan HANYA sebagai hash SHA-256 di Redis:

| Key Redis | Isi | TTL |
|---|---|---|
| `auth:refresh:{sha256}` | JSON `{userId, userAgent, ipAddress, createdAt}` | 30 hari |
| `auth:user-refresh:{userId}` | SET hash token aktif user (untuk logout revoke-all) | 30 hari |

Rotasi memakai GETDEL atomik — token yang sudah dipakai otomatis tidak bisa
dipakai ulang. Kadaluwarsa ditangani TTL Redis (tanpa cleanup job).

**Opaque session web:** login `platform=WEB` membuat sesi di Redis dan browser
hanya memegang session ID — JWT tidak pernah sampai ke browser.

| Item | Nilai |
|---|---|
| Cookie | `__Host-asnack_sid` (HTTPS) / `asnack_sid` (dev); HttpOnly, SameSite=Lax, Path=/ |
| Key Redis | `web:session:{sid}` → JSON `{userId, email, roleName, accessToken, refreshToken, rememberMe, ipAddress, userAgent, createdAt}` |
| TTL sesi | = Refresh TTL (30 hari) |
| Lock refresh | `web:session:lock:{sid}` (SET NX, single-flight transparent refresh) |
| Indeks per user | `web:user-sessions:{userId}` → SET sid aktif (dipakai cabut-semua saat password diganti/di-reset, §4.1) |
| sid | 32 byte SecureRandom → Base64URL tanpa padding (43 char) |

---

## 3. Idempotency

### 3.1 Behavior

Setiap request POST/PUT/PATCH/DELETE dari mobile **wajib** kirim header:
```
X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000
```

(UUID v4, generated di mobile per logical action.)

### 3.1a Id dokumen datang dari KLIEN (21 Agu 2026)

Sebagian endpoint create menerima **`id` di body** dan memakainya apa adanya sebagai primary
key — dimulai dari `POST /activities` (§7.1). Ini **berbeda dari idempotency** di atas dan
tidak menggantikannya: yang satu mencegah permintaan yang sama diproses dua kali, yang ini
menentukan **nama dokumen sebelum server melihatnya**.

**Sebabnya offline.** Seluruh dokumen di dalam sebuah kunjungan — quotation, checkout, swap,
foto susulan — menunjuk `activityId`. Selama id-nya baru ada setelah server menjawab, tak satu
pun dari mereka bisa diantrekan di lapangan tanpa sinyal: perangkat tidak punya apa pun untuk
ditunjuk. Sales yang bekerja di daerah tanpa sinyal karena itu hanya bisa check-in, lalu
berhenti.

Aturannya:

- `id` **opsional**. Pemanggil online boleh mengabaikannya; server yang membuatkan.
- Id yang **sudah terpakai** dibalas **409 `DUPLICATE_RESOURCE`**, tidak pernah ditimpa.
  Percobaan ulang yang wajar tidak akan sampai ke sini — ia membawa `X-Idempotency-Key` yang
  sama dan sudah dijawab dari cache; yang sampai ke sini adalah id yang benar-benar dipakai
  dua kali.
- Baris optimistic di perangkat memakai id yang SAMA, jadi jawaban server menimpanya apa
  adanya — tidak ada penautan `clientId` dan tidak ada pembersihan yang perlu dijalankan.

### 3.2 Server Behavior

1. Cek `idempotency_keys.key` di DB.
2. Jika **ada** (dan belum expired, TTL 24h):
   - Return cached response (`response_status` + `response_body`).
   - Jangan eksekusi business logic lagi.
3. Jika **tidak ada**:
   - Eksekusi business logic.
   - Simpan response (status + body) di `idempotency_keys` dengan `expires_at = NOW() + 24h`.
   - Return response.

### 3.3 Edge Cases

- Request body **berbeda** dengan key sama → server tetap return cached (idempotency = mengabaikan body baru). Optional: bisa di-extend dengan `request_hash` check, return 409 jika tidak match.
- Key UUID format invalid → 400 Bad Request.
- Key kosong di mutating request dari mobile → 400.

---

## 4. Master Data

### 4.1 Users

> **Amandemen 18 Juli 2026 (mengikuti implementasi FR-USERS):**
> "Owner only" ditegakkan lewat izin **`user:manage`** (ter-seed hanya untuk
> OWNER; bisa didelegasikan lewat data `role_permissions`), bukan cek nama role.

#### GET `/users` (Owner only — `user:manage`)
Query: `?page=0&size=20&role=SALES_STAFF&search=Budi`
- `role` = nama role persis (mis. `SALES_STAFF`); `search` = substring
  case-insensitive di `fullName` ATAU `email`. Keduanya opsional.
- Default sort `createdAt,desc`.

**Response 200:** `PageResponse<UserDto>`.

#### POST `/users` (Owner only — `user:manage`)
**Request:**
```json
{
  "email": "newsales@anekasnack.com",
  "password": "password123",
  "fullName": "Uda Joni",
  "phone": "+628111222333",
  "roleId": "..."
}
```

**Response 201:** `ApiResponse<UserDto>`.

**Error:** email duplikat → **409 `DUPLICATE_RESOURCE`**; `roleId` tak dikenal
→ **404 `RESOURCE_NOT_FOUND`**.

> **Amandemen 18 Juli 2026:** `users.email` UNIQUE **global termasuk baris
> soft-deleted** (DB_SCHEMA §3.1) — email bekas user yang sudah dihapus tetap
> ditolak 409 selamanya. Ini konsekuensi sadar dari desain constraint, bukan bug.

#### PUT `/users/{id}` (Owner only — `user:manage`)
**Request:** `{ "email", "fullName", "phone", "roleId", "isActive" }` — **tanpa
password** (password punya jalurnya sendiri, dua endpoint di bawah).

**Response 200:** `ApiResponse<UserDto>`. `roleId` tak dikenal → 404.

> **Amandemen 11 Agu 2026 — `email` bisa dikoreksi.** Sebelumnya email akun
> PERMANEN begitu dibuat, sehingga satu huruf salah ketik membuat akun itu
> selamanya salah — dan jalan pintas "hapus lalu buat ulang" juga buntu karena
> emailnya tetap terpakai (lihat amandemen 18 Juli di atas).
>
> Keunikannya diperiksa **dengan mengecualikan dirinya sendiri** dan **hanya bila
> alamatnya benar-benar berubah** (perbandingan case-insensitive, karena indeks
> uniknya `lower(email)`). Bentrok → **409 `DUPLICATE_RESOURCE`**, tetap menembus
> soft-delete.
>
> **Sesi TIDAK dicabut saat email berubah**: identitas sesi & JWT memakai `userId`
> (klaim `sub`), `email` hanya klaim tambahan yang tidak dipakai otorisasi, dan
> `/auth/me` membaca ulang dari DB sehingga layar langsung menampilkan email baru.
> Yang tertinggal hanya salinan `email` di `WebSessionData` + klaim JWT yang basi
> sampai token berikutnya. Yang berubah setelah ini: user login memakai email BARU.

#### POST `/users/{id}/reset-password` (Owner only — `user:manage`)
**Request:** `{ "newPassword" }` (min. 6 karakter, cerminan `POST /users`).

**Response 200** ber-envelope, `data: null`.

TIDAK meminta password lama — justru itu gunanya: owner memang tidak tahu password
stafnya. Guard penggantinya: **mereset akun sendiri ditolak 400 `VALIDATION_FAILED`**
(pakai `/auth/change-password`), sejalan dengan larangan self-delete/self-deactivate.

**Seluruh sesi web + refresh token milik user itu dicabut** — tanpa pengecualian.

#### POST `/auth/change-password` (siapa pun yang login, untuk DIRINYA sendiri)
**Request:** `{ "currentPassword", "newPassword" }` (min. 6 karakter).

**Response 200** ber-envelope, `data: null`.
`currentPassword` salah → **401 `AUTH_INVALID_CREDENTIALS`** (kode yang sama dengan
login gagal). Verifikasi ini wajib: tanpanya, sesi yang dicuri bisa mengganti password
dan mengunci pemilik aslinya keluar.

Sesi LAIN dicabut; **sesi yang sedang dipakai dipertahankan** dan diberi pasangan token
BARU (`web:session:<sid>` di-update) — tanpa langkah terakhir itu, refresh token yang
ikut di-revoke membuat sesinya mati diam-diam satu jam kemudian saat transparent
refresh gagal. Klien MOBILE tidak mengirim cookie sid → seluruh sesinya dicabut.

> Pencabutan per-user memakai indeks Redis **`web:user-sessions:{userId}`** (SET berisi
> sid) yang ditulis saat login — kunci sesi ter-index per sid saja, jadi tanpa indeks
> ini "cabut semua sesi milik userId" mustahil tanpa memindai Redis.

#### DELETE `/users/{id}` (Owner only — `user:manage`) → soft delete
**Response 200** ber-envelope (§16.1: 204 tidak dipakai).

> **Amandemen 18 Juli 2026 — guard diri sendiri:** user tidak boleh
> **menghapus** atau **menonaktifkan** (`isActive: false`) akunnya sendiri →
> **400 `VALIDATION_FAILED`**. Identitas diri diambil dari subject JWT.

### 4.2 Roles & Permissions

> **Amandemen 18 Juli 2026:** semua endpoint §4.2 (termasuk kedua GET)
> dijaga `user:manage` — data izin adalah bagian manajemen user, Owner only.

#### GET `/roles` (Owner only — `user:manage`)
**Response 200:** `data: [{ id, name, description, permissions: [{id, resource, action, description}] }]`
(`permissions[].id` disertakan agar frontend bisa menyusun `permissionIds`
untuk PUT di bawah.)

#### GET `/permissions` (Owner only — `user:manage`)
**Response 200:** list semua permission (read-only enum):
`data: [{ id, resource, action, description }]`, urut `resource, action`.

#### PUT `/roles/{id}/permissions` (Owner only — `user:manage`)
**Request:** `{ "permissionIds": ["uuid1", "uuid2", ...] }` (min. 1)
Replace mapping role-permission.

**Response 200:** `ApiResponse<RoleDto>` (role beserta daftar permission
barunya). `permissionIds` tak dikenal → 404, tidak ada yang diubah.

> Perubahan izin **langsung berlaku** (cache izin per-role di-evict saat
> replace) — tanpa menunggu TTL cache 15 menit maupun token baru.

### 4.3 Categories

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/categories` | `category:read` | Paginated |
| GET | `/categories/{id}` | `category:read` | |
| POST | `/categories` | `category:create` | |
| PUT | `/categories/{id}` | `category:update` | |
| DELETE | `/categories/{id}` | `category:delete` | Soft delete |

> **Izin dikoreksi 12 Agu 2026.** Mutasinya dulu menumpang `product:*` sementara kedua
> endpoint BACA-nya tidak dijaga sama sekali — satu-satunya master data dalam keadaan itu.
> Alasan pemisahannya sama persis dengan yang sudah membuat `price_code:*` berdiri
> sendiri: kategori memasok awalan kode SKU dan menentukan pengelompokan katalog, jadi
> siapa yang boleh mengubahnya adalah pertanyaan tersendiri — bukan akibat sampingan izin
> produk. Akses efektif tiap peran TIDAK berubah (V003 §9.11).

**Body Create:** `{ "name": "Keripik", "skuPrefix": "KRP", "description": "..." }`

`skuPrefix` **opsional** — bila kosong diturunkan dari nama kategori (3 huruf pertama,
bentrok diselesaikan dengan menambah angka). Unik antar kategori aktif: dua kategori
berawalan sama akan saling merebut nomor SKU yang sama. Ikut dikirim di response.

### 4.4 Products

#### GET `/products`
Query: `?page=0&size=20&categoryId=...&search=sanjai&isActive=true`

**Response 200:** `PageResponse<ProductDto>`:
```json
{
  "id": "...",
  "sku": "KSB-100G",
  "name": "Keripik Sanjai Balado 100g",
  "categoryId": "...",
  "categoryName": "Keripik",
  "basePrice": 12000,
  "unit": "pcs",
  "lowStockThreshold": 50,
  "isActive": true
}
```

#### POST `/products` (`product:create`)
**Request:**
```json
{
  "sku": "KSB-100G",
  "name": "Keripik Sanjai Balado 100g",
  "categoryId": "...",
  "basePrice": 12000,
  "unit": "pcs",
  "lowStockThreshold": 50,
  "description": "..."
}
```

**Response 201.**

#### PUT `/products/{id}` (`product:update`)
#### DELETE `/products/{id}` (`product:delete`) → soft delete

> Catatan: `sku` UNIQUE global di DB (termasuk baris ter-soft-delete) — SKU
> produk yang sudah dihapus tidak bisa dipakai ulang. Duplikat → 409
> `DUPLICATE_RESOURCE`.
>
> Cek duplikatnya memakai query **native** yang menembus `@SQLRestriction`, bukan derived
> query JPA — versi JPA membuat SKU produk ter-soft-delete lolos guard service lalu menabrak
> constraint DB, muncul sebagai 500 alih-alih 409 (diperbaiki 8 Agu 2026).

#### GET `/products/{id}` (`product:read`)
Detail satu produk. **Satu-satunya sumber `description`** — daftar tidak mengirimnya.

#### PATCH `/products/{id}/status` (`product:update`)
```json
{ "isActive": false }
```
Endpoint terpisah dari `PUT`, bukan field di `ProductRequest`: mengubah status adalah aksi
satu klik dari daftar, dan mengirim seluruh body produk untuk itu membuka peluang menimpa
harga atau ambang stok dengan nilai basi yang kebetulan masih ada di layar.

##### SKU otomatis
`sku` **opsional** pada `POST`. Kosong berarti "buatkan kodenya": service memakai
`categories.sku_prefix` lalu menomorinya `PREFIX-NNNN` (mis. `KRP-0019`).

- Nomor ditetapkan **saat simpan**, tidak dipesan saat form dibuka — form yang ditinggal
  akan meninggalkan lubang nomor, dan dua owner yang membuka form bersamaan memegang nomor
  yang sama sampai salah satunya gagal menyimpan.
- Nomor berikutnya dibaca dari `max` yang sudah ada (termasuk baris ter-soft-delete dan
  kode manual berpola sama) di bawah `pg_advisory_xact_lock` — bukan dari tabel counter,
  yang akan menyimpang begitu ada satu SKU manual mengikuti pola yang sama.
- Pada `PUT`, `sku` kosong berarti **pertahankan kode lama**, bukan minta nomor baru.

#### GET `/categories/{id}`
Melabeli filter kategori yang URL-nya hanya menyimpan id (dropdown mencari di server).

#### GET `/categories` — parameter `search`
`?search=krip` mencocokkan **nama ATAU awalan SKU**. Ditambahkan bersama dropdown
cari-di-server; tanpanya layar Produk harus menarik seluruh kategori ke browser.

### 4.5 Outlets

#### GET `/outlets`
Query: `?status=ACTIVE&search=Sumber&provinceId={uuid}&page=0&size=20`

> `provinceId`, bukan `province`. Provinsi menjadi master data (§4.8) sejak V001 —
> `outlets.province_id` FK, bukan lagi teks bebas. `search` hanya mencocokkan **nama**.

**Response 200:** `PageResponse<OutletDto>`:
```json
{
  "id": "...",
  "code": "OL-001",
  "name": "Toko Sumber Rejeki",
  "address": "Jl. Cut Nyak Dien No. 12",
  "city": "Banda Aceh",
  "provinceId": "c448252a-...",
  "provinceName": "Aceh",
  "contactPerson": "Bu Aisyah",
  "contactPhone": "+628333222111",
  "latitude": 5.5483,
  "longitude": 95.3238,
  "status": "ACTIVE",
  "createdAt": "2026-05-01T08:00:00",
  "approvedAt": "2026-05-01T09:00:00",
  "approvalNotes": "Verifikasi lapangan OK"
}
```

#### POST `/outlets` (`outlet:create`)
Sales bisa create dengan status default `PENDING_APPROVAL`. Owner create langsung `ACTIVE`.

**Request:**
```json
{
  "code": "OL-006",
  "name": "Toko Maju Jaya",
  "address": "Jl. Sudirman No. 5",
  "city": "Medan",
  "provinceId": "99ca1e94-...",
  "contactPerson": "Pak Ucok",
  "contactPhone": "+628111000222",
  "latitude": 3.5952,
  "longitude": 98.6722
}
```

**Response 201:** outlet baru dengan status sesuai role.

Validasi mengikuti DDL V001: `code` ≤20, `name` ≤200, `city` ≤100, `contactPerson` ≤100,
`contactPhone` ≤20; `latitude` ±90 dan `longitude` ±180 dengan maksimal 7 angka desimal
(`DECIMAL(10,7)`). `provinceId` wajib dan harus ada — id tak dikenal → 404
`RESOURCE_NOT_FOUND`, bukan 500 dari pelanggaran FK.

#### POST `/outlets/{id}/approve` (`outlet:approve`, Owner only)
**Body:** kosong atau `{ "notes": "..." }` — `notes` disimpan ke kolom
`approval_notes` dan muncul kembali sebagai `approvalNotes` di response outlet.
**Response 200:** outlet dengan status `ACTIVE`, `approvedAt` filled.
Outlet yang statusnya bukan `PENDING_APPROVAL` → 422 `OUTLET_NOT_PENDING`.

#### POST `/outlets/{id}/reject` (`outlet:approve`, Owner only) — **BELUM ADA**
Owner menolak outlet yang didaftarkan sales (mis. duplikat / data salah).
**Body:** `{ "notes": "alasan penolakan" }` — disimpan ke `approval_notes`.
**Response 200:** outlet dengan status `INACTIVE` (tak bisa bertransaksi).
Outlet yang statusnya bukan `PENDING_APPROVAL` → 422 `OUTLET_NOT_PENDING`.

> Masih rancangan: `OutletController` belum punya method ini, dan layar
> `/owner/outlets` sengaja tidak menampilkan tombol Tolak selama endpointnya belum ada.
> Bila dibuat, alasan penolakan WAJIB diisi — menolak tanpa alasan tak berguna bagi
> sales yang mendaftarkan.

#### GET `/outlets/pending-approval` (`outlet:approve`)
List outlet status `PENDING_APPROVAL` yang menunggu owner.

#### GET `/outlets/{id}` (`outlet:read`)
Satu outlet — sumber halaman detail `/owner/outlets/{id}`. Bentuknya sama persis dengan
satu elemen daftar (termasuk `provinceName`, `priceCodeId`, `priceCodeName`).

> **Baru 10 Agu 2026.** Sebelumnya endpoint ini memang tidak ada: daftar adalah
> satu-satunya jalan membaca outlet, dan itulah yang membuat halaman detail mustahil.

#### PUT `/outlets/{id}` (`outlet:update`)
#### DELETE `/outlets/{id}` (`outlet:delete`, Owner only) → soft delete

Ditolak **422 `OUTLET_HAS_OUTSTANDING_RECEIVABLE`** bila outlet masih punya invoice
`UNPAID`/`PARTIAL`. Piutangnya harus dilunasi lebih dulu.

Ditolak **422 `OUTLET_HAS_ACTIVE_TRIP`** bila outlet masih jadi perhentian trip
`PLANNED`/`IN_PROGRESS`. Tripnya harus ditutup lebih dulu. Piutang diperiksa **lebih
dulu** — uang mendahului jadwal.

> **Ditambahkan 14 Agu 2026, dan yang membuatnya perlu adalah layar piutang (UC-O-20).**
> Hapus outlet adalah SOFT delete: barisnya cuma ditandai `deleted_at` lalu disembunyikan
> `@SQLRestriction` dari setiap query berikutnya — sedangkan `sales.invoices` tidak ikut
> tersentuh. Akibatnya tagihannya tetap muncul di `/owner/receivables` sebagai baris yang
> `OutletClient` tak bisa lagi menerjemahkan namanya: pekerjaan penagihan yang tak bisa
> dikenali dari layar mana pun, dan uangnya nyata.
>
> Bentuknya mengikuti guard yang SUDAH ada, bukan mekanisme baru: `RouteServiceImpl.delete`
> menolak lewat `TripClient.existsActiveByRouteId` (`snack-master` → `snack-trip-client`).
> Guard ini pola yang sama dengan modul tujuan berbeda — `snack-master` →
> `snack-sales-client`. FK lintas modul memang sengaja dilepas (PDD §2.4.2), jadi kontrak
> client adalah satu-satunya jalur sah master mengetahui keadaan di schema `sales`.
>
> Hanya `UNPAID`/`PARTIAL` yang menahan. Invoice `PAID`/`VOID` adalah riwayat, dan menahan
> penghapusan selamanya hanya karena outlet pernah bertransaksi membuat outlet lama
> menumpuk tanpa cara membersihkannya — argumen yang sama persis dipakai `TripClient`
> untuk mengecualikan trip `CLOSED`.
>
> **Trip aktif kini IKUT menahan** (guard kedua, 15 Agu 2026). Blok ini sebelumnya
> menutup dengan "trip aktif sengaja TIDAK ikut menahan"; itu meninggalkan lubang yang
> nyata: outlet yang selalu bayar tunai punya piutang nol, jadi guard pertama
> meloloskannya — termasuk di tengah trip yang sedang berjalan. Karena hapusnya SOFT,
> perhentian di rute yang sedang disusuri sales lalu kehilangan namanya di tengah jalan
> (`OutletClient` tak bisa lagi menerjemahkan `outlet_id`-nya). Sisi RUTE sudah ditutup
> sejak `RouteServiceImpl.delete`; ini menutup sisi OUTLET, pintu kedua ke kerusakan yang
> sama.
>
> **Guard-nya dirakit di `snack-master`, bukan ditanyakan sebagai satu pertanyaan ke modul
> trip.** `trip.trips` menunjuk RUTE, bukan outlet — modul trip tidak menyimpan satu pun
> `outlet_id` — sehingga arah "trip, apakah outlet ini perhentianmu?" buntu tanpa trip
> lebih dulu bertanya balik ke master. Hubungan outlet→rute justru dimiliki master
> (`master.route_outlets`), jadi urutannya: master menerjemahkan outlet jadi daftar
> `route_id`, lalu bertanya SEKALI ke `TripClient.countActiveByRouteIds` — method yang
> sudah ada, dipakai ulang apa adanya supaya permukaan kontrak lintas modul tidak
> bertambah dan arti "aktif" (`PLANNED` + `IN_PROGRESS`) tetap satu dengan guard hapus
> rute. Daftar rute kosong berhenti di master, tanpa menyentuh modul trip sama sekali.
>
> **Rute ter-soft-delete disaring EKSPLISIT** (`ro.route.deletedAt is null`). `@SQLRestriction`
> terpasang di entity `Route`, bukan di `RouteOutlet`, jadi menyeberang lewat `ro.route`
> tetap mengembalikan rute yang sudah dihapus — dan sebuah outlet bisa tertahan oleh rute
> yang tak tampil di layar mana pun, yakni penolakan yang mustahil diselesaikan pengguna.

#### Termin pembayaran (`paymentTermDays`) — **BARU 21 Agu 2026** (D3)

`master.outlets` membawa `payment_term_days` (integer hari, NOT NULL, baku **60**). Setiap
invoice outlet ini MEWARISINYA sebagai `due_date` saat terbit — baik dari direct sale (§8.1)
maupun dari balance stock (§9.1). `0` sah dan berarti tunai: jatuh tempo pada hari yang sama.

Sebelum kolom ini ada, `due_date` tak punya asal-usul sama sekali dan selalu `null`, sehingga
sebaran umur piutang (§13.1a) mustahil menyatakan satu baris pun `OVERDUE`.

Di `POST`/`PUT /outlets` field-nya **opsional**, dan `null` berarti **BIARKAN** — bukan
"kosongkan", berbeda dari `priceCodeId` yang null-nya melepas penetapan. Kolomnya NOT NULL,
jadi tidak ada nilai yang bisa mewakili "tanpa termin".

### 4.6 Price Codes (Harga Outlet)

Harga ditetapkan per **golongan pelanggan**, bukan per toko. Sebuah *price code*
adalah daftar harga bernama (mis. `A · Harga Grosir`) berisi harga sebagian
produk; **outlet di-assign ke satu price code** lewat `outlets.price_code_id`
(§4.5, nullable).

Menggantikan `outlet_product_prices` (harga per pasangan outlet×produk) yang
memaksa owner menyalin angka yang sama ke puluhan outlet — menaikkan harga
grosir berarti menyunting setiap outlet satu per satu.

**Resolusi harga efektif** (`PriceClient.getEffectivePrice`, tanda tangan tidak
berubah):
1. outlet punya price code DAN produknya terdaftar → harga price code;
2. outlet punya price code tapi produknya **tidak** terdaftar → `products.base_price`
   (isi price code memang boleh sebagian — tanpa aturan ini setiap produk baru
   menciptakan pekerjaan di semua price code sekaligus);
3. outlet **tanpa** price code → `base_price` untuk seluruh produk.

Otorisasi memakai keluarga permission **`price_code:*`** (ter-seed §9.1),
SENGAJA bukan `product:*`. Pemicu aslinya: WAREHOUSE_STAFF dulu memegang
`product:create/update`, sehingga price code yang menumpang keluarga produk berarti staf
gudang bisa menaikkan harga jual.

> **Pemicu itu hilang 13 Agu 2026** — `product:create/update` dicabut dari warehouse
> (amandemen PRD FR-MD-02). Pemisahannya **tetap dipertahankan**: penetapan harga jual
> adalah wewenang yang berbeda jenis dari pengelolaan katalog, dan menggabungkannya
> kembali berarti setiap peran yang kelak diberi hak menyunting produk otomatis ikut bisa
> mengubah harga — persis kelas kesalahan yang baru saja dibersihkan.

V003 mengecualikan `price_code` dari aturan grant warehouse maupun sales — praktisnya
OWNER-only, termasuk GET.

#### GET `/price-codes` (`price_code:read`) — paginated
Query: `?search=` (cocok **kode ATAU nama**), `page`, `size`, `sort`.
**Response 200:** `PageResponse` dari
`{ id, code, name, description, isActive, itemCount, outletCount, createdAt }`.

`itemCount` (produk berharga khusus) dan `outletCount` (outlet yang memakainya)
dihitung backend dalam satu query agregat per halaman — daftar di layar hanya
memuat satu halaman, dan outlet yang memakai sebuah code tak pernah ikut dikirim.
`items` **tidak** ikut di daftar.

#### GET `/price-codes/items` (`price_code:read`)
Query: `?productId=...` (wajib). **Response 200: List polos**, bukan
`PageResponse` — sumber kartu "Harga per Price Code" di detail produk
(§4.4): produk ini muncul di price code mana saja, berapa.

Dipetakan **sebelum** `/{id}` agar `items` tidak lebih dulu diurai sebagai UUID.

#### GET `/price-codes/{id}` (`price_code:read`)
**Response 200:** seperti di atas **+ `items`**:
`[{ priceCodeId, priceCodeCode, priceCodeName, productId, productSku, productName, price }]`.

Identitas price code ikut dibawa di tiap item meski di sini ia mengulang
induknya: bentuk yang sama dipakai `/price-codes/items`, jadi klien punya satu
skema boundary, bukan dua yang mirip.

#### POST `/price-codes` (`price_code:create`) → 201
**Request:** `{ "code": "A", "name": "Harga Grosir", "description": "..." }`
`code` unik antar baris **aktif** (partial unique index `lower(code)`), maks 10
karakter, hanya huruf/angka/tanda hubung, disimpan huruf besar. Bentrok → 409
`DUPLICATE_RESOURCE`.

#### PUT `/price-codes/{id}` (`price_code:update`)
Body sama dengan POST. Hanya identitas — **isi harga punya endpointnya sendiri**,
supaya mengubah nama tidak pernah bisa menghapus harga.

#### PUT `/price-codes/{id}/items` (`price_code:update`) — **GANTI SELURUH ISI**
**Request:** `{ "items": [{ "productId": "...", "price": 9000 }, ...] }`
**Response 200:** detail lengkap setelah disimpan (bentuk `GET /price-codes/{id}`).

Produk yang **tidak ada** di payload dihapus itemnya — artinya kembali memakai
`base_price`. Sengaja replace-penuh, bukan upsert per baris: layar menyunting
beberapa harga sekaligus lalu menyimpan sekali, dan "hapus harga khusus" jadi
sekadar mengosongkan isian tanpa endpoint delete tersendiri.

`items` boleh **kosong** (= price code ini tidak lagi mengubah harga apa pun).
`price` wajib integer Rupiah ≥ 0; nol sah (barang promo). Produk ganda dalam satu
payload → 400 `VALIDATION_FAILED`; produk tak dikenal → 404.

#### DELETE `/price-codes/{id}` (`price_code:delete`) → soft delete
**DITOLAK 400 `VALIDATION_FAILED`** bila masih dipakai outlet
(`"Price code masih dipakai outlet, pindahkan outletnya dulu"`) — 400, bukan 409:
ini bukan bentrok identitas melainkan urutan kerja yang belum dipenuhi (pola yang
sama dengan §4.3 hapus kategori). Isi price code ikut dibuang.

> **Impor CSV harga (FR-PRICE-02) DITUNDA.** Endpoint bulk lama
> (`POST /outlet-product-prices/bulk`) dihapus bersama modelnya.

### 4.7 Routes

Otorisasi memakai keluarga permission `route:*` (ter-seed §9.1) agar delegasi
ke role lain cukup lewat data. Semua role mendapat `route:read` dari seed;
mutasi hanya OWNER.

**`RouteResponse`:** `{ id, name, description, isActive, outletCount, tripCount, outlets[] }`

`outletCount` dan `tripCount` adalah **agregat backend**, bukan sesuatu yang boleh
diturunkan layar dari `outlets.length`: daftar di klien hanya memuat satu halaman, dan
jumlah trip bahkan tidak ada di payload ini sama sekali — ia milik modul trip dan
dirakit lewat `TripClient` (FK `trip.trips.route_id` → `master.routes` sengaja dilepas,
PDD §2.4.2). Dihitung **satu query `group by` per halaman**, bukan satu per baris.

`tripCount` menghitung trip **AKTIF** saja (`PLANNED` + `IN_PROGRESS`) — himpunan yang
persis sama dengan yang ditolak guard `DELETE`. Kalau keduanya berbeda, baris yang di
layar bertulis "belum dipakai" bisa gagal dihapus tanpa alasan yang terbaca.

#### GET `/routes` (`route:read`) — paginated, tiap route memuat susunan outlet berurutan
Query:
- `?outletId=...` (opsional) menyaring ke rute yang **memuat** outlet itu — sumber kartu
  "Masuk rute" pada halaman detail outlet (§4.5).
- `?search=...` (opsional) menyaring berdasarkan **nama** rute — sumber kotak cari di
  daftar Rute. Diabaikan bila `outletId` dipakai: jalur itu menjawab pertanyaan yang
  berbeda, dan menerima parameter yang tak dipakai hanya membuat pemanggil mengira
  filternya bekerja.

Keduanya disaring di SERVER, bukan dengan menarik seluruh rute lalu memfilter di klien:
daftar di klien hanya memuat satu halaman, sehingga rute yang dicari bisa saja tidak ikut
termuat — untuk `outletId` kartunya diam-diam berbunyi "tidak masuk rute", untuk `search`
hasilnya terbaca "tidak ada rute".

#### GET `/routes/{id}` (`route:read`) — satu rute + SELURUH susunannya
Sumber halaman penyusun urutan kunjungan (`/owner/routes/{id}`). Ada sejak 10 Agu 2026;
sebelumnya daftar adalah satu-satunya jalan membaca rute — padanannya sudah lebih dulu
ada di `OutletController` dan `PriceCodeController`.

#### POST `/routes` (`route:create`) → 201
**Request:** `{ "name": "Rute Aceh", "description": "...", "outletIds": ["...", "..."] }`
`outletIds` opsional, hanya dipakai saat create — `sequenceOrder` berjalan 1..n
sesuai urutan kirim.

Nama **unik** antar rute aktif (case-insensitive, partial unique index
`uq_routes_name_active` di V005). Bentrok → **409 `DUPLICATE_RESOURCE`**; tanpa ini dua
"Rute Aceh" bisa hidup berdampingan dan owner tak punya cara membedakannya di dropdown
mana pun.

#### PUT `/routes/{id}` (`route:update`) — edit nama / deskripsi
Aturan nama unik yang sama berlaku (kecuali terhadap dirinya sendiri).

#### DELETE `/routes/{id}` (`route:delete`) → soft delete
**Ditolak 400 `VALIDATION_FAILED` bila masih dipakai trip berjalan** — "Rute masih
dipakai trip berjalan, tutup dulu tripnya". 400, bukan 409: ini bukan bentrok identitas
melainkan urutan kerja yang belum dipenuhi (pola `CategoryServiceImpl.delete` dan
`PriceCodeServiceImpl.delete`). Tak ada FK yang menahannya, jadi penolakannya memang
harus datang dari service.

#### POST `/routes/{id}/outlets` (`route:update`) — assign outlets ke route dengan urutan
**Request:** `{ "outlets": [{ "outletId": "...", "sequenceOrder": 1 }, ...] }`
Semantik **replace**: seluruh susunan lama diganti isi request (idempotent).

Daftar **KOSONG diterima** (200) dan berarti "keluarkan seluruh outlet dari rute ini" —
alasan yang sama dengan `PriceCodeItemRequest.items` yang juga sengaja tanpa `@NotEmpty`.
Yang tetap 400: field `outlets` yang **hilang** (body salah bentuk, beda dari `[]` yang
merupakan perintah) dan `outletId` yang dikirim dua kali.

Layar mengirim `sequenceOrder` yang **dihitung ulang 1..n dari urutan tampilan**, bukan
angka lama: urutan bolong (1, 2, 4) membuat kartu "Masuk rute" di §4.5 berbunyi
"urutan ke-4 dari 3".

#### ~~POST `/routes/{id}/assign-sales`~~ — DITIADAKAN
Relasi route↔sales bukan milik master data: sales ditetapkan saat trip dibuat
(§6.1 — `trips.route_id` + `trips.sales_user_id`); tidak ada tabel
`route_sales`.

---

### 4.8 Provinces

Data referensi baca-saja, di-seed V002 (38 provinsi, kode BPS). Ada sejak
`outlets.province` berhenti menjadi teks bebas: filter daftar outlet membandingkan
provinsi PERSIS, sehingga satu huruf beda pada input sales menghasilkan daftar kosong
yang terbaca sebagai "tidak ada outlet".

#### GET `/provinces` (`isAuthenticated`)
Query: `?search=sum&page=0&size=6`
**Response 200:** `PageResponse<{ id, code, name }>` — hanya provinsi aktif, **urut nama**
secara default (`@PageableDefault(sort = "name")`).

Dijaga sekadar "sudah login", bukan `outlet:read`: daftar provinsi tidak mengungkap apa
pun tentang outlet, dan mengikatnya ke izin outlet akan mengunci layar lain yang nanti
memerlukannya (rute, alamat pelanggan) di balik izin yang salah.

Paginated + `search` meski isinya hanya 38 baris karena SEMUA dropdown memakai mekanisme
yang sama — 6 baris terlihat, sisanya dicari di server. Provinsi kebetulan muat satu
halaman; outlet nanti tidak, dan komponen kliennya tidak perlu tahu bedanya.

#### GET `/provinces/{id}` (`isAuthenticated`)
Melabeli filter yang URL-nya hanya menyimpan id. TIDAK menyaring `is_active`: provinsi
yang sudah dinonaktifkan masih menempel pada outlet lama, dan menolak melabelinya akan
menampilkan UUID mentah di layar.

## 5. Stock & Production

Beberapa catatan tentang modul stok ini. Modul §5 adalah wilayah kerja gudang dan owner: gudang yang mengelola produksi, pergerakan, opname, dan pemantauan stok menipis, sedangkan sales tidak menyentuhnya. Semua endpoint GET di §5 dijaga izin `stock:view` (dimiliki owner dan gudang), sehingga sales yang mengaksesnya mendapat 403 — ini memang disengaja.

Semua perubahan saldo stok hanya lewat satu pintu, yaitu `StockMovement` (buku besar yang hanya bertambah). Produksi, opname, pergerakan manual, dan nanti van loading, penjualan, FOC, serta retur semuanya lewat sana. Saat stok keluar, saldonya dikunci lebih dulu, dan bila tidak cukup akan menolak dengan `422 STOCK_INSUFFICIENT`.

Opname van di akhir trip dikerjakan gudang saat van kembali (lewat `POST /stock/opnames` dengan lokasi van dan trip terkait), bukan oleh sales. Kebutuhan sales untuk melihat sisa stok vannya sendiri dibuat sebagai layar tersendiri di modul trip (§6), bukan di §5.

### 5.1 Production Batches

#### POST `/production-batches` (`production_batch:create`)

> **Izin dikoreksi 12 Agu 2026.** Dulu `stock:movement`, yang juga membuka mutasi manual
> tanpa dokumen. Batch produksi menerbitkan dokumennya sendiri
> (`stock.production_batches` ber-`doc_no`), jadi ia layak keluarga sendiri (V003 §9.11).
**Headers:** `X-Idempotency-Key: <uuid>`

**Request:**
```json
{
  "productId": "...",
  "qty": 200,
  "batchCode": "B-2026-052701",
  "productionDate": "2026-05-27",
  "expiryDate": "2026-11-27",
  "warehouseLocationId": "...",
  "notes": "Batch pagi"
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "id": "...",
    "docNo": "PB-0526-000001",
    "productId": "...",
    "qty": 200,
    "batchCode": "B-2026-052701",
    "productionDate": "2026-05-27",
    "createdAt": "2026-05-27T08:30:00"
  }
}
```

**Side effect**: stock movement IN ke warehouse location dengan condition GOOD.

#### GET `/production-batches` (`stock:view`)
Query: `?productId=...&dateFrom=2026-05-01&dateTo=2026-05-31`, paginated.

### 5.2 Stock Movements

#### POST `/stock/movements` (`stock:movement`)
Untuk movement manual / transfer / adjustment. **Response 200** (movement manual
bukan dokumen ber-`docNo`; mutasi saldo lewat `StockMovementService`). Transfer
mengurangi `fromLocation` & menambah `toLocation` (atomik, satu transaksi);
`fromLocation`/`toLocation` boleh salah satu null (IN/OUT). Stok kurang → 422.

**Request:**
```json
{
  "productId": "...",
  "fromLocationId": "...",
  "toLocationId": "...",
  "qty": 10,
  "condition": "GOOD",
  "movementType": "TRANSFER",
  "refType": "MANUAL",
  "notes": "Transfer manual antar lokasi"
}
```

#### GET `/stock/movements` (`stock:view`)
Query: `?productId=...&locationId=...&refType=...&dateFrom=...&dateTo=...&page=0`.
`locationId` cocok bila lokasi asal ATAU tujuan sama; `dateFrom`/`dateTo` pada `created_at`.

### 5.3 Stock Balances

#### GET `/stock/balances` (`stock:view`)
Query: `?locationId=...&productId=...&condition=GOOD&page=0`. `productName` diisi
batch dari `ProductClient` (anti N+1); `locationName`/`locationType` hasil join.

**Response 200:** `PageResponse`:
```json
{
  "productId": "...",
  "productName": "Keripik Sanjai Balado 100g",
  "locationId": "...",
  "locationName": "Gudang Utama",
  "locationType": "WAREHOUSE",
  "condition": "GOOD",
  "qty": 1250,
  "lastMovementAt": "2026-05-27T10:00:00"
}
```

#### GET `/stock/balances/low-stock` (`stock:view`)
Return produk dengan total qty GOOD di lokasi WAREHOUSE < `low_stock_threshold`
(ambang dari `ProductClient`). Alat restock gudang (Warehouse/Owner).

#### GET `/stock/balances/summary?productId=` (`stock:view`)
Ringkasan satu produk lintas lokasi.

```json
{ "productId": "...", "sellableQty": 12, "spoiledQty": 3, "locationCount": 2 }
```

`sellableQty` = `GOOD` + `OBBF`. **OBBF ikut dihitung** — ia sudah lewat best-before tetapi
belum kedaluwarsa, masih layak konsumsi dan hanya perlu diprioritaskan (PRD §206);
mengeluarkannya membuat owner memproduksi ulang barang yang masih ada di gudang.

Ada supaya layar tidak menjumlahkan sendiri baris `/stock/balances` — penjumlahan di klien
mudah menyimpang begitu satu layar lupa mengecualikan `SPOILED`, dan conventions.md §1
memang menuntut angka agregat datang dari backend. Produk tanpa satu pun baris saldo
mengembalikan nol di semua kolom, bukan 404.

### 5.5 GET `/stock/locations` (`stock:view`) — **TERSEDIA** (12 Agu 2026)

Query: `?type=WAREHOUSE|VAN|CARGO_IN_TRANSIT|CARGO_TITIP&isActive=true` — keduanya opsional.

**Daftar polos, bukan `PageResponse`** (pola `/stock/balances/low-stock`): instalasi ini punya
satu gudang dan beberapa van, dan memaksakan paginasi untuk dua baris hanya memaksa setiap
pemanggil membongkar amplop demi mengisi satu dropdown. Terurut nama supaya susunannya tidak
berubah tiap kali dimuat.

```json
[ { "id":"...", "type":"VAN", "name":"Van Sales A", "ownerUserId":"...", "isActive":true } ]
```

`ownerUserId` hanya terisi bila `type=VAN`. `metadata` sengaja TIDAK ikut — isinya JSON bebas
milik modul stok (keterangan tempat titip), dan layar yang menampilkannya akan mulai
bergantung pada bentuk yang sengaja dibiarkan bebas.

> **Kenapa ada.** `POST /trips` mewajibkan `vanLocationId`, sementara sebelum ini tidak satu
> pun endpoint pernah memajang daftar lokasi — form "Buat trip" secara harfiah tidak bisa
> diselesaikan. `stock:view`, bukan `stock:movement`: membaca daftar van bukan kemampuan
> mengubah stok, dan sales memang memilikinya.

**Seed** menyediakan tiga lokasi: satu `WAREHOUSE`, satu `VAN`, dan satu `CARGO_IN_TRANSIT`
(V008). Lokasi `CARGO_TITIP` TIDAK di-seed — ia lahir on-demand dari `POST /stock/titips`.

### 5.4 Stock Opname

#### POST `/stock/opnames` (`stock:opname`)
**Request:**
```json
{
  "locationId": "...",
  "opnameDate": "2026-05-27",
  "tripId": null,
  "notes": "Opname bulanan Mei",
  "items": [
    { "productId": "...", "condition": "GOOD", "actualQty": 1200 },
    { "productId": "...", "condition": "OBBF", "actualQty": 30 },
    { "productId": "...", "condition": "SPOILED", "actualQty": 5 }
  ]
}
```

**Response 201:**
```json
{
  "id": "...",
  "docNo": "OP-0526-000001",
  "items": [
    { "productId":"...", "condition":"GOOD", "systemQty":1250, "actualQty":1200, "discrepancy":-50 }
  ],
  "status": "COMPLETED"
}
```

**Side effect**: untuk setiap item dengan discrepancy ≠ 0, generate stock movement ADJUSTMENT.

#### GET `/stock/opnames` (`stock:view`)
Paginated. Tiap opname menyertakan `items` (systemQty, actualQty, discrepancy).

---

## 6. Trip & Cargo

> **Seluruh bagian ini TERSEDIA sejak 12 Agu 2026.** Enam koreksi yang ikut dilakukan saat
> mengimplementasikannya, supaya dokumen dan kode tidak berselisih:
>
> 1. **`sourceLocationId` WAJIB** di `POST /trips/{id}/van-loadings` dan `POST /cargo/shipments`.
>    Dulu tidak disebutkan sama sekali, seolah gudang asalnya bisa ditebak. Instalasi ini
>    kebetulan punya satu gudang — menebak dari fakta itu berarti dokumennya diam-diam salah
>    lokasi begitu gudang kedua dibuka.
> 2. **`createdTz` WAJIB** di van-loading, cargo pickup, top-up, titip, dan titip-pickup —
>    keempat tabelnya kini punya kolom `created_tz` (V009). Movement yang lahir dari dokumen
>    ini MEWARISI zonanya; pengambilan cargo mewarisi zona LOKET, bukan zona pengiriman.
> 3. **`POST /cargo/shipments/{id}/pickup` tidak lagi menerima `titipItems`.** Bila van penuh,
>    sisanya dititipkan lewat `POST /stock/titips` yang berdiri sendiri. Satu endpoint yang
>    menerbitkan dua dokumen berbeda jenis membuat titip yang lahir di sana tak bisa dibatalkan
>    tanpa membatalkan pengambilannya.
> 4. **`POST /stock/titip-pickups` berbentuk `{titipId, items:[{titipItemId, qty}]}`** — per
>    BARIS, bukan per produk: satu produk bisa dititipkan dalam beberapa kemasan.
> 5. **Guard tutup trip menghitung SEMUA kondisi** (GOOD+OBBF+SPOILED), bukan hanya yang layak
>    jual. Van bersisa barang rusak tidak boleh lolos ditutup — saldonya akan menggantung di
>    lokasi milik trip yang sudah selesai.
> 6. **Komponen refund dibuang dari rekonsiliasi setoran.** Rumusnya kini
>    `seharusnya_setor = Σ tunai − Σ expense`; refund dikeluarkan dari cakupan MVP
>    (keputusan 12 Agu 2026, retur diselesaikan lewat swap). §11 dibiarkan apa adanya —
>    tidak ada kode yang membacanya.

Bagian trip dan cargo menampung sejumlah perubahan dari pendalaman alur bisnis (Juli 2026). Endpoint barunya ada di beberapa tempat: permintaan top-up (§6.3), titip barang (§6.4), swap (§11.5), penolakan outlet (§4.5), serta bentuk packing list pada van loading dan cargo.

Stok van dikosongkan setiap trip. Van loading mengisi dari nol, dan saat trip ditutup gudang menghitung opname van, mengembalikan barang yang masih layak ke gudang, lalu mencatat barang rusak sebagai kerugian sampai van kosong. Opname van dilakukan gudang lewat `POST /stock/opnames` (dengan lokasi van dan trip terkait), bukan sales. Penutupan trip lewat `POST /trips/{id}/close` mencatat pencocokan setoran: sistem menghitung angka yang seharusnya disetor (tunai penjualan dikurangi biaya), lalu owner mencocokkannya.

Dokumen bulk — van loading, cargo, dan titip — memakai packing list. Tiap baris `items[]` mewakili satu kemasan berisi `{packageLabel, packageType, productId, condition, qty, weightKg}`, dan boleh ada beberapa baris untuk produk yang sama. Header cargo punya `totalWeightKg`. Untuk stok, jumlahnya digabung ke satuan pcs; penjualan, FOC, opname, dan pengambilan titip juga dalam pcs.

Titip barang (parkir stok, berbeda dari konsinyasi) dilakukan lewat `POST /stock/titips` — barang keluar dari van ke lokasi titip yang dibuat sesuai kebutuhan — dan diambil kembali lewat `POST /stock/titip-pickups`, boleh sebagian. Titip yang belum diambil tetap tercatat walau trip sudah ditutup. Ini menggantikan mekanisme cargo-titip yang lama.

Permintaan top-up lewat `POST /topup-requests`: sales mengajukan, gudang mendapat notifikasi, lalu memenuhinya lewat `POST /cargo/shipments`. Statusnya bisa terpenuhi penuh, sebagian, atau ditolak.

Swap (tukar barang atas penjualan langsung) lewat `POST /swaps` dengan foto wajib. Tiap item menghasilkan sepasang pergerakan stok: barang rusak masuk van, barang bagus keluar. Uang tidak berubah dan invoice asalnya tetap.

Beberapa hal lain. Konsinyasi dihitung pada trip berikutnya, jadi quotation yang masih menunggu bisa melintasi batas trip. Pembayaran (`POST /receipts`) punya DUA pintu sejak 24 Agu 2026 (J12): ia langkah ke-5 DI DALAM kunjungan, dan sekaligus menu tersendiri di luar kunjungan untuk menyapu piutang lama — yang lewat pintu kedua lahir tanpa `activityId`. Urutan kegiatan di outlet ada ENAM langkah: check-in, balance stock, stock in slip, swap, pembayaran, lalu checkout (FOC dan catatan). Urutannya bukan selera — barang dibereskan lebih dulu, uang ditagih belakangan; menagih sebelum swap berarti menghitung uang atas keadaan barang yang masih akan berubah di langkah berikutnya. Untuk kasus khusus: invoice hanya bisa dibatalkan lewat pembatalan kunjungan; penolakan outlet lewat `POST /outlets/{id}/reject`; cargo tidak lagi punya status "tiba" tersendiri; kunjungan tidak lagi punya status "sedang berjalan"; dan refund **dicabut seluruhnya** 14 Agu 2026 (§11) sehingga tak ada jalur uang keluar di lapangan sama sekali.

### 6.1 Trips

#### POST `/trips` (`trip:create`)
**Request:**
```json
{
  "routeId": "...",
  "salesUserId": "...",
  "vanLocationId": "...",
  "plannedStartDate": "2026-05-28",
  "plannedEndDate": "2026-06-10",
  "notes": "Trip Aceh Mei"
}
```

**Response 201:**
```json
{
  "id": "...",
  "routeId": "...",
  "salesUserId": "...",
  "status": "PLANNED",
  "plannedStartDate": "2026-05-28"
}
```

#### GET `/trips` (`trip:read`)
Query: `?salesUserId=...&status=IN_PROGRESS&page=0`

> **Izin dikoreksi 12 Agu 2026.** Dulu `trip:create`, dengan alasan "yang boleh membuat
> trip adalah yang boleh melihat daftarnya". Alasan itu gugur begitu layar gudang digarap:
> **muat van adalah pekerjaan gudang** dan gudang harus bisa MEMILIH trip mana yang
> dimuat — sementara membuat trip tetap wewenang Owner. Selama keduanya satu izin, staf
> gudang tidak punya satu pun cara sah membaca daftar trip. `trip:read` diberikan ke
> OWNER + WAREHOUSE_STAFF saja (V003 §9.11), TIDAK ke sales: endpoint ini tak menyaring
> per-pemilik.

#### GET `/trips/{id}` (`trip:read`)
Detail trip + ringkasan (total sales, total expense, dst.).

#### GET `/trips/current` (`trip:read_own`) — pintu masuk aplikasi sales
Trip yang sedang dijalani **pemanggil**. Tanpa parameter apa pun.

Membalas trip `IN_PROGRESS` milik pemanggil; bila tak ada, trip `PLANNED` dengan
`plannedStartDate` TERDEKAT (tie-break `id`, supaya jawabannya tidak berganti-ganti antar
permintaan). Bila tak ada keduanya → **`200` dengan `data: null`**, bukan 404: antar-trip
adalah keadaan normal setiap pergantian trip, dan menjadikannya kesalahan memaksa klien
memperlakukan hari biasa sebagai kegagalan.

Bentuk `data` = `TripResponse` yang sama dengan `GET /trips` — **tanpa `summary`**.

> **Kenapa endpoint & izin TERSENDIRI (13 Agu 2026).** V003 §9.11 menolak memberikan
> `trip:read` kepada sales dengan dua alasan yang masih berlaku persis: `GET /trips` tidak
> menyaring per-pemilik, dan `GET /trips/{id}` membawa `summary` berisi kas & piutang
> SELURUH trip. Endpoint ini menutup keduanya lewat BENTUK, bukan tambalan — `salesUserId`
> diambil dari token dan tidak pernah dari parameter, sehingga sales secara konstruksi
> mustahil menanyakan trip orang lain; dan `TripResponse` memang tak punya `summary`.
> Tanpa endpoint ini mobile tidak punya satu pun cara sah mengetahui trip mana yang sedang
> dijalaninya, padahal SELURUH mutasi lapangan membawa `tripId`.
>
> Action izinnya `read_own`, BUKAN `read`: aturan seed V003 menyapu
> `p.action IN (…, 'read')` untuk gudang & sales, jadi izin ber-action `read` yang
> ditambahkan di sana akan ikut terbagi ke gudang secara diam-diam.
>
> Namanya `current`, bukan `active`: `TripClient` sudah memakai kata "aktif" untuk dua arti
> berbeda di modul ini (`PLANNED`+`IN_PROGRESS` pada guard hapus rute, `IN_PROGRESS` saja
> pada KPI dashboard), dan menumpang kata yang sama untuk arti ketiga adalah jebakan bagi
> pembaca berikutnya.

#### POST `/trips/{id}/van-loadings` (Warehouse, `van_loading:create`)

> **Izin dikoreksi 12 Agu 2026.** Dulu `stock:movement` — izin yang JUGA membuka
> `POST /stock/movements`, yaitu mutasi manual tanpa dokumen (`docNo` & `refId` null).
> Selama keduanya satu izin, "boleh memuat van" diam-diam berarti "boleh mengarang saldo
> stok tanpa jejak yang bisa dilacak balik". Muat van menerbitkan dokumennya sendiri
> (`trip.trip_van_loadings`), jadi ia layak keluarga sendiri — sejajar `cargo:create` dan
> `titip:create` (V003 §9.11).
**Request** — `items[]` berupa packing list per kardus/plastik; qty dalam pcs, hanya barang GOOD,
boleh beberapa baris untuk produk yang sama (isi kardus bisa berbeda-beda):
```json
{
  "loadedAt": "2026-05-27T18:00:00",
  "items": [
    { "packageLabel":"Kardus A", "packageType":"KARDUS", "productId":"...", "qty":100, "condition":"GOOD", "weightKg":12.5 },
    { "packageLabel":"Kardus B", "packageType":"KARDUS", "productId":"...", "qty":78, "condition":"GOOD", "weightKg":9.8 },
    { "packageType":"PLASTIK", "productId":"...", "qty":50, "condition":"GOOD" }
  ],
  "notes": "Van loading H-1 trip Aceh"
}
```
`packageType` ∈ `KARDUS|PLASTIK|LOOSE`; `packageLabel`/`weightKg` opsional.

**Response 201:** loading + stock movement `TRANSFER` **diagregasi per (produk, kondisi)** (mis. 178 pcs sanjai
dari 2 kardus) OUT warehouse, IN van. Trip status → `IN_PROGRESS`. Stok kurang di gudang → 422 STOCK_INSUFFICIENT.

#### GET `/trips/{id}/van-loadings` (`van_loading:read`)

> **Ditambahkan 13 Agu 2026.** Sebelumnya isi van tidak bisa dibaca dari mana pun: yang ada
> hanya `GET /stock/balances?locationId=`, dan saldo stok menjawab pertanyaan yang BERBEDA —
> movement diagregasi per (produk, kondisi), sehingga "178 pcs sanjai" tak lagi menyebutkan
> Kardus A dan Kardus B. Label kemasan itulah yang dicocokkan orang terhadap barang fisik.
>
> **Izinnya keluarga sendiri, bukan `trip:read`** (V003 §9.11): satu izin menjaga dua sumber
> daya membuat hak membaca packing list mustahil dicabut tanpa mencabut hak membaca daftar
> trip. Diberikan ke OWNER + WAREHOUSE_STAFF; sales cukup `stock:view` untuk sisa muatan.

Riwayat muat sebuah trip, **terbaru dulu**, tanpa halaman — satu trip hanya punya
segelintir dokumen (muat awal + susulan).

**Response 200:** array `VanLoadingResponse` (bentuk sama dengan response POST).

> **`sourceLocationId` selalu `null` di sini.** Gudang asal tidak disimpan di
> `trip.trip_van_loadings`; ia hanya hidup di movement yang lahir dari dokumen ini.
> Menebaknya dari "gudang satu-satunya" akan membuat riwayat diam-diam salah lokasi begitu
> gudang kedua dibuka — mengaku tidak tahu lebih jujur. Klien karena itu tidak boleh
> memajangnya.

#### POST `/trips/{id}/close` (`trip:close`, Owner)
**Headers:** `X-Idempotency-Key`

> **Prasyarat (dua langkah):** SEBELUM close, **Warehouse** sudah: (1) opname van via `POST /stock/opnames`
> (`locationId`=van, `tripId`), (2) transfer barang layak van→gudang + write-off rusak hingga **van=0** (via
> `POST /stock/movements`). `close` = langkah **Owner**: verifikasi setoran & finalisasi. TIDAK lagi menerima
> `opnameItems[]` (opname terpisah).

**Request:**
```json
{
  "cashDeposited": 12500000,
  "notes": "Setoran terverifikasi"
}
```
Sistem menghitung `seharusnya_setor = Σ tunai penjualan − Σ expense` (komponen refund dicabut 14 Agu 2026, §11); owner mencocokkan dengan
`cashDeposited` fisik.

**Response 200:**
```json
{
  "id": "...",
  "docNo": "TR-0626-000001",
  "tripId": "...",
  "totalSales": 28500000,
  "totalCashCollected": 14000000,
  "totalTransferCollected": 4000000,
  "totalOutstandingReceivable": 10500000,
  "totalExpense": 1500000,
  "cashDeposited": 12500000,
  "closedAt": "2026-06-11T08:00:00"
}
```

**Side effect**: trip status → `CLOSED`, `trip_closures` (`TR-...`) terisi. (Opname van + write-off + van=0
sudah dilakukan Warehouse sebelum close — lihat prasyarat.)

### 6.2 Cargo Shipments

Cargo dibuat on-demand atas **Permintaan Top-up** sales (lihat §6.3).

#### POST `/cargo/shipments` (Warehouse, `cargo:create`)
**Request** — `items[]` berupa packing list per kardus/plastik; `totalWeightKg` dipakai untuk tarif ekspedisi:
```json
{
  "tripId": "...",
  "topupRequestId": "...",
  "expedition": "Indah Cargo",
  "trackingNo": "IC-12345",
  "destinationCity": "Sidempuan",
  "destinationLoket": "Loket Indah Cargo Sidempuan, Jl. Merdeka",
  "estimatedArrivalAt": "2026-05-30T12:00:00",
  "totalWeightKg": 45.5,
  "items": [
    { "packageLabel":"Kardus 1", "packageType":"KARDUS", "productId":"...", "qty":50, "condition":"GOOD", "weightKg":6.2 }
  ]
}
```

**Response 201:** `{ "id":"...", "docNo":"CG-0526-000001", "status":"IN_TRANSIT" }`

**Side effect**: stock movement OUT warehouse, IN `CARGO_IN_TRANSIT` (agregat pcs). Bila `topupRequestId` diisi
→ request → `FULFILLED`/`PARTIALLY_FULFILLED`.

#### POST `/cargo/shipments/{id}/pickup` (Sales, `cargo:pickup`)
Sales mengambil cargo saat tiba di loket. **Tanpa status `ARRIVED`** (dibuang 19 Jul) — langsung `IN_TRANSIT` →
`PICKED_UP`. Bila van penuh, sisa **dititipkan lewat `POST /stock/titips`** (§6.4, source=CARGO_IN_TRANSIT).
```json
{
  "pickedAt": "2026-05-30T14:00:00",
  "notes": "Diambil di loket Sidempuan",
  "receivedItems": [
    { "productId":"...", "qty":50, "condition":"GOOD" }
  ]
}
```

**Response 200:** detail pickup.
**Side effect**: stock movement OUT `CARGO_IN_TRANSIT`, IN van (receivedItems). Shipment → `PICKED_UP`.

#### GET `/cargo/shipments` (`cargo:read` **atau** `cargo:read_own`)
Query: `?tripId=...&status=IN_TRANSIT`

**Lingkupnya ditentukan TOKEN, bukan `tripId`.** Pemegang `cargo:read` (owner & gudang)
melihat seluruh kiriman. Pemegang `cargo:read_own` (sales) dipaksa tersaring ke trip
miliknya di service — `tripId` boleh menyempitkan, tak pernah melebarkan, sehingga `tripId`
milik orang lain berbalas halaman kosong. Sebelum 21 Agu 2026 sales memegang `cargo:read`
dan menghilangkan `tripId` mengembalikan kiriman SEMUA sales; sejak daftar ini ikut membawa
`pickupNotes` dan selisih terima, yang bocor lewat celah itu bukan lagi sekadar surat jalan.
Action-nya `read_own`, bukan `read`, karena seed V003 menyapu `p.action IN (…, 'read')` ke
gudang & sales sekaligus.

Tiap elemen membawa packing list (`items[]`) **dan** hasil pengambilannya bila sudah diambil:
`pickedAt`, `pickupNotes` (catatan SALES — bukan `notes`, yang milik gudang), dan `receivedItems[]`
berisi `{ productId, condition, qty, shippedQty, variance }` per (produk, kondisi). `variance`
(= `qty - shippedQty`) dihitung database sebagai kolom GENERATED; klien **tidak** menghitungnya
ulang. `receivedItems` **null** — bukan array kosong — selama belum diambil, dan juga pada kiriman
yang diambil sebelum `trip.cargo_pickup_items` ada; array kosong akan terbaca "diambil, tidak
menerima apa pun".

#### GET `/cargo/shipments/{id}` (`cargo:read` **atau** `cargo:read_own`)
Satu kiriman. Responsnya **bentuk yang sama persis** dengan satu elemen `GET /cargo/shipments`
(dirakit fungsi yang sama di service), jadi halaman rincian tidak perlu bentuk kedua yang bisa
menyimpang. `404` bila id tak ada — **dan juga bila kiriman itu di luar lingkup pemanggil**:
membedakan "tidak ada" dari "ada tapi bukan milikmu" menjawab keberadaannya kepada orang yang
tak berhak mengetahuinya, dan id kiriman gampang ditebak berurutan.

### 6.3 Permintaan Top-up (`topup-requests`)

> **Izin (dikoreksi 11 Agu 2026).** Bagian ini dan §6.4 dulu menyebut `trip:create` dan
> `stock:movement` — keduanya TIDAK dimiliki `SALES_STAFF`, jadi seluruh alur resupply
> di tengah rute akan 403 begitu controller-nya jadi. Diganti keluarga izin sendiri per
> domain (`topup:*`, `cargo:*`, `titip:*`, seed V003 §9.10), bukan dengan memberi sales
> `stock:movement`: izin itu juga membuka `POST /stock/movements` manual, yaitu
> kemampuan mengarang mutasi stok sesukanya. Pembagiannya meniru
> `topup:create` vs `topup:fulfill` — yang mengajukan dan yang memenuhi dipisah.

#### POST `/topup-requests` (Sales, `topup:create`) — *idempotent*
Sales minta tambahan stok dari lapangan saat van menipis → notifikasi `TOPUP_PENDING` ke warehouse.
```json
{
  "tripId": "...",
  "destination": "Loket Indah Cargo Sidempuan (usulan)",
  "notes": "Stok sanjai menipis",
  "items": [ { "productId":"...", "qty":200 } ]
}
```
**Response 201:** `{ "id":"...", "status":"PENDING", "items":[...] }`. Tidak menggerakkan stok.

#### POST `/topup-requests/{id}/reject` (Warehouse, `topup:fulfill`) — `{ "reason":"..." }` → status `REJECTED`.
#### GET `/topup-requests` (`topup:read`) — Query: `?tripId=...&status=PENDING`.

> **Pemenuhan**: warehouse membuat `POST /cargo/shipments` dengan `topupRequestId` → request otomatis
> `FULFILLED` (atau `PARTIALLY_FULFILLED` bila qty dikirim < diminta). Warehouse yang menetapkan tujuan aktual.

### 6.4 Titip Barang (`stock-titips`)

**Titip barang = parkir stok** saat van/cargo penuh, di tempat **arbitrer** (loket/outlet/rumah kenalan);
**BUKAN konsinyasi** (yang untuk dijual). Ambil sebagian, outstanding **lintas-trip**.

#### POST `/stock/titips` (Sales, `titip:create`) — *idempotent*
```json
{
  "tripId": "...",
  "sourceLocationId": "<van atau CARGO_IN_TRANSIT>",
  "titipPlace": { "name":"Rumah Pak Budi, Medan", "type":"OTHER" },
  "notes": "Van penuh",
  "items": [
    { "packageLabel":"Kardus C", "packageType":"KARDUS", "productId":"...", "condition":"GOOD", "qty":40, "weightKg":5.0 }
  ]
}
```
`titipPlace.type` ∈ `LOKET|OUTLET|OTHER`. Server membuat/menemukan `stock_locations` tipe `CARGO_TITIP` ad-hoc.
**Response 201:** `{ "id":"...", "titipLocationId":"...", "status":"OPEN", "items":[...] }`.
**Side effect**: movement OUT `sourceLocationId` → IN lokasi titip (agregat pcs).

#### POST `/stock/titip-pickups` (Sales, `titip:pickup`) — ambil kembali (sebagian/penuh)
```json
{ "titipId":"...", "pickedAt":"2026-06-02T10:00:00", "items":[ { "titipItemId":"...", "qty":40 } ] }
```
**Side effect**: movement OUT lokasi titip → IN van; `pickedQty` naik; `status=PICKED_UP` saat semua item habis.

#### GET `/stock/titips` (`titip:read`) — Query: `?tripId=...&status=OPEN` (titip belum diambil, termasuk lintas-trip).

---

## 7. Activity

> **Activity = satu episode kerja lapangan, bukan hanya kunjungan outlet** (12 Agu 2026).
> `kind` membedakan `OUTLET_VISIT` dari `WALK_IN`; walk-in punya `outletId` **null**.
> Sebelumnya walk-in tidak punya activity sama sekali, sehingga owner tak bisa melihat
> "sales ini hari ini mengerjakan apa" dalam satu daftar — kunjungan outlet ada di
> `/activities`, walk-in hanya tersirat dari dokumen ber-`isWalkIn`.
>
> Activity `WALK_IN` dibuat **implisit** oleh `POST /walk-in-sales` (§10.1) — tidak ada
> check-in tersendiri. Efek sampingnya menyederhanakan pembatalan: `POST /activities/{id}/cancel`
> mengurus walk-in juga, jadi tidak ada endpoint void walk-in terpisah.

### 7.1 POST `/activities` (`activity:create`) — **TERSEDIA (21 Agu 2026)**
**Headers:** `X-Idempotency-Key`

Hanya untuk `kind = OUTLET_VISIT`. Walk-in tidak memanggil endpoint ini.

**Request:**
```json
{
  "id": "3b7e4a11-…",
  "tripId": "...",
  "outletId": "...",
  "serviceType": "NORMAL",
  "checkInLat": 5.5483,
  "checkInLng": 95.3238,
  "checkInAt": "2026-05-30T09:00:00",
  "notes": null,
  "photoUrls": [],
  "createdTz": "Asia/Jakarta"
}
```

`id` **dibuat klien** dan dipakai server apa adanya (§3.1a) — opsional bagi pemanggil online,
409 `DUPLICATE_RESOURCE` bila sudah terpakai.

`createdTz` **WAJIB** (id IANA, `@NotBlank @ValidTimeZone`): server berjalan di UTC, jadi zona
yang dibaca di sana membuat setiap kunjungan mengaku dicatat di UTC.

`checkInLat`/`checkInLng` boleh `null` bila perangkat gagal mengunci GPS dalam 10 detik.
**Foto bukti juga opsional** (revisi FR-ACT-01b, 12 Agu 2026): mewajibkannya menghalangi
penjualan di tempat bersinyal buruk — persis tempat yang paling sering dikunjungi.
`photoUrls` berisi URL hasil presign (§17); yang di luar itu ditolak 400 `FILE_URL_INVALID`.
Foto yang diambil SESUDAH check-in masuk lewat §7.2 — saat check-in dicatat offline,
activity-nya belum punya id yang bisa ditulis di URL endpoint itu.

#### Efek samping: koordinat outlet ikut terisi (D13–D16, 21 Agu 2026)

Bila outletnya **belum punya koordinat** dan check-in ini membawa GPS, titik itu **mengisi**
`master.outlets`. Empat hal yang mengikat:

1. **Hanya bila masih kosong.** Kunjungan kedua dari titik berbeda TIDAK menggesernya, dan
   outlet yang sudah berkoordinat adalah no-op — bukan galat.
2. **Penjaganya hidup di modul MASTER**, bukan di sales: dua check-in yang hampir bersamaan
   tak boleh sama-sama membaca "kosong" lalu saling menimpa.
3. **Kegagalannya tidak menjatuhkan check-in** — dicatat log ber-`outletId`, kunjungannya
   tetap terbit. Check-in adalah aksi utama sales di depan pemilik toko.
4. **Berlaku juga untuk `serviceType = CLOSED` dan outlet `PENDING_APPROVAL`.** Larangan
   transaksi pada kunjungan `CLOSED` **TIDAK mencakup pengisian ini** — ia bukan transaksi.

#### Outlet `PENDING_APPROVAL` BOLEH dikunjungi (21 Agu 2026)

Yang ditolak `OUTLET_PENDING_APPROVAL` adalah **transaksi** di atasnya (quotation, balance,
receipt, FOC), persis bunyi pesan katalognya — "tidak bisa transaksi". Check-in-nya sendiri
sah: outlet buatan sales lahir `PENDING_APPROVAL` (UC-S-05) dan sales tetap berdiri di depan
tokonya. Menolak check-in di sana berarti kunjungan yang benar-benar terjadi tidak tercatat
sama sekali, sekaligus membuat pengisian koordinat di atas mustahil dijalankan untuk outlet
yang justru paling membutuhkannya.

#### Kunjungan terbuka kedua TIDAK ditolak

Sales yang check-in di outlet lain sementara kunjungan sebelumnya masih `STARTED` diterima apa
adanya. Pagar "satu kunjungan terbuka" sengaja tidak dipasang di server: check-in mengantre di
perangkat dan dikirim BELAKANGAN, jadi pagar itu akan menolak kunjungan kedua yang benar-benar
terjadi hanya karena yang pertama belum sempat ditutup saat itu — penolakan permanen atas
pekerjaan yang sah. Yang mengarahkan adalah layar, yang bisa melihat keadaan lokal.

#### `serviceType` — hasil kunjungan (12 Agu 2026)

| Nilai | Artinya | Akibatnya |
|---|---|---|
| `NORMAL` | Kunjungan berjalan sebagaimana mestinya | Status `STARTED`; transaksi boleh dicatat; tuntas lewat `POST /checkout` |
| `CLOSED` | Outlet tertutup saat didatangi | **Langsung `COMPLETED`** (tak ada yang perlu di-checkout) dan **tidak boleh punya transaksi apa pun** — quotation/retur/FOC/receipt ditolak |

> **Kenapa bukan check-in lalu cancel.** Alur lama merekam outlet tutup dengan check-in
> lalu `POST /activities/{id}/cancel`. Itu keliru: outlet tutup adalah **hasil kunjungan
> yang sah dan benar-benar terjadi**, sedangkan `CANCELED` bermakna "catatan ini keliru,
> tiadakan". Menyatukan keduanya membuat satu status memikul dua arti, dan owner tak bisa
> membedakan sales yang mendatangi outlet tertutup dari sales yang salah input lalu
> membatalkan. Sejak sekarang `cancel` (§7.4) **murni** untuk pembatalan.
>
> Check-in tetap dilakukan meski outletnya tutup — GPS & foto itulah buktinya sales
> benar-benar mendatanginya. Tanpa activity, yang terlihat owner hanya outlet di rute
> yang tak dikunjungi, tak bisa dibedakan dari yang sengaja dilewati.

**Satu outlet boleh punya beberapa activity dalam satu trip.** Kasus lazim: tutup saat
jalan pergi, buka saat jalan pulang → dua baris, `CLOSED` lalu `NORMAL` (FR-ACT-04).
Konsekuensinya untuk metrik: *"berapa outlet dikunjungi"* dihitung sebagai outlet
**berbeda** yang punya minimal satu activity `NORMAL` + `COMPLETED` — bukan jumlah baris
activity, yang akan menghitung outlet itu dua kali.

`serviceType` wajib `NORMAL` bila `kind = WALK_IN` — pembeli perorangan tak bisa "tutup".

**Response 201:**
```json
{
  "id": "...",
  "tripId": "...",
  "outletId": "...",
  "status": "STARTED",
  "checkInAt": "2026-05-30T09:00:00"
}
```

### 7.2 POST `/activities/{id}/photos` (`activity:create`) — **TERSEDIA (21 Agu 2026)**
**Headers:** `X-Idempotency-Key`

**JSON, bukan multipart** (21 Agu 2026) — berkasnya tidak pernah melewati backend. Klien
meminta izin unggah (§17.1), meng-`PUT` langsung ke penyimpanan, lalu mengirim URL hasilnya ke
sini.

Endpoint ini untuk foto yang diambil **SESUDAH** check-in (etalase setelah barang ditata,
kondisi barang yang diretur). Foto saat tiba ikut di body §7.1.

**Request:**
```json
{
  "photoUrls": ["http://localhost:9000/anekasnack/activity/<tripId>/2026-08-21/<uuid>.jpg"],
  "caption": "Etalase depan",
  "capturedAt": "2026-08-21T10:12:00"
}
```

`photoUrls` wajib berisi minimal satu; yang di luar terbitan presign ditolak 400
`FILE_URL_INVALID`. `capturedAt` adalah kapan fotonya DIAMBIL, bukan kapan sampai di server —
keduanya bisa berjarak berhari-hari bila sales bekerja di daerah tanpa sinyal.

Kunjungan yang sudah `CANCELED` menolak foto: menambahkan bukti pada catatan yang dinyatakan
keliru hanya melahirkan foto tak bertuan. Yang `COMPLETED` tetap boleh — sales kerap memotret
sesudah pamit.

**Response 201:** daftar foto yang tersimpan.
```json
[{ "id": "...", "photoUrl": "http://.../<uuid>.jpg", "caption": "Etalase depan", "capturedAt": "..." }]
```

### ~~7.3 POST `/activities/{id}/complete`~~ — **DICABUT (21 Agu 2026)**

Yang menutup kunjungan adalah **`POST /checkout`** (§10.A.1), satu pintu sesuai UC-S-14 —
dan checkout TANPA FOC sudah sah ("skip"). Dua endpoint yang menghasilkan status yang sama
berarti dua tempat yang harus mengurus akibat yang sama, dan yang satu pasti tertinggal saat
aturannya bertambah.

Dua keadaan lain punya jalannya sendiri: `serviceType = CLOSED` sudah `COMPLETED` sejak
check-in (§7.1), dan catatan yang keliru dibatalkan lewat §7.4.

### 7.4 POST `/activities/{id}/cancel` (`activity:cancel`)

**Murni untuk membatalkan catatan yang keliru** — bukan untuk merekam outlet tutup.
Outlet tutup dicatat saat check-in lewat `serviceType = CLOSED` (§7.1); dipakai di sini
ia akan menghapus kunjungan yang sebenarnya sah.

**Request:** `{ "reason": "Salah pilih outlet" }`

**Response 200:**
```json
{ "id": "...", "status": "CANCELED", "canceledAt": "..." }
```

**Side effect**: rollback total — stock return yang sudah tercatat di-revert (movement balik),
quotation di-void, **invoice direct → `VOID`** (ini satu-satunya cara invoice menjadi `VOID`;
tidak ada endpoint VOID invoice manual), dan **FOC yang menempel ikut batal** — barangnya
diberikan dalam rangka transaksi yang ternyata tidak jadi.

**Perlakuan receipt (direvisi 12 Agu 2026).** Aturan lama berbunyi "bila invoice sudah punya
receipt → activity tak bisa di-cancel, selesaikan lewat swap/refund". Itu buntu: swap mengurus
barang dan refund (yang kini pun sudah dicabut, §11) mengurus pengembalian uang, sehingga receipt yang **salah input** tidak punya
jalan koreksi mana pun. Penggantinya:

> Cancel mem-void receipt yang alokasinya **HANYA** menyentuh invoice milik activity ini.
> Bila ada receipt yang juga melunasi invoice lain → **422 `RECEIPT_SPANS_OTHER_INVOICES`**
> beserta `doc_no` receipt penghalangnya.

Syarat "hanya" itu membuat dua kasus terpisah jadi satu aturan, karena bentuk datanya sendiri
yang membedakan:

| `kind` | Bentuk receipt-nya | Akibatnya |
|---|---|---|
| `WALK_IN` | Selalu tepat satu invoice milik activity itu, dan wajib lunas | Syarat selalu terpenuhi → sales bisa membatalkan sendiri di depan van |
| `OUTLET_VISIT` | Kuitansi bisa lahir DI LUAR kunjungan (§8.5, `activityId` null) dan lazimnya menyapu piutang lama | Syarat tidak terpenuhi → tertahan; owner harus `POST /receipts/{id}/void` dulu (§8.8) |

Memotong receipt menurut activity **tidak boleh**: satu receipt bisa melunasi invoice dari
beberapa kunjungan dan beberapa trip. Membatalkan sepotong menyisakan `totalAmount` yang lebih
besar daripada jumlah alokasinya — uang yang fisiknya ada tapi tidak tercatat menempel ke mana pun.

### 7.5 GET `/activities` (`activity:read`) — **TERSEDIA**
Query: `?outletId=...` **atau** `?tripId=...` (salah satu **wajib**), opsional `kind`,
`status`, `page`, `size`. Berhalaman; terbaru dulu. Tanpa `outletId` maupun `tripId` →
**400 `VALIDATION_FAILED`**, pesan `"Sebutkan outletId atau tripId"`.

Setiap baris membawa `kind` (`OUTLET_VISIT`/`WALK_IN`) dan `serviceType`
(`NORMAL`/`CLOSED`) — keduanya WAJIB ada di response; kontrak layar menolak payload
tanpa itu.

> **`tripId` ditambahkan 12 Agu 2026.** Sebelumnya `outletId` satu-satunya penyaring dan
> bersifat wajib, sehingga pertanyaan "sales ini hari ini mengerjakan apa" **mustahil
> dijawab** — tidak ada cara mendaftar activity per trip, dan walk-in tak punya outlet
> untuk dicari. Dengan `tripId` owner mendapat satu lini masa per trip, memuat kunjungan
> outlet dan walk-in berdampingan.

Izin `activity:read` adalah keluarga TERSENDIRI (ter-seed §9.1), sengaja bukan
`dashboard:view_owner`: sales lapangan perlu membaca kunjungannya sendiri di mobile,
sedangkan `dashboard:view_owner` definitif owner-only. V003 memberikannya ke OWNER +
SALES_STAFF dan **mengecualikan WAREHOUSE_STAFF** secara eksplisit.

**Response 200:** `PageResponse` dari
```json
{
  "id": "...", "tripId": "...", "outletId": "...", "outletName": "Toko Sumber Rejeki",
  "salesUserId": "...", "salesUserName": "Uda Budi",
  "status": "COMPLETED", "checkInAt": "2026-08-05T10:12:00",
  "checkInLat": 5.5483, "checkInLng": 95.3238,
  "completedAt": "2026-08-05T10:52:00", "canceledAt": null, "cancelReason": null,
  "notes": "Penjualan + tagih piutang",
  "photos": [{ "id":"...", "photoUrl":"...", "caption":"Etalase depan", "capturedAt":"..." }]
}
```

`outletName` diisi lewat `OutletClient` dan `salesUserName` lewat **`UserClient`**
(kontrak baru di `snack-auth-client`) — FK lintas modul disimpan sebagai UUID polos
(PDD §2.4.2), jadi keduanya TIDAK boleh dijoin. Keduanya `null` bila entitasnya sudah
terhapus; barisnya tetap tampil.

Foto ikut di respons daftar, bukan endpoint terpisah: foto ADALAH inti buktinya, dan
memanggil per baris berarti N+1 permintaan dari layar.

Kunjungan `CANCELED` IKUT dikirim — sales datang tapi toko tutup adalah kejadian
lapangan yang perlu terlihat, bukan baris rusak.

~~Belum tersedia: filter `?tripId=` dan `?status=`.~~ **Keduanya SUDAH ADA** (12 Agu 2026,
dan dipakai sungguhan 16 Agu 2026): `ActivityController` menerima `?outletId=`, `?tripId=`,
`?kind=`, dan `?status=`, dengan aturan **salah satu dari `outletId`/`tripId` wajib**.
Baris ini sempat tertinggal dan berlawanan dengan judul bagian ini sendiri — pembaca yang
mempercayainya akan menyimpulkan daftar kunjungan per trip belum bisa dibaca, padahal
`GET /activities?tripId=` justru yang memberi aplikasi mobile penanda "sudah dikunjungi"
pada layar Rencana kunjungan.

---

## 8. Sales: Quotation, Invoice, Receipt

### 8.1 POST `/quotations` (Stock In Slip menu, `quotation:create`) — **TERSEDIA (21 Agu 2026)**
**Headers:** `X-Idempotency-Key`

**Request:**
```json
{
  "id": "9a11…",
  "invoiceId": "c4d2…",
  "activityId": "...",
  "outletId": "...",
  "tripId": "...",
  "items": [
    { "productId":"...", "qty":20, "unitPrice":12000 },
    { "productId":"...", "qty":10, "unitPrice":10000 }
  ],
  "confirmWithInvoice": false,
  "notes": "Titip dulu, balance minggu depan",
  "photoUrls": ["http://localhost:9000/anekasnack/quotation/<tripId>/2026-08-24/<uuid>.jpg"],
  "createdTz": "Asia/Jakarta"
}
```

> **`photoUrls` OPSIONAL** (24 Agu 2026, keputusan pemilik proyek) — berisi URL hasil
> presign ber-`kind=QUOTATION` (§17); di luar itu ditolak 400 `FILE_URL_INVALID`. Opsional
> dengan sengaja, berbeda dari foto FOC yang wajib: slip adalah dokumen yang SAH tanpa foto,
> dan mewajibkannya berarti barang yang benar-benar diserahkan tidak tercatat sama sekali
> hanya karena kamera perangkat bermasalah — di tempat yang justru paling sering bersinyal
> buruk. Tersimpan di `sales.quotation_photos`, dan ikut terbaca di `GET /quotations`
> maupun muatan `/sync/pull` (§15.1).

`id` dan `invoiceId` **dibuat klien** (§3.1a). Yang kedua dipakai hanya bila
`confirmWithInvoice = true`; ia ada supaya kuitansi atas penjualan yang sama bisa
diantrekan offline — kuitansi menunjuk `selectedInvoiceIds`, dan id yang baru lahir di
server tak bisa ditunjuk dari lapangan.

**Field `confirmWithInvoice`**:
- `false` → mode konsinyasi: quotation `PENDING`, **tidak ada invoice**.
- `true` → mode direct sale: quotation `SUCCESS` + invoice auto-create.

**Response 201 (konsinyasi):**
```json
{
  "id": "...",
  "docNo": "SI-0526-000001",
  "customerName": "Toko Sumber Rejeki",
  "customerPhone": "+628…",
  "status": "PENDING",
  "isReturned": false,
  "subtotal": 340000,
  "invoice": null
}
```

**Response 201 (direct sale):**
```json
{
  "id": "...",
  "docNo": "SI-0526-000002",
  "status": "SUCCESS",
  "subtotal": 340000,
  "invoice": {
    "id": "...",
    "docNo": "IN-0526-000001",
    "totalAmount": 340000,
    "status": "UNPAID"
  }
}
```

#### Empat pagar sebelum satu barang pun bergerak

| Pagar | Penolakan |
|---|---|
| Kunjungan harus **terbuka** dan bukan `serviceType = CLOSED` | 400 `VALIDATION_FAILED` / 422 `ACTIVITY_ALREADY_COMPLETED` |
| Outlet sudah **disetujui** — `PENDING_APPROVAL` boleh dikunjungi, tidak boleh bertransaksi | 422 `OUTLET_PENDING_APPROVAL` |
| **Satu slip terbuka per outlet** (J10) — pesannya menyebut `docNo` penghalangnya | 422 `OUTLET_HAS_OPEN_QUOTATION` |
| **Harga dihitung ULANG** dari price code; angka klien hanya dicocokkan (D4) | 422 `UNIT_PRICE_MISMATCH` |

> **Kenapa harga tetap dikirim klien padahal server menghitungnya sendiri.** Angka itu yang
> tercetak di slip yang dipegang pemilik toko. Bila server memakai angkanya apa adanya,
> katalog basi diam-diam menjadi harga yang ditagihkan; bila server mengabaikannya, struk
> dan tagihan berselisih tanpa ada yang tahu. Menolak selisihnya membuat perbedaan itu
> ketahuan saat sales masih berdiri di sana.

**Side effect**: stock movement `TRANSFER` van → **lokasi `OUTLET`** milik toko itu
(D2/J11, lahir on-demand), kondisi selalu `GOOD` (J14), `ref_type = QUOTATION`. Pada
direct sale: invoice + `invoice_items` snapshot, `due_date` = tanggal terbit + 
`outlets.payment_term_days` (D3).

> Barang TIDAK lenyap dari ledger saat diserahkan. Yang mengosongkan lokasi outlet adalah
> balance stock (§9.1) — sampai itu terjadi, saldo di sana menjawab satu pertanyaan yang
> sebelumnya tak punya jawaban: berapa barang kita yang sedang ada di toko orang.

> **`customerName`/`customerPhone` ikut tersimpan sebagai POTRET** (22 Agu 2026). Pada
> walk-in keduanya satu-satunya identitas dokumen; pada slip outlet keduanya salinan
> nama & nomor toko PADA SAAT transaksi, sengaja beku. Yang BERLAKU sekarang tetap
> `master.outlets` — layar membaca nama terkini lewat pelabelan, bukan dari kolom ini.
> Gunanya terlihat justru saat outletnya berganti nama atau dihapus: dokumen lamanya
> tetap menyebut siapa yang bertransaksi.
>
> **`isReturned` TETAP `false` untuk direct sale.** Ia menjawab "sudah di-balance?", bukan
> "sudah ditagih?" — barangnya fisik ada di toko sampai kunjungan berikutnya, dan yang
> mengembalikan sisanya ke van tetap balance stock (§9.1.2).

### 8.2 GET `/quotations` (`invoice:read`) — **TERSEDIA**
Query: `?activityId=` **atau** `?tripId=` **atau** `?outletId=` (salah satu wajib),
opsional `?isReturned=`, `page`, `size`.

> **`outletId` + `isReturned` ditambahkan 21 Agu 2026** untuk menu Balance stock, dan
> lingkupnya memang berbeda dari dua yang lain: konsinyasi ditinggal di trip lalu dan
> diselesaikan pada kunjungan berikutnya — lazimnya trip yang BERBEDA. Bertanya lewat
> `tripId` justru menyembunyikan dokumen yang dicari sales saat berdiri di depan rak.

### 8.3 GET `/quotations/{id}`
Detail dengan items.

### 8.4 GET `/invoices` (`invoice:read`) — **TERSEDIA**

> **Filter `activityId` ditambahkan 14 Agu 2026.** Ia menyaring MENEMBUS quotation
> (`invoice → quotation → activity`), sebab `sales.invoices` tidak punya `activity_id`
> sendiri — dan sengaja tidak diberi: rantai itu sudah ada, dan menduplikasinya berarti
> dua sumber kebenaran yang bisa menyimpang. `activityId` ikut memenuhi syarat lingkup.
>
> Yang membuatnya perlu: halaman detail kunjungan butuh invoice **penuh beserta
> `items`**, sedangkan ringkasan `QuotationResponse.invoice` hanya membawa empat field
> tanpa satu pun baris produk.
Query: `?outletId=...` **atau** `?tripId=...` (salah satu **wajib**), `page`, `size`.
Berhalaman; terbaru dulu.

> **`tripId` ditambahkan 12 Agu 2026, dan `outletId` berhenti menjadi satu-satunya
> lingkup.** Invoice WALK-IN punya `outlet_id` NULL; karena `NULL = ?` tidak pernah
> benar di SQL, tidak ada nilai `outletId` apa pun yang bisa mengembalikannya —
> penjualan walk-in akan tercatat lalu hilang dari setiap layar. `invoices.trip_id`
> NOT NULL termasuk untuk walk-in, jadi itulah jalan masuknya.

Izin `invoice:read` keluarga TERSENDIRI (alasan sama dengan §7.5); WAREHOUSE_STAFF
dikecualikan. `outstandingAmount` dihitung backend — layar tidak boleh mengurangkan
sendiri dua angka uang (conventions.md §1).

Tanpa `outletId` MAUPUN `tripId` → **400 `VALIDATION_FAILED`**, pesan
`"Sebutkan outletId atau tripId"`.

> **Filter `?status=` ditambahkan 14 Agu 2026** untuk halaman
> `/owner/receivables/[outletId]`, yang menanyakan "invoice mana yang masih beredar di
> outlet ini": `?outletId=…&status=UNPAID&status=PARTIAL` (boleh berulang maupun
> dipisah koma). Ia BUKAN lingkup — `outletId`/`tripId`/`activityId` tetap wajib salah
> satu.
>
> Saat parameternya tidak dikirim, service mengisi SELURUH nilai `InvoiceStatus`, bukan
> melewati predikatnya. Sebabnya teknis dan mudah terlewat: `in :statuses` dengan
> koleksi kosong bukan SQL yang sah, dan `:statuses is null` tidak bisa diandalkan pada
> parameter koleksi.
>
> Endpoint ini ada karena §13.2 sengaja TIDAK dibuat — satu jalur baca invoice, bukan
> dua yang aturannya bisa menyimpang.

Belum tersedia: filter `?dueBefore=` dan daftar benar-benar TANPA lingkup (membuka
daftar tanpa lingkup berarti memutuskan bentuk paginasi & filternya sekarang, tanpa
layar yang mengujinya — TECH_DEBT T-4).

**Response 200:**
```json
{
  "id": "...",
  "docNo": "IN-0526-000001",
  "tripId": "...",
  "outletId": "...",
  "outletName": "Toko Sumber Rejeki",
  "totalAmount": 340000,
  "paidAmount": 100000,
  "outstandingAmount": 240000,
  "status": "PARTIAL",
  "issuedAt": "2026-05-30T10:00:00",
  "dueDate": "2026-06-13",
  "items": [
    { "productId":"...", "productName":"Keripik Sanjai 100g", "qty":20, "unitPrice":12000, "subtotal":240000 },
    { "productId":"...", "productName":"Karak Kaliang 100g", "qty":10, "unitPrice":10000, "subtotal":100000 }
  ]
}
```

### 8.4b GET `/invoices/summary` (`invoice:read`) — **TERSEDIA**
Query: `?outletId=...` (**wajib**), `days` (default `30`).

**Response 200:** `{ "totalAmount": 201000, "invoiceCount": 2, "days": 30 }`

Sumber KPI "Penjualan N hari" di halaman detail outlet. Ada sebagai endpoint tersendiri
— bukan dijumlahkan dari `GET /invoices` di layar — karena daftar itu hanya memuat satu
halaman, jadi totalnya akan berhenti di beberapa baris teratas sementara angkanya
dipajang seolah total sebenarnya. Invoice `VOID` tidak dihitung. `days` ikut
dikembalikan supaya layar menuliskan periode yang BENAR-BENAR dihitung server.

Dipetakan sebagai path statis, bukan `/invoices/{id}` yang kebetulan bernama "summary".

### 8.5 POST `/receipts` (Payment, `receipt:create`) — **TERSEDIA (24 Agu 2026)**

Jalur SALES LAPANGAN: sales menagih di outlet, di dalam sebuah trip. **`tripId` WAJIB** —
pembayaran tanpa trip punya endpointnya sendiri (§8.5a), dan melonggarkan yang ini membuat
permintaan sales yang kehilangan `tripId` (bug klien, entri outbox rusak) diam-diam
melahirkan kuitansi kantor alih-alih ditolak.

> **Dua pintu, satu endpoint** (J12). Sales menagih dari DALAM kunjungan (langkah 5 alur
> outlet, `activityId` terisi) dan dari menu pembayaran yang menyapu piutang lama tanpa
> singgah resmi (`activityId` kosong). Keduanya terjadi di dalam trip, jadi yang absen pada
> pintu kedua hanyalah kunjungannya — bukan lingkupnya. Endpoint kedua akan menyalin seluruh
> aturan uangnya, dan salinan itu menyimpang pada kasus yang paling jarang diuji.

Multi-invoice allocation, sistem auto-alokasi FIFO oldest-first — aturan yang SAMA dengan
§8.5a, ditulis sekali di `ReceiptServiceImpl.allocateFifo`.

**Headers:** `X-Idempotency-Key` (**wajib**, `@Idempotent`) — permintaan ini datang dari
outbox mobile yang mencoba ulang saat sinyal kembali, dan tanpa kunci itu satu pembayaran
yang terkirim dua kali menjadi dua kuitansi: uang yang tak pernah diterima, menutup tagihan
yang masih berdiri.

**Request:**
```json
{
  "id": "...uuid-v4-dari-klien",
  "activityId": "...",
  "outletId": "...",
  "tripId": "...",
  "selectedInvoiceIds": ["...invoice-A", "...invoice-B", "...invoice-C"],
  "cashAmount": 200000,
  "transferAmount": 50000,
  "transferRef": "BCA-20260530-12345",
  "notes": "Bayar 3 invoice sekaligus",
  "evidenceUrls": ["https://.../anekasnack/receipt/<tripId>/2026-05-30/<uuid>.jpg"],
  "createdTz": "Asia/Jakarta"
}
```

`id` dibuat KLIEN (§3.1a) dan boleh `null` bagi pemanggil yang tak mengantre offline; id
yang sudah ada ditolak **409 `DUPLICATE_RESOURCE`**, bukan diam-diam menimpa. `activityId`
opsional — bila disebut, kunjungannya harus TERBUKA, milik sales yang sama, milik outlet
yang membayar, dan milik trip yang sama.

**Validation:**
- `cashAmount + transferAmount > 0` dan `<=` total outstanding dari selected invoices;
  kelebihan bayar DITOLAK, tidak disimpan sebagai saldo (tempat menampungnya memang tak ada
  lagi sejak `customer_credit_balances` dicabut 14 Agu 2026).
- Bila `transferAmount > 0` → `transferRef` wajib + **minimal 1 `evidenceUrls`**. Pagar
  bukti ini TIDAK ada di §8.5a, dan itu bukan kelalaian: uang lapangan berpindah tangan
  tanpa saksi lalu ikut rekonsiliasi setoran, sedangkan owner mencatat transfer yang sudah
  masuk rekeningnya sendiri.
- Setiap `evidenceUrls` diperiksa `FileStorageClient.validateUrls(RECEIPT, tripId, …)`
  (§17.2) → **400 `FILE_URL_INVALID`** bila bukan hasil presign milik trip ini.
- Invoice terpilih wajib milik outlet itu dan berstatus `UNPAID`/`PARTIAL`; yang sudah lunas
  ditolak `INVOICE_ALREADY_PAID`.

**Response 201:**
```json
{
  "id": "...",
  "docNo": "OR-0526-000001",
  "activityId": "...",
  "outletId": "...",
  "tripId": "...",
  "totalAmount": 250000,
  "cashAmount": 200000,
  "transferAmount": 50000,
  "transferRef": "BCA-20260530-12345",
  "receivedAt": "2026-05-30T14:00:00",
  "createdTz": "Asia/Jakarta",
  "status": "ACTIVE",
  "evidenceUrls": ["https://.../anekasnack/receipt/<tripId>/2026-05-30/<uuid>.jpg"],
  "allocations": [
    { "invoiceId":"...A", "invoiceDocNo":"IN-0526-000001", "allocatedAmount":100000, "invoiceStatus":"PAID" },
    { "invoiceId":"...B", "invoiceDocNo":"IN-0526-000002", "allocatedAmount":100000, "invoiceStatus":"PAID" },
    { "invoiceId":"...C", "invoiceDocNo":"IN-0526-000003", "allocatedAmount":50000, "invoiceStatus":"PARTIAL" }
  ]
}
```

**Logika alokasi FIFO oldest-first:**
- Sort invoice by `issuedAt ASC`.
- Loop: alokasi `min(remainingAmount, invoice.outstanding)` ke invoice. Update invoice.paid_amount. Update invoice.status.
- Stop saat `remainingAmount == 0`.

### 8.5a POST `/receipts/office` (`receipt:create_office`, **Owner**) — **TERSEDIA (15 Agu 2026)**

Mencatat pembayaran yang masuk **rekening / tangan owner di kantor** — tanpa trip.

> **Kenapa endpoint ini ada.** Selama ~2 bulan tidak ada satu pun trip, sementara outlet
> tetap melunasi tagihannya lewat transfer. Pembayaran yang benar-benar terjadi itu tidak
> punya baris yang sah untuk ditempati — `receipts.trip_id` dulu NOT NULL — sehingga
> invoice-nya tak pernah berpindah ke `PARTIAL`/`PAID` dan `/owner/receivables` memajang
> tunggakan yang **sudah dibayar**, selamanya.

> **Kenapa endpoint TERPISAH, bukan `tripId` opsional di §8.5.** Dua alasan, dan keduanya
> berdiri sendiri. (1) Melonggarkan §8.5 membuat permintaan sales yang KEHILANGAN `tripId`
> — bug klien, entri outbox yang rusak — diam-diam melahirkan kuitansi kantor alih-alih
> ditolak. (2) Izinnya beda peruntukan: `receipt:create_office` milik owner (dikecualikan
> dari sapuan SALES_STAFF di V003), `receipt:create` milik sales. Satu endpoint tidak bisa
> menyandang keduanya tanpa membiarkan yang satu menyamar jadi yang lain.

**Headers:** tidak ada yang khusus. **`X-Idempotency-Key` sengaja TIDAK diwajibkan** —
header itu melayani outbox mobile yang mengantre mutasi lalu mengirim ulang saat sinyal
kembali; owner di web menekan tombol satu kali dan langsung melihat hasilnya.

**Request:**
```json
{
  "outletId": "...",
  "selectedInvoiceIds": ["...invoice-A", "...invoice-B"],
  "cashAmount": 0,
  "transferAmount": 250000,
  "transferRef": "BCA-20260815-00912",
  "notes": "Transfer pelunasan dua tagihan tertunggak",
  "createdTz": "Asia/Jakarta"
}
```

**Tiga field yang SENGAJA tidak ada**, dan ketiadaannya yang menjelaskan endpoint ini:

1. **`tripId`** — pembayaran ini tidak lahir dari trip mana pun. Kolomnya di DB jadi
   **nullable sejak 15 Agu 2026**, dan NULL di situ berarti *"tidak lahir dari trip"*,
   bukan data yang kurang lengkap. Rekonsiliasi setoran trip tetap benar tanpa penjaga
   tambahan: `sumByTrips` menyaring `tripId in :tripIds`, dan NULL tak pernah cocok dengan
   `IN` apa pun.
2. **`evidenceUrls`** — backend belum punya penyimpanan berkas sama sekali (TECH_DEBT
   T-13). Meminta bukti unggahan berarti menjanjikan sesuatu yang **pasti hilang**;
   `transferRef` adalah bukti yang benar-benar bisa disimpan dan benar-benar bisa
   dicocokkan ke mutasi rekening.
3. **`isWalkIn`** — walk-in selalu terjadi di dalam trip, jadi ia mustahil lahir dari sini.

**Validation** (semuanya di service, supaya galatnya 400/422 bermakna dan bukan 500 dari
CHECK di DDL):
- `cashAmount + transferAmount > 0` dan **≤ Σ sisa tagihan invoice terpilih**. Kelebihan
  bayar **ditolak**, tidak disimpan sebagai saldo — tempat menampungnya memang tidak ada
  lagi (`customer_credit_balances` dicabut 14 Agu 2026, §13.3).
- `transferRef` **wajib** bila `transferAmount > 0`. String kosong ikut ditolak: ia lolos
  CHECK (bukan NULL) sementara maknanya sama saja.
- **Tunai DAN transfer boleh sama-sama terisi** — owner kadang menerima sebagian tunai
  langsung di kantor.
- Semua `selectedInvoiceIds` harus **milik `outletId`** dan berstatus `UNPAID`/`PARTIAL`.
  Invoice milik outlet lain ditolak, bukan disaring diam-diam: dibuang tanpa suara, ia akan
  terbayar oleh uang outlet ini dan pembayarannya lalu tampak lebih kecil dari yang disetor.

**Alokasi:** FIFO oldest-first di antara invoice terpilih, **aturan yang sama persis dengan
§8.5** — bukan aturan kedua. `doc_no` berprefiks **`OR`**, sama pula: ini memang kuitansi,
dan tabelnya pun tabel yang sama.

**Response 201** — `ReceiptResponse` yang SAMA dengan §8.6 (tidak ada bentuk kedua), dengan
`tripId: null` dan `evidenceUrls: []`.

**Error:**
- **400 `VALIDATION_FAILED`** — nominal nol/negatif, melebihi sisa tagihan, `transferRef`
  kosong padahal ada transfer, invoice bukan milik outlet itu, atau invoice ber-status
  selain `UNPAID`/`PARTIAL` (hari ini: `VOID`).
- **422 `INVOICE_ALREADY_PAID`** — ada invoice terpilih yang sudah lunas.
- **404 `RESOURCE_NOT_FOUND`** — ada id invoice yang tidak ada.

> **Tunai kantor TIDAK masuk KPI "Kas Belum Disetor" (§14.1).** `sumCashAmount` menyaring
> `tripId IS NOT NULL`: uang yang diterima owner sendiri tidak pernah singgah di tangan
> sales, jadi menghitungnya sebagai "belum disetor" membuat owner menagih setoran kepada
> **dirinya sendiri** — dan angkanya takkan pernah bisa dinolkan oleh penutupan trip mana
> pun. Saringan `status = ACTIVE` ditambahkan bersamaan: sampai 15 Agu 2026 KPI itu masih
> menjumlahkan seluruh baris termasuk yang di-void, sementara `sumByTrips` sudah
> menyaringnya — dua angka dari satu kejadian yang sama yang bisa saling bertentangan.

### 8.6 GET `/receipts` (`invoice:read`) — **TERSEDIA (14 Agu 2026)**

Query: `?invoiceId=&tripId=&outletId=&status=ACTIVE|VOID&dateFrom=&dateTo=&page=0&size=20`

> **LINGKUP WAJIB — salah satu dari `invoiceId` / `tripId` / `outletId`.** Tanpa ketiganya
> **400 `VALIDATION_FAILED`**. Ini BERBEDA dari `GET /foc-transactions` (§10.A.2) yang
> sengaja boleh dipanggil polos, dan bedanya disengaja: FOC itu **laporan** se-perusahaan
> (UC-O-22), sedangkan kuitansi adalah **lensa** per-invoice/outlet/trip. Menyamakan
> keduanya membuka "seluruh penerimaan uang perusahaan" lewat satu URL tanpa parameter.

> **`invoiceId` menyaring lewat ALOKASI, bukan kolom.** `sales.receipts` tidak punya
> `invoice_id` — satu kuitansi boleh melunasi beberapa invoice, jadi hubungannya hidup di
> `receipt_invoice_allocations`. **Konsekuensi yang wajib diingat implementornya:** join ke
> tabel alokasi tanpa `distinct`/`exists` mengembalikan kuitansi yang sama sebanyak jumlah
> alokasinya, dan itu merusak `totalElements` paginasi — bukan cuma menduplikasi baris.

Tanpa `status`, **keduanya dikembalikan**. Receipt `VOID` sengaja tidak disembunyikan: ia
bagian dari jejak audit, dan menyembunyikannya membuat pembatalan tak bisa ditelusuri.
Yang wajib mengabaikannya adalah **perhitungan uang** (§8.4b, §13, setoran trip §6.1) —
bukan daftarnya.

**Response 200** — `PageResponse<ReceiptResponse>` POLOS, tanpa `summary` (berbeda dari
`/expenses` dan `/foc-transactions`: tak ada satu pun layar yang menanyakan rekap kuitansi
terpisah dari rekap piutang §13.1, dan rekap yang tak dibaca siapa pun tetap harus
dihitung setiap permintaan).

```json
{
  "content": [{
    "id": "...", "docNo": "OR-0726-900002",
    "outletId": "...", "outletName": "Toko Sumber Rejeki",
    "tripId": "...", "isWalkIn": false,
    "totalAmount": 410000, "cashAmount": 310000, "transferAmount": 100000,
    "transferRef": "TRF/BSI/240612/00871",
    "notes": "Penagihan dua tagihan berjalan: pelunasan + cicilan",
    "receivedAt": "2026-07-05T04:00:00",
    "receivedByUserId": "...", "receivedByUserName": "Fajri Khairan Masti",
    "status": "ACTIVE", "voidedAt": null, "voidedByUserName": null, "voidReason": null,
    "allocations": [
      { "invoiceId":"...", "invoiceDocNo":"IN-0626-900001", "allocatedAmount":310000, "invoiceStatus":"PAID" },
      { "invoiceId":"...", "invoiceDocNo":"IN-0626-900002", "allocatedAmount":100000, "invoiceStatus":"PARTIAL" }
    ],
    "evidenceUrls": ["https://.../bukti-transfer.jpg"],
    "createdTz": "Asia/Jakarta"
  }],
  "metadata": { "page":0, "size":20, "totalElements":3, "totalPages":1, "first":true, "last":true, "empty":false }
}
```

**Tiga hal yang mudah salah di sisi layar:**

1. **`allocations` dirender sebagai DAFTAR, bukan baris pertama saja.** Kuitansi
   multi-invoice adalah bentuk yang lazim, bukan kelainan — sales menagih sekali di outlet
   yang punya beberapa tagihan berjalan. Menampilkan alokasi pertama saja menyembunyikan
   ke mana sisa uangnya pergi.
2. **`outletId`/`outletName` null pada walk-in.** Yang menandainya `isWalkIn`, dan
   `recipientName` pembelinya ada di dokumen penjualannya, bukan di kuitansi.
3. **`status = VOID` tetap dipajang**, ditandai jelas beserta `voidReason` &
   `voidedByUserName`. Ini uang: jejak penerimaan yang pernah dicatat lalu dibatalkan
   justru bagian yang harus terlihat.

**Filter tanggal `dateFrom` / `dateTo`** menyaring `receivedAt`. `dateTo` **INKLUSIF** —
batas atasnya awal hari BERIKUTNYA (eksklusif); membandingkan `receivedAt <=
dateTo.atStartOfDay()` akan membuang seluruh kuitansi yang diterima hari itu setelah pukul
00:00, yakni semuanya.

**Rentang tanggal TIDAK memenuhi syarat lingkup.** `invoiceId`/`tripId`/`outletId` tetap
wajib salah satu: periode saja masih membuka seluruh penerimaan uang perusahaan, hanya
dipersempit waktunya. Keduanya penyaring yang berbeda jenis, dan yang satu tidak
menggantikan yang lain.

### 8.7 GET `/receipts/{id}` — **TIDAK DIBUAT**

Sengaja tidak ada, bukan tertunda — alasannya sama persis dengan §10.A.3.
`GET /receipts?invoiceId=` sudah membalas kuitansi **lengkap dengan alokasi dan bukti
transfernya** dalam satu permintaan, jadi endpoint detail hanya akan jadi jalan kedua
menuju bentuk yang identik. Bandingkan `GET /activities/{id}` yang memang perlu ada:
halaman detail kunjungan harus bisa membedakan "tidak ada" dari "tidak ada di halaman
ini", dan itu mustahil dijawab daftar.

### 8.8 POST `/receipts/{id}/void` (`receipt:void`, **Owner only**) — **TERSEDIA (15 Agu 2026)**

Membatalkan sebuah penerimaan uang yang **salah dicatat**. Sebelum endpoint ini ada, tabel
`receipts` tidak punya status sama sekali: sekali tertulis ia permanen, dan satu-satunya
"koreksi" adalah membuat refund — yang mengarang kejadian *"pelanggan bayar lalu kami
kembalikan"* yang tak pernah terjadi. (Refund sendiri dicabut 14 Agu 2026, §11; void
receipt kini SATU-SATUNYA jalan koreksi uang masuk.)

**Request:** `{ "reason": "Salah ketik nominal, seharusnya 50.000" }` — **wajib**.

**Side effect (satu transaksi):**
1. `receipts.status → VOID`, beserta `voidedAt`, `voidedByUserId`, `voidReason`.
2. **SELURUH** `receipt_invoice_allocations` miliknya dibalik: tiap `invoices.paidAmount`
   dikurangi `allocatedAmount`.
3. Status tiap invoice dihitung ulang dari nilai barunya — `0` → `UNPAID`,
   `0 < paid < total` → `PARTIAL`, `= total` → `PAID`.

Baris receipt dan alokasinya **tidak dihapus**. Ini uang; jejak bahwa sebuah penerimaan
pernah dicatat lalu dibatalkan justru bagian yang harus bertahan.

**Kenapa seluruhnya, bukan sepotong.** Satu receipt bisa melunasi invoice dari beberapa
kunjungan dan beberapa trip — itulah gunanya alokasi FIFO di §8.5. Membalik seluruhnya
membuat `totalAmount` terurai penuh sehingga tidak ada uang mengambang; membalik sepotong
menyisakan selisih antara uang yang fisiknya diterima dan yang tercatat teralokasi.
Karena itu pembatalan pembayaran multi-invoice justru rapi lewat jalur ini.

**Kenapa Owner-only.** Mengikuti pemisahan yang sama seperti top-up (§6.3) — sales
mengajukan, owner memutuskan. Membatalkan penerimaan uang sama sensitifnya dengan
mengembalikan uang. Void receipt **tidak menggerakkan stok**, jadi penyalahgunaannya tak
tertangkap opname van; rekonsiliasi setoran pun buta terhadapnya, sebab setoran-seharusnya
ikut turun sebesar receipt yang di-void.

**Berlaku untuk SEMUA kuitansi** — lapangan (§8.5) maupun kantor (§8.5a), ber-`tripId`
maupun tidak. Kekeliruan pencatatan tidak mengenal asal dokumennya.

**Response 200** — `ReceiptResponse` yang sudah berstatus `VOID`, lengkap dengan
`voidReason` dan **status invoice yang BARU** di tiap `allocations[]`. Bukan `204`: layar
perlu memajang ulang barisnya, dan memaksanya memanggil `GET /receipts` lagi hanya untuk
itu membuat keadaan di layar sempat berbeda dari keadaan di server.

**Error:**
- **422 `RECEIPT_ALREADY_VOID`** — sudah pernah di-void. Ditolak, bukan diabaikan sebagai
  "sudah sesuai keinginan": membalik alokasi yang SUDAH dibalik memotong `paid_amount`
  untuk kedua kalinya, dan invoice yang benar-benar lunas akan terbaca menunggak lagi.
- **400 `VALIDATION_FAILED`** — `reason` kosong.
- **404 `RESOURCE_NOT_FOUND`** — kuitansinya tidak ada.

> **Invoice ber-status `VOID` tidak ikut dihitung ulang** saat alokasinya dibalik.
> Menghitung ulang statusnya dari `paidAmount` akan menghidupkannya kembali jadi `UNPAID` —
> invoice yang sudah dibatalkan muncul lagi sebagai tagihan yang harus ditagih. Aturan
> status invoice (`0` → `UNPAID`, `0 < paid < total` → `PARTIAL`, `= total` → `PAID`) hidup
> di **satu** method yang dipakai jalur catat maupun jalur void; dua salinan akan menyimpang
> pada kasus yang paling jarang diuji — pembayaran yang PERSIS melunasi, lalu dibatalkan.

---

## 9. Balance Stock

### 9.1 POST `/balance-stock` (`balance_stock:create`) — **TERSEDIA (21 Agu 2026)**
**Headers:** `X-Idempotency-Key`

**Tanpa `createdTz`** — satu-satunya mutasi lapangan yang begitu, dan itu bukan kelalaian:
invoice dan mutasi stok yang lahir dari sini MEWARISI zona slip yang ditutupnya. Keduanya
bercerita tentang barang yang dititipkan di hari itu, bukan tentang hari perhitungannya.

**Request:**
```json
{
  "activityId": "...",
  "quotationId": "...",
  "returnItems": [
    { "productId":"...", "qtyGood":2, "qtyObbf":3, "qtySpoiled":0 },
    { "productId":"...", "qtyGood":0, "qtyObbf":0, "qtySpoiled":1 }
  ],
  "notes": "Balance stock kunjungan kedua",
  "photoUrls": ["http://localhost:9000/anekasnack/balance/<tripId>/2026-08-24/<uuid>.jpg"]
}
```

> **`photoUrls` OPSIONAL** (24 Agu 2026, keputusan pemilik proyek) — URL hasil presign
> ber-`kind=BALANCE` (§17); di luar itu ditolak 400 `FILE_URL_INVALID`. Alasan opsionalnya
> sama dengan slip (§8.1): balance adalah dokumen yang SAH tanpa foto.
>
> Tersimpan di `sales.balance_stock_photos`, yang kuncinya **berpasangan**
> (`activity_id`, `quotation_id`) — bukan satu id dokumen. Balance memang tidak punya baris
> dokumen sendiri: ia sekumpulan baris `activity_stock_returns` yang dikelompokkan per
> (kunjungan, slip). Menggantungkan foto pada salah satu baris produknya akan membuat foto
> rak menempel pada produk yang kebetulan terdaftar pertama, dan ikut hilang bila produk itu
> kelak dikeluarkan dari perhitungan.

#### Dua aturan yang menjaga angkanya (21 Agu 2026)

| Aturan | Penolakan |
|---|---|
| **Setiap produk slip WAJIB punya barisnya**, walau qty-nya nol | 422 `RETURN_ITEMS_INCOMPLETE` |
| **Retur tidak boleh melebihi isi slip** (J16) — kelebihannya lewat menu Swap | 422 `RETURN_EXCEEDS_QUOTATION` |

> **Kenapa produk yang terlewat ditolak, bukan dianggap nol.** Rumus di bawah
> memperlakukan yang tak disebut sebagai retur NOL — yang berarti LAKU SEMUA. Satu produk
> yang lupa diketik karena itu menagih outlet penuh untuk barang yang masih ada di raknya,
> dan tak satu pun layar terlihat salah. Aturannya sama dengan opname gudang: isian kosong
> bukan nol. Yang benar-benar habis diketik `0` — pernyataan, bukan kelalaian.

> **Kenapa kelebihan retur tidak mengurangi tagihan.** Barang yang dikembalikan lebih
> banyak daripada isi slip berasal dari tumpukan LAIN di toko yang sama: barang yang sudah
> tertagih di kunjungan sebelumnya. Memperlakukannya sebagai retur akan mengurangi tagihan
> atas uang yang sudah masuk. Jalan keluarnya menu Swap (§11.5) — ditukar barang baru, nol
> uang, invoice tak disentuh.

#### Gerakan stoknya (J11 + J15) — tiga bagian, bukan satu

| Bagian | Gerakan |
|---|---|
| pulang, kondisi sama | `TRANSFER` lokasi OUTLET → van, per kondisi |
| pulang, **turun kelas** | `ADJUSTMENT` OUTLET → — (`GOOD`) **+** `ADJUSTMENT` — → van (`OBBF`/`SPOILED`) |
| laku | `ADJUSTMENT` OUTLET → — (`GOOD`) |

Semuanya `ref_type = RETURN`, `ref_id` = slipnya. Sesudahnya **saldo lokasi outlet nol**.

> Turun kelas butuh SEPASANG penyesuaian karena satu movement hanya membawa satu kondisi:
> barang berangkat `GOOD` (J14) dan bisa pulang `OBBF`. Transfer ber-`OBBF` akan menagih
> saldo `OBBF` di lokasi outlet — saldo yang tak pernah ada di sana — dan ditolak
> `STOCK_INSUFFICIENT`.

**Behavior tergantung quotation.status:**

#### 9.1.1 Quotation status = PENDING
- Sistem hitung qty laku per item = `qty_quotation - (qty_good + qty_obbf + qty_spoiled)` per produk.
- Auto-create Invoice untuk qty laku (items dengan qty > 0 saja), **memakai harga dari
  SLIPNYA** — bukan harga hari ini. Itu harga yang disepakati saat barang dititipkan;
  menghitung ulang dari price code berarti kenaikan harga minggu ini berlaku surut atas
  barang yang sudah di rak orang sejak bulan lalu.
- Tidak ada yang laku → **invoice tidak terbit sama sekali** (bukan invoice bernilai nol,
  yang akan menghantui daftar piutang selamanya).
- Update quotation: `status = SUCCESS`, `is_returned = true`.
- Stock movement IN dari outlet ke van (per kondisi).

**Response 201:**
```json
{
  "activityStockReturnIds": ["...", "..."],
  "quotation": {
    "id":"...",
    "status":"SUCCESS",
    "isReturned":true
  },
  "invoice": {
    "id":"...",
    "docNo":"IN-0526-000010",
    "totalAmount":280000,
    "items": [
      { "productId":"...", "qty":18, "unitPrice":12000, "subtotal":216000 }
    ]
  }
}
```

#### 9.1.2 Quotation status = SUCCESS
- Hanya stock return (movement IN ke van).
- Tidak ada perubahan invoice, dan **tidak ada jalur uang sama sekali**: refund dicabut
  14 Agu 2026 (§11), jadi barang yang sudah dibayar dan diretur diselesaikan lewat
  **swap** (§11.5) — ditukar barang, bukan dikembalikan uangnya.

**Response 201:**
```json
{
  "activityStockReturnIds":["..."],
  "quotation":{"id":"...","status":"SUCCESS","isReturned":true},
  "invoice":null
}
```

---

### 9.1a GET `/balance-stock` (`balance_stock:read`) — **TERSEDIA (23 Agu 2026)**

Membaca kembali dokumen balance yang sudah tercatat.

**Kenapa ia ada, padahal §9.1 sempat menyatakan tak akan ada sisi baca.** Alasan lama:
"hasil balance terbaca lewat dokumen yang disentuhnya — slipnya di `/quotations`, tagihannya
di `/invoices`, gerakan barangnya di riwayat mutasi". Itu benar selama yang ditanyakan adalah
AKIBAT balance. Ia berhenti benar begitu yang ditanyakan adalah balance ITU SENDIRI: berapa
yang kembali per produk, per kondisi. Angka itu tidak muncul di slip, tidak di invoice, dan
tidak di riwayat mutasi (yang mencatat gerakan, bukan hitungan rak). Satu-satunya tempatnya
`sales.activity_stock_returns`, yang sebelum ini tak punya jalan keluar sama sekali — sehingga
riwayat balance di aplikasi hidup HANYA di perangkat yang mencatatnya, dan hilang permanen
begitu sales ganti HP atau menghapus data lokal.

**Izinnya keluarga SENDIRI**, bukan menumpang `invoice:read` seperti `GET /quotations`:
menumpang membuat pencabutan akses balance kelak mustahil tanpa ikut mencabut akses invoice.
Gudang sengaja TIDAK mendapatkannya (V003) — ini angka penjualan.

**Query:** `?activityId=` `?tripId=` `?outletId=` `?quotationId=`, `?page=` `?size=`
(default 20). **Minimal satu dari `activityId`/`tripId` WAJIB** — tanpa penyaring berlingkup,
panggilan ini memindai tabel yang tumbuh seumur pemakaian sistem, bukan seumur trip.

**Dikelompokkan per `(activityId, quotationId)`, bukan per activity.** Satu kunjungan boleh
memuat lebih dari satu balance: J10 hanya melarang dua slip TERBUKA berdampingan saat
penerbitan, dan begitu slip lama ditutup, slip baru boleh terbit lalu ikut di-balance pada
kunjungan yang sama.

**Yang dipaginasi DOKUMEN, bukan baris produknya.** Memaginasi baris membelah dokumen di batas
halaman — yang barisnya jatuh di dua halaman tampil sebagai dua balance yang masing-masing
tak lengkap, dan tak satu pun terlihat salah sebab keduanya berbentuk balance yang sah.

**Response 200:**
```json
{
  "content": [
    {
      "activityId":"...",
      "quotationId":"...",
      "activityStockReturnIds":["...","..."],
      "notes":"dua kardus disimpan di gudang belakang",
      "createdAt":"2026-08-23T07:31:00",
      "createdTz":"Asia/Jakarta",
      "returnItems":[
        { "productId":"...", "productName":"Karak Kaliang 100g",
          "qtyGood":3, "qtyObbf":0, "qtySpoiled":1 },
        { "productId":"...", "productName":"Keripik Sanjai 250g",
          "qtyGood":0, "qtyObbf":0, "qtySpoiled":0 }
      ]
    }
  ],
  "metadata": { "page":0, "size":20, "totalElements":1, "totalPages":1 }
}
```

> **Baris ber-qty `0/0/0` IKUT dan tidak boleh disaring.** Ia pernyataan "produk ini sudah
> dihitung, ternyata laku habis" — berbeda dari produk yang tak pernah dihitung, dan
> pembedaan itulah yang menopang aturan "yang tak dihitung ditagihkan penuh". `CHECK
> (qty_good + qty_obbf + qty_spoiled > 0)` di V011 karena itu DICABUT 23 Agu 2026: ia
> menolak baris tersebut, sehingga setiap balance dengan satu saja produk terjual habis
> gagal seluruhnya.

> `createdTz` DIWARISI kunjungannya — tabel returnya tak punya kolom zona sendiri, dan
> membaca zona server akan memajang jam dokumen meleset dari induknya (server di UTC).

> `productName` `null` bila produknya sudah dihapus; barisnya tetap dirender, yang hilang
> cuma labelnya (aturan yang sama di quotation, invoice & FOC).

---

## 10. Walk-in Sale

### 10.1 POST `/walk-in-sales` (`walk_in_sale:create`)

1-klik: backend auto-create Quotation `SUCCESS` + Invoice + Receipt dalam satu transaction.

**Headers:** `X-Idempotency-Key`

**Request:**
```json
{
  "tripId": "...",
  "activityId": null,
  "customerName": "Ibu Sari",
  "customerPhone": "+628111222333",
  "items": [
    { "productId":"...", "qty":3, "unitPrice":12000 },
    { "productId":"...", "qty":2, "unitPrice":25000 }
  ],
  "cashAmount": 60000,
  "transferAmount": 26000,
  "transferRef": "QRIS-20260530-789",
  "evidenceUrls": ["https://.../qris-proof.jpg"]
}
```

**Validasi:**
- `customerName`, `customerPhone` **opsional**.
- `cashAmount + transferAmount === sum(items.qty * items.unitPrice)` (wajib full payment, tidak boleh partial).
- Bila `transferAmount > 0` → `transferRef` wajib + minimal 1 `evidenceUrls`.

**Response 201:**
```json
{
  "activity": { "id":"...", "kind":"WALK_IN", "status":"STARTED", "outletId":null },
  "quotation": { "id":"...", "docNo":"SI-0526-000050", "status":"SUCCESS", "isWalkIn":true },
  "invoice": { "id":"...", "docNo":"IN-0526-000050", "totalAmount":86000, "status":"PAID" },
  "receipt": { "id":"...", "docNo":"OR-0526-000050", "totalAmount":86000, "cashAmount":60000, "transferAmount":26000 }
}
```

**Side effect**:
- **Activity `kind = WALK_IN` dibuat implisit** (12 Agu 2026) — `outletId` null, tanpa
  check-in, langsung `STARTED`; menjadi `COMPLETED` saat `POST /checkout`. Ketiga dokumen
  di bawah menunjuk `activityId` ini.
- Stock movement OUT van (qty per item).
- Tiga dokumen dibuat dengan doc_no sendiri-sendiri.
- Receipt evidences disimpan untuk transfer.

> **Kenapa walk-in perlu activity.** Dua alasan. (1) **Pemantauan**: tanpanya owner tak
> punya satu lini masa per trip — kunjungan outlet ada di `/activities`, walk-in hanya
> tersirat dari dokumen ber-`isWalkIn`. (2) **Pembatalan**: walk-in yang salah input tak
> punya jalan mundur. Void receipt-nya saja menyisakan invoice walk-in ber-status `UNPAID`
> — keadaan yang seharusnya tak pernah ada, sebab walk-in wajib lunas dan tak ada outlet
> yang bisa ditagih. Dengan activity, `POST /activities/{id}/cancel` (§7.4) membatalkan
> ketiganya sekaligus, dan syarat "receipt hanya menyentuh invoice activity ini" **selalu
> terpenuhi** untuk walk-in — jadi sales bisa mengulang transaksi saat pembeli masih di
> depan van, tanpa menunggu owner.

**Error 400 (partial payment):**
```json
{
  "success": false,
  "message": "Walk-in sale wajib full payment. Total invoice: 86000, total bayar: 60000",
  "status": 400
}
```

---

## 10.A. Checkout + FOC

**Checkout** adalah langkah TERAKHIR rantai kunjungan (§7 flow langkah 6). Endpoint ini:
- **Wajib di-call** untuk menutup kunjungan — ia satu-satunya pintunya sejak
  `POST /activities/{id}/complete` (§7.3) dicabut 21 Agu 2026.
- Mencatat **FOC opsional** (barang gratis yang diserahkan saat berpamitan).
- Untuk B2B (activity): **menutup activity** (status → `COMPLETED`). Kunjungan yang sudah
  ditutup **DITOLAK 400 `ACTIVITY_ALREADY_COMPLETED`** bila di-checkout lagi — bukan dijawab
  no-op. Menjawab "sudah tertutup, tidak apa-apa" akan MEMBUANG FOC yang menyertainya tanpa
  suara, dan sales mengira barang gratisnya tercatat padahal tidak. Percobaan ULANG yang wajar
  (jaringan putus setelah server menerimanya) sudah dijawab `X-Idempotency-Key`, jadi yang
  sampai ke pagar ini memang checkout kedua yang sungguhan.
- Untuk walk-in: hanya recording FOC bila ada; tidak ada kunjungan yang ditutup.

**Aturan FOC wajib foto**:
- Bila `foc.items` kosong / tidak ada → **tidak perlu** foto, dan foto yang tetap dikirim
  **DITOLAK** — ia bukti atas sesuatu yang tak pernah diberikan.
- Bila `foc.items.length >= 1` → **wajib minimal 1 foto** (`foc.photoUrls.length >= 1`).

### 10.A.1 POST `/checkout` (`activity:create` untuk B2B, atau `walk_in_sale:create` untuk walk-in) — **TERSEDIA (24 Agu 2026)**

**Headers:** `X-Idempotency-Key: <uuid>`

> **Varian multipart DICABUT.** Backend tidak pernah menerima berkas: klien meminta izin
> unggah (§17.1), meng-`PUT` isinya langsung ke penyimpanan, lalu mengirim URL hasilnya di
> sini. URL di luar terbitan server ditolak 400 `FILE_URL_INVALID`.

**Request:**
```json
{
  "context": "ACTIVITY",
  "activityId": "...",
  "walkInTripId": null,
  "foc": {
    "id": "8a1f6f5e-3c2d-4b1a-9e8d-7c6b5a4f3e2d",
    "items": [
      { "productId":"...", "qty":2 }
    ],
    "reason": "SAMPLE",
    "notes": "Sampel produk baru untuk dipajang",
    "photoUrls": ["https://.../foc/{tripId}/2026-08-24/{uuid}.jpg"],
    "createdTz": "Asia/Jakarta"
  }
}
```

> **`foc.id` datang dari KLIEN** (J8, §3.1a), dan letaknya di dalam `foc` — bukan di akar
> permintaan. Checkout tanpa FOC tidak melahirkan dokumen apa pun (yang terjadi hanya
> kunjungan berpindah status), jadi id di akar akan menjadi field yang pada kebanyakan
> kiriman tidak menunjuk apa-apa. Id yang sudah terpakai dibalas 409 `DUPLICATE_RESOURCE`.

> **Baris FOC TANPA `unitPrice`** (keputusan pemilik proyek, 24 Agu 2026). Berbeda dari slip
> §8.1, yang harganya dikirim lalu dicocokkan server dengan price code (D4). Nilai FOC
> (`totalValue`) adalah angka INFORMASI yang tak pernah ditagihkan ke siapa pun (§8.4b,
> §14.1); server menstempelnya dari **`products.base_price`** — untuk SELURUH FOC, kunjungan
> outlet maupun walk-in. Menolak checkout demi angka yang tidak menagih apa-apa berarti
> menahan kunjungan di lapangan tanpa sebab yang berarti.

**Tanpa FOC (bentuk yang paling LAZIM):**
```json
{
  "context": "ACTIVITY",
  "activityId": "...",
  "foc": null
}
```
atau body tanpa field `foc` sama sekali.

**Untuk walk-in:**
```json
{
  "context": "WALK_IN",
  "walkInTripId": "...",
  "walkInReceiptId": "...",
  "recipientName": "Ibu Sari",
  "recipientPhone": null,
  "foc": {
    "id": "...",
    "items": [{ "productId":"...", "qty":1 }],
    "reason": "BONUS",
    "photoUrls": ["https://.../foc/{tripId}/2026-08-24/{uuid}.jpg"],
    "createdTz": "Asia/Jakarta"
  }
}
```

**Validasi:**
- `context = ACTIVITY` → `activityId` wajib; kunjungannya harus milik sales pemegang token,
  masih `STARTED`, dan bukan `serviceType = CLOSED`.
- `context = WALK_IN` → `walkInTripId` wajib; `activityId` ignored.
- `foc.items.length >= 1` → minimal 1 `photoUrls`. Jika kosong → 400 `FOC_PHOTO_REQUIRED`.
- `foc.items` kosong / null / undefined → foto tidak diwajibkan, dan foto yang tetap dikirim
  ditolak 400 `VALIDATION_FAILED`.
- `foc.reason` wajib bila ada barang; `foc.createdTz` wajib id IANA yang sah.
- Produk yang tak ada di katalog ditolak 400 — melewatinya berarti barang keluar dari van
  tanpa satu baris pun yang mencatat apa yang keluar.
- Stok van cukup untuk setiap FOC item (422 `STOCK_INSUFFICIENT`).

**Response 200 (dengan FOC):**
```json
{
  "success": true,
  "data": {
    "context": "ACTIVITY",
    "activityId": "...",
    "activityStatus": "COMPLETED",
    "foc": {
      "id": "...",
      "docNo": "FC-0526-000001",
      "reason": "SAMPLE",
      "totalValue": 24000,
      "items": [
        { "productId":"...", "productName":"KSB 100g", "qty":2, "unitPrice":12000, "subtotal":24000 }
      ],
      "photos": [{ "id":"...", "photoUrl":"https://.../foc-evidence-1.jpg" }],
      "givenAt": "2026-05-30T15:30:00"
    }
  },
  "status": 200
}
```

**Response 200 (tanpa FOC, B2B):**
```json
{
  "success": true,
  "data": {
    "context": "ACTIVITY",
    "activityId": "...",
    "activityStatus": "COMPLETED",
    "foc": null
  }
}
```

**Side effect bila FOC ada**:
- Insert `foc_transactions` + auto-generate `doc_no` prefix `FC`; `id` dari klien bila
  dikirim, `created_tz` diwarisi `foc.createdTz`.
- Insert `foc_items` — `unit_price` diisi SERVER dari `products.base_price`, bukan dari body.
- Insert `foc_photos` per foto.
- Stock movement **`OUT` dari van, `toLocationId` null**, kondisi `GOOD` (J14),
  `ref_type = FOC`, `ref_id` = id FOC-nya. Barangnya keluar dari ledger — ia sudah menjadi
  milik penerima, sama seperti qty yang laku pada balance stock (§9.1).

**Side effect bila context=ACTIVITY**: activity status → `COMPLETED`, `completed_at` terisi.

> **200, bukan 201.** Yang dijawab endpoint ini adalah KEADAAN kunjungan yang berpindah;
> dokumen FOC yang mungkin ikut lahir adalah efek sampingnya, bukan sumber daya yang
> dialamati URL ini.

**Error 400 (FOC tanpa foto):**
```json
{
  "success": false,
  "message": "FOC dengan items wajib upload minimal 1 foto bukti",
  "errors": { "code": "FOC_PHOTO_REQUIRED" },
  "status": 400
}
```

**Error 400 (kunjungan sudah ditutup):**
```json
{
  "success": false,
  "message": "Kunjungan sudah ditutup; buka kunjungan baru untuk mencatat transaksi",
  "errors": { "code": "ACTIVITY_ALREADY_COMPLETED" },
  "status": 400
}
```

**Error 409 (id FOC dipakai dua kali):**
```json
{
  "success": false,
  "message": "FOC dengan id … sudah ada",
  "errors": { "code": "DUPLICATE_RESOURCE" },
  "status": 409
}
```

**Error 422 (stok kurang):**
```json
{
  "success": false,
  "message": "Stok van tidak cukup untuk FOC produk KSB 100g (qty 2, tersedia 1)",
  "errors": { "code": "STOCK_INSUFFICIENT" },
  "status": 422
}
```

### 10.A.2 GET `/foc-transactions` (`activity:read`) — **TERSEDIA (14 Agu 2026)**

Query — **SELURUHNYA opsional**: `?activityId=&tripId=&outletId=&reason=&dateFrom=&dateTo=&page=0&size=20`

> **Izinnya `activity:read`, bukan `dashboard:view_owner`** seperti tertulis di draf
> sebelumnya. FOC selalu lahir dari sebuah kunjungan (`foc_transactions.activity_id`),
> jadi hak membacanya adalah hak membaca kunjungannya. Mengunci ke `dashboard:view_owner`
> membuat kartu FOC di halaman detail kunjungan (UC-O-18a) hanya terlihat owner —
> pemegang `activity:read` lain membuka halaman yang sama tanpa kartu itu, dan tak ada
> yang menjelaskan kenapa.
>
> **Boleh dipanggil TANPA lingkup**, berbeda dari `/invoices`, `/activities`, dan
> `/quotations` yang mewajibkan `outletId` ATAU `tripId`. Bedanya disengaja: ketiganya
> adalah lensa per-outlet/per-trip, sedangkan ini **laporan** — "berapa banyak barang
> gratis keluar bulan ini" memang pertanyaan se-perusahaan, dan mewajibkan lingkup
> membuat laporannya mustahil tanpa menyebut trip satu per satu.
>
> `dateTo` **inklusif**: batas atasnya `dateTo + 1 hari` (eksklusif). Membandingkan
> `givenAt <= dateTo.atStartOfDay()` akan membuang seluruh FOC yang diberikan pada hari
> itu setelah pukul 00:00 — yakni semuanya.

**Response 200** — amplop `content` + `summary`, pola yang sama dengan `GET /expenses` (§12.2):

```json
{
  "content": {
    "content": [{
      "id": "...", "docNo": "FC-0826-900001",
      "activityId": "...", "outletId": "...", "outletName": "Toko Sumber Rejeki",
      "tripId": "...", "isWalkIn": false, "recipientName": null,
      "reason": "SAMPLE", "totalValue": 22000, "notes": "Contoh produk baru",
      "items": [{ "productId":"...", "productName":"Karak Kaliang 100g", "qty":2, "unitPrice":11000, "subtotal":22000 }],
      "photos": [{ "id":"...", "photoUrl":"https://.../foc-1.jpg" }],
      "givenAt": "2026-08-06T03:10:00",
      "givenByUserId": "...", "givenByUserName": "Fajri Khairan Masti",
      "createdTz": "Asia/Jakarta"
    }],
    "metadata": { "page":0, "size":20, "totalElements":4, "totalPages":1, "first":true, "last":true, "empty":false }
  },
  "summary": {
    "totalValue": 350000,
    "totalTransactions": 12,
    "byReason": { "SAMPLE": 200000, "PROMO": 100000, "BONUS": 50000 }
  }
}
```

**Tiga hal yang mudah salah dibaca:**

1. **`totalValue` adalah nilai INFORMASI, bukan pendapatan.** FOC tak pernah masuk
   hitungan penjualan mana pun (§8.4b, §14.1). Layar WAJIB mengatakannya — angka rupiah
   telanjang di halaman kunjungan terbaca sebagai penjualan tambahan.
2. **`summary` dihitung atas SELURUH hasil filter, bukan atas halaman yang tampil.**
   Menjumlahkannya di klien dari `content` akan melaporkan 20 baris pertama sebagai total
   periode, dan tak ada yang terlihat salah di layar.
3. **`byReason` PARSIAL** — hanya alasan yang benar-benar terpakai yang hadir. Periode
   tanpa satu pun `COMPLAINT_COMPENSATION` tidak membawa kuncinya. Alasan yang absen
   jangan dirender sebagai "Rp 0"; itu memberi kesan pernah ada padahal tidak.

`outletId`/`outletName` **null pada FOC walk-in** — DDL memaksanya lewat CHECK
`foc_walk_in_or_outlet`. Walk-in TETAP punya `activityId`: sejak `kind = WALK_IN` menjadi
sebuah activity, yang hilang cuma outletnya, bukan kunjungannya.

> **Catatan**: tidak ada endpoint POST untuk `/foc-transactions` standalone — semua pembuatan FOC harus melalui `POST /checkout`.

### 10.A.3 GET `/foc-transactions/{id}` — **TIDAK DIBUAT**

Sengaja tidak ada, bukan tertunda. `GET /foc-transactions?activityId=` sudah membalas
FOC **lengkap dengan items & photos** dalam satu permintaan, jadi endpoint detail hanya
akan menjadi jalan kedua menuju bentuk yang sama. Berbeda dengan
`GET /activities/{id}` — yang memang perlu ada karena halaman detail kunjungan tak boleh
menebak 404-nya dari "tidak ada di halaman ini".

## 11. Retur Barang (Swap)

> **§11.1–11.4 Refund DICABUT (14 Agu 2026).** Endpoint `POST /refunds`,
> `POST /refunds/{id}/approve`, `POST /refunds/{id}/reject`, `GET /refunds`, dan
> `GET /customer-credit-balances/{outletId}` **tidak ada** — bukan "belum dibuat".
> Tabelnya dibuang dari skema (DB_SCHEMA §3.9), izin `refund:create`/`refund:approve`
> dicabut dari katalog, prefix dokumen `RF` dihapus, dan `REFUND_NOT_PENDING` keluar dari
> katalog error (§16.2).
>
> **Sebabnya.** Refund sudah dikeluarkan dari cakupan 12 Agu 2026 karena retur
> penjualan langsung diselesaikan lewat **swap** (§11.5) — tukar barang, nol uang.
> Yang menuntaskan pencabutannya adalah `customer_credit_balances`: satu-satunya
> penulisnya adalah approve refund ber-metode `CREDIT`, sehingga tanpa refund ia
> selamanya nol — tetapi §13.1 tetap **mengurangkannya dari piutang**. Sebaris data yang
> mustahil ada karenanya tetap sanggup memperkecil piutang yang dipajang di layar.
>
> **Yang menggantikannya, per kebutuhan:**
> - barang diretur → **swap** (§11.5), atau **balance stock** untuk konsinyasi (§9);
> - penerimaan uang salah dicatat → **void receipt** (§8.6), wewenang Owner;
> - sistem ini **tidak punya** jalan mengembalikan uang ke outlet, dan tidak mengenal
>   deposit/penitipan uang dari outlet.

### 11.5 Swap — Tukar Barang (`swaps`)

Penukaran **1:1** atas retur direct-sale yang **sudah dibayar**: X unit rusak masuk van + X unit GOOD keluar
van, **nol uang**, invoice asal **tak berubah**. Bukan refund, bukan stock-in-slip baru.

#### POST `/swaps` (`quotation:create`, Sales) — *idempotent, multipart (foto wajib)*
**Form fields:** `data` (JSON) + `photos` (≥1 file, wajib).
```json
{
  "invoiceId": "<invoice direct-sale asal>",
  "outletId": "...",
  "tripId": "...",
  "activityId": "...",
  "notes": "Tukar 10 rusak dengan 10 baru",
  "items": [
    { "productId":"...", "qty":10, "returnedCondition":"SPOILED" }
  ]
}
```
Foto kosong → 400 `FOC_PHOTO_REQUIRED` (pola FOC). **Response 201:** `{ "id":"...", "items":[...] }`.
**Side effect** per item: movement **IN van** (qty, `returnedCondition`, `ref_type=SWAP`) + movement **OUT van**
(qty, `GOOD`, `ref_type=SWAP`), `ref_id`=swap.id. Tidak menyentuh invoice/receipt.

#### GET `/swaps` — Query: `?invoiceId=...&outletId=...&tripId=...`

---

## 12. Trip Expense

### 12.1 POST `/expenses` (`expense:create`)
Bisa di-call kapan saja selama trip status `IN_PROGRESS` (real-time, tidak harus tunggu tutup).

**Headers:** `X-Idempotency-Key`

**Request (JSON):**
```json
{
  "tripId": "...",
  "category": "FUEL",
  "amount": 250000,
  "spentAt": "2026-05-30T07:30:00",
  "notes": "Isi pertamax full tank di Sidempuan"
}
```

**Foto struk lewat PRESIGN, bukan multipart** (21 Agu 2026, melunasi TECH_DEBT T-17). Klien
meminta izin unggah `kind = EXPENSE` (§17.1), meng-`PUT` fotonya langsung ke penyimpanan, lalu
mengirim `publicUrl` hasilnya sebagai `photoUrl` di body JSON di atas — **satu berkas, jadi
field-nya string tunggal**, bukan larik. Server menolak URL yang bukan terbitannya sendiri
dengan **400 `FILE_URL_INVALID`** (§17.2).

~~Varian multipart yang sempat direncanakan~~ **DICABUT** — backend tidak pernah menerima berkas
sama sekali, dan bentuk kedua yang tampak sama tapi bekerja beda hanya menambah jalur yang harus
dipelihara berdampingan.

**Response 201:**
```json
{
  "id": "...",
  "docNo": "EX-0526-000001",
  "tripId": "...",
  "category": "FUEL",
  "amount": 250000,
  "photoUrl": "https://.../struk-bensin.jpg",
  "spentAt": "2026-05-30T07:30:00"
}
```

### 12.2 GET `/expenses` (`expense:read`)
Query: `?tripId=...&category=FUEL&dateFrom=...&dateTo=...`

> **Izin dikoreksi 12 Agu 2026.** Dulu `expense:create` — izin TULIS menjaga BACA,
> sehingga hak owner membaca rekap biaya kebetulan berasal dari hak MENCATATNYA dan
> keduanya mustahil dipisah. Padahal yang mencatat adalah sales di lapangan, sedangkan
> yang membaca rekapnya adalah owner di layar detail trip. `expense:read` diberikan ke
> OWNER + SALES_STAFF (V003 §9.11).

**Response 200:** list + aggregate per kategori:
```json
{
  "content": [{ "...":"..." }],
  "summary": {
    "totalAmount": 1500000,
    "byCategory": {
      "FUEL": 800000, "FOOD": 400000, "TOLL": 150000, "PARKING": 50000, "OTHER": 100000
    }
  }
}
```

---

## 13. Receivable

### 13.1 GET `/receivables` (`invoice:read`) — **TERSEDIA**
Query: `?outletId=...` (**wajib**).

**SELALU membalas satu objek**, termasuk untuk outlet yang belum pernah bertransaksi
(nol semua, `status: "PAID"`). Bukan 404: layar membedakan "belum ada transaksi" dari
"lunas" lewat `outstandingInvoiceCount`, dan 404 di sana terbaca sebagai kegagalan.

> **Revisi 10 Agu 2026 — tidak lagi memakai VIEW.** Angka ini dulu dibaca dari view
> `sales.receivables` (V004). View itu DIBONGKAR: sejak keputusan 8 Agu melarang view
> lintas modul, ia tersisa sebagai satu-satunya view agregat di sistem dan DEV_TASKS
> sendiri sudah menandainya "utang". Aturannya kini hidup di SATU query native di
> `ReceivableRepository.summarize` — `COUNT(...) FILTER`, `BOOL_OR`, dan `GREATEST`
> memang tak punya padanan di JPQL. `db-migration/V004__create_receivables_view.sql`
> ikut dihapus.

Aturannya, tidak berubah dari definisi lama: hanya invoice `UNPAID`/`PARTIAL` yang
dihitung berjalan; `status` = `OVERDUE` bila tagihan tertua lewat **30 hari**, `PAID` bila sisa nol,
`PARTIAL` bila ada yang dibayar sebagian, selain itu `PENDING`.

`outletName` diisi lewat `OutletClient` — perhitungannya sendiri tidak menyentuh schema
`master` sama sekali.

**Response 200:**
```json
{
  "outletId": "...",
  "outletName": "Toko Sumber Rejeki",
  "outstandingInvoiceCount": 3,
  "outstandingAmount": 540000,
  "oldestDueDate": "2026-04-15",
  "status": "OVERDUE"
}
```

### 13.1a GET `/receivables/aging` (`invoice:read`) — **TERSEDIA (14 Agu 2026)**

Daftar piutang SE-PERUSAHAAN beserta sebaran umurnya — layar `/owner/receivables`
(UC-O-20). Melunasi bagian `/receivables` dari TECH_DEBT T-4.

> **Endpoint TERPISAH, bukan §13.1 yang dilonggarkan.** `GET /receivables` tetap apa
> adanya: `outletId` wajib, balasannya satu objek, dan `PAID` termasuk jawaban yang sah.
> Menjadikan `outletId` opsional di path yang sama berarti satu URL dengan DUA bentuk
> respons — dan yang lebih tajam: daftar ini membuang outlet yang lunas (lihat di bawah),
> sehingga kartu piutang di `/owner/outlets/[id]` justru kehilangan datanya persis pada
> outlet yang sehat.

Query (**semuanya opsional**): `?outletId=` · `?status=PENDING|PARTIAL|OVERDUE` ·
`?dueBefore=YYYY-MM-DD` (jatuh tempo terlama **strictly before** tanggal itu) ·
`?bucket=DAYS_0_30|DAYS_31_60|DAYS_61_90|OVER_90` (outlet yang punya sisa > 0 di bucket
itu) · `?page=&size=` (baku 20).

**Aturan yang membentuk daftarnya:**

- **Daftar PEKERJAAN, bukan daftar outlet.** Outlet tanpa piutang tidak muncul sebagai
  baris bernilai nol (UC-O-20 Exception E1). Konsekuensinya `status` di sini hanya
  `PENDING`/`PARTIAL`/`OVERDUE` — **`PAID` mustahil**, berbeda dari §13.1 yang justru
  wajib bisa membalasnya.
- **Walk-in tidak pernah jadi baris** (`outlet_id IS NOT NULL` disaring eksplisit).
  Penjualan ke konsumen akhir berjalan quotation → invoice → receipt sekali jalan, jadi ia
  tak punya utang; baris ber-`outletId` null adalah baris yang tak bisa ditagih siapa pun.
  KPI "Total Piutang" §14.1 karena itu **tidak diubah**.
- **Status & ambang OVERDUE 30 hari IDENTIK dengan §13.1** — aturannya tetap satu, di
  `ReceivableRepository`.
- **Aging bucket mengikuti PRD FR-AR-04: umur sejak `invoices.issued_at`**, BUKAN sejak
  jatuh tempo. `age = CURRENT_DATE − issued_at::date`; `≤30` / `31–60` / `61–90` / `>90`.
  Invarian: Σ keempat bucket = `outstandingAmount`.
- **`daysOverdue` dihitung server** (`CURRENT_DATE − MIN(due_date)`, `null` bila belum
  jatuh tempo). Layar tidak menghitungnya sendiri: jam browser bisa berbeda dari jam
  server, dan yang memutuskan sebuah baris `OVERDUE` adalah server.
- **Urutan: jatuh tempo terlama dulu** (`ORDER BY MIN(due_date) ASC`) — definisi
  "paling mendesak" yang sama dengan ambang OVERDUE. Ditetapkan di query, bukan lewat
  `Pageable`; sort dari klien dibuang service supaya `ORDER BY` kedua tidak merusak
  native query.
- **`summary` dihitung DATABASE atas SELURUH hasil filter**, bukan atas halaman yang
  tampil, dan mengikuti saringan yang aktif. Layar DILARANG menjumlahkannya ulang dari
  `content`. Amplop `{ content, summary }` mengikuti pola §12.2 / §10.A.2.
- `outletName` lewat `OutletClient` BATCH per halaman; outlet yang sudah dihapus tetap
  punya baris, yang hilang hanya namanya.

**Response 200:**
```json
{
  "content": {
    "content": [{
      "outletId": "...",
      "outletName": "Toko Sumber Rejeki",
      "outstandingInvoiceCount": 3,
      "outstandingAmount": 540000,
      "oldestDueDate": "2026-04-15",
      "daysOverdue": 121,
      "status": "OVERDUE",
      "aging": { "days0To30": 200000, "days31To60": 240000, "days61To90": 100000, "over90": 0 }
    }],
    "metadata": { "page": 0, "size": 20, "totalElements": 12, "totalPages": 1 }
  },
  "summary": {
    "outletCount": 12,
    "totalOutstanding": 9800000,
    "days0To30": 5200000,
    "days31To60": 2100000,
    "days61To90": 800000,
    "over90": 1400000
  }
}
```

### 13.2 GET `/receivables/{outletId}/invoices` — **TIDAK AKAN DIBUAT (14 Agu 2026)**

Kebutuhannya (invoice apa saja yang masih beredar di satu outlet) dijawab
**`GET /invoices?outletId=…&status=UNPAID&status=PARTIAL`** — §8.4 menerima `?status=`
sejak 14 Agu 2026, dan halaman `/owner/receivables/[outletId]` memakainya.

Endpoint tersendiri ditolak karena ia jalur baca invoice KEDUA: aturan "mana yang
dianggap beredar" akan hidup di dua tempat, dan yang berikutnya mengubahnya pasti
memilih salah satu tanpa tahu yang lain ada.

### 13.3 GET `/customer-credit-balances/{outletId}` — **DICABUT (14 Agu 2026)**

Endpoint ini **tidak ada**. Saldo kredit outlet dihapus seluruhnya bersama refund (§11):
tanpa approve refund ber-metode `CREDIT` ia tak punya penulis, sehingga selamanya nol.
Kolom `creditBalance` & `netReceivable` ikut hilang dari §13.1 — tanpa kredit,
`netReceivable` selalu sama dengan `outstandingAmount`, dan dua angka yang wajib sama
adalah dua tempat yang bisa berbeda.

---

## 14. Dashboard, Forecast & Performance

### 14.1 GET `/dashboard/owner` (`dashboard:view_owner`) — **TERSEDIA**
Query: `?period=today|month|year` (opsional; baku `month`).

Layar pertama yang dilihat owner setelah login. Seluruh angkanya AGREGAT LINTAS MODUL yang
dirakit `DashboardServiceImpl` lewat interface `-client` tiap domain — reporting tidak
memiliki satu pun tabel yang dijumlahkan di sini.

> **Periode dihitung di WIB, bukan UTC.** Kolom waktu menyimpan UTC (DB_SCHEMA §1) dan
> layar menampilkannya sebagai WIB. Kalau batas "hari ini" diambil di UTC, penjualan
> pukul 00.00–07.00 WIB jatuh ke kemarin dan owner membaca total yang tidak cocok dengan
> tanggal invoice pada layar yang sama. Rentangnya setengah terbuka `[from, to)`.
> Satu-satunya tempat zona itu disebut: `DashboardPeriodRange`.

> **`period` tak dikenal TIDAK menghasilkan 400** — ia jatuh ke `month`, sama seperti
> `?period=` di luar 30/60/90 pada §14.4 dan sama seperti `parseDashboardPeriod` di
> frontend. Ini layar ringkasan; gagal total karena satu kata di URL lebih merugikan
> daripada memakai jendela baku.

> **`salesComparison` membandingkan jendela yang SAMA PANJANG**, bukan periode sebelumnya
> secara utuh: tanggal 11 Agustus dibandingkan dengan 1–11 Juli. Kalau utuh, chip delta
> akan berbunyi TURUN setiap awal bulan tanpa ada yang benar-benar turun. Ujung atasnya
> dipotong di awal periode berjalan supaya jendela 31 hari tidak menjulur dari Februari
> masuk ke Maret. Nilainya **`null`** bila periode pembanding tidak punya satu pun
> transaksi — "vs bulan lalu" tak bermakna saat bulan lalu kosong, dan persennya menjadi
> pembagian nol. `deltaAmount` & `deltaPercent` BOLEH negatif.

> **Bentuk `salesTrend` mengikuti periode:** `today` → 7 hari terakhir (harian, sengaja
> lebih panjang dari KPI-nya — satu batang tunggal bukan tren), `month` → tanggal 1
> sampai hari ini (harian), `year` → satu titik per bulan dari Januari sampai bulan
> berjalan (`date` = tanggal 1). Bulan yang belum datang tidak dibuat: batang nol untuk
> November di bulan Agustus terbaca sebagai penjualan yang anjlok. Hari/bulan tanpa
> transaksi tetap muncul sebagai `0`.

> **`totalCashOnHand` = Σ `receipts.cash_amount` − Σ `trip_closures.cash_deposited`**,
> sepanjang waktu (bukan per periode — "belum disetor" adalah SALDO). Transfer tidak
> ikut: uang yang masuk rekening tidak pernah perlu disetor. **Sekarang bernilai 0**
> karena sisi TULIS penjualan belum ada (TECH_DEBT T-2) sehingga kedua tabel masih
> kosong — itu angka yang benar untuk keadaan sekarang, bukan kegagalan membaca.

> **`lowStockItems` & `topProducts` DIPOTONG 5 baris; `lowStockCount` tetap menyebut
> jumlah seluruhnya.** Low-stock diurut menurut rasio `qty/threshold`, bukan qty mentah:
> sisa 5 dari ambang 10 lebih aman daripada sisa 8 dari ambang 100. `recentOrders`
> 5 baris; `outletName` berisi `"Walk-in"` untuk invoice tanpa outlet dan `"—"` bila
> outletnya sudah dihapus.

**Response 200:**
```json
{
  "totalSales": 28500000,
  "salesComparison": {
    "previousTotalSales": 26300000,
    "deltaAmount": 2200000,
    "deltaPercent": 8.4,
    "direction": "UP"
  },
  "totalReceivables": 8400000,
  "totalCashOnHand": 12500000,
  "activeTrips": 2,
  "topProducts": [
    { "productId":"...", "productName":"Keripik Sanjai 100g", "totalQty":1250, "totalRevenue":15000000 }
  ],
  "salesTrend": [
    { "date":"2026-05-21", "amount":1850000 },
    { "date":"2026-05-22", "amount":2100000 }
  ],
  "lowStockCount": 3,
  "lowStockItems": [{ "productId":"...", "name":"Karak Kaliang", "qty":12, "threshold":30 }],
  "recentOrders": [{ "id":"...", "docNo":"IN-0526-000050", "outletName":"...", "totalAmount":86000, "issuedAt":"...", "createdTz":"Asia/Jakarta" }],
  "topSales": [{ "salesUserId":"...", "salesName":"Fajri Khairan Masti", "totalSales":863500 }]
}
```

> **`topSales` ditambahkan 15 Agu 2026 (FR-PERF-04, UC-O-23).** Paling banyak 5 baris, urut
> `totalSales` menurun, dan **hanya sales dengan `totalSales > 0`** — batang bernilai nol
> bukan "sales teratas", ia hanya membuat grafik peringkat memajang orang yang belum
> menjual apa pun sebagai peserta peringkat. Periodenya mengikuti `?period=` dashboard
> (`today|month|year`), BUKAN periode §14.5 yang punya preset sendiri. Angkanya dirakit
> dari `TripPerformanceClient` + `SalesPerformanceClient` yang sama dengan §14.5 — bukan
> jalur baca kedua, supaya batang di dashboard dan baris di layar Performance tidak bisa
> berselisih. Array kosong berarti tak ada penjualan pada periode itu, dan kartunya di
> frontend MENGATAKAN itu alih-alih menghilang.
>
> **Satu beda yang disengaja dari §14.5: sales yang sudah KELUAR tetap bisa muncul di
> sini.** Namanya diambil `UserClient.getUsers` (yang memang mengembalikan user
> ter-soft-delete), bukan `listActiveByRole`. Kartu ini melaporkan apa yang TERJADI pada
> periode itu, dan membuang orangnya akan membuat total penjualan di kartu sebelahnya
> tidak cocok dengan jumlah batangnya. §14.5 justru kebalikannya — ia daftar PENILAIAN,
> dan orang yang sudah keluar tidak bisa dinilai lagi.

> **`role.id` ikut di `RoleSummary` sejak 13 Agu 2026** (§2.3 `/auth/me`, §2.1 login, §4.1
> `GET /users`). Sebelumnya hanya `name` + `permissions`, dan akibatnya panel "Ubah
> pengguna" terbuka dengan isian Peran KOSONG: pemilihnya mencocokkan berdasarkan id, dan
> id itu tidak pernah datang. Nama tidak bisa dipakai sebagai gantinya — ia bukan kunci,
> dan mencocokkan lewat nama melahirkan pemetaan kedua yang menyimpang saat peran
> di-rename. Perubahannya ADITIF: `roleSchema.id` di frontend memang sudah `.optional()`.

### 14.2 GET `/dashboard/warehouse` (`dashboard:view_warehouse`) — **TERSEDIA**
Tanpa query: gudang selalu bercerita tentang keadaan SEKARANG.

Izinnya **berbeda** dari §14.1 dan tidak saling membuka: staf gudang tidak berhak membaca
omzet maupun piutang, dan `dashboard:view_owner` sendirian tidak membuka layar ini.

> **`totalStockValue` = Σ (qty `GOOD` di lokasi WAREHOUSE × `products.base_price`).**
> Dikalikan di `DashboardServiceImpl` karena qty milik modul stok dan harga milik modul
> master — tidak ada tempat di database yang boleh mempertemukan keduanya. Barang rusak
> dan stok yang sudah di van/cargo tidak ikut: keduanya bukan persediaan yang ada di rak.
> Produk yang tidak dikenal (saldo tertinggal dari produk terhapus) dilewati.

> **`todayMovements` menghitung BANYAKNYA KEJADIAN, bukan jumlah barang** — pertanyaannya
> seberapa sibuk gudang, dan satu kiriman 500 bungkus bukan 500 kali kerja. Batas "hari
> ini" memakai definisi WIB yang persis sama dengan §14.1. `TRANSFER` tidak punya
> kolomnya sendiri: perpindahan antar lokasi internal bukan barang masuk maupun keluar.

> **`lowStockItems` identik isinya dengan `GET /stock/balances/low-stock`** (§5.3) —
> mendelegasikan ke jalur yang sama, bukan mengulang perbandingan qty &lt; ambang, supaya
> dua layar tidak pernah menampilkan daftar yang berbeda. Dipotong 5 baris seperti §14.1.
> `recentMovements` 10 baris terbaru, `productName` dilabeli lewat `ProductClient`.

> **Tidak ada `lowStockCount` di sini**, berbeda dari §14.1 — dan itu bukan kelalaian yang
> perlu ditambal. Konsekuensinya bagi klien: `lowStockItems` sudah terpotong 5, jadi layar
> **tidak boleh menyebut totalnya** dari panjang array itu (`/warehouse/dashboard`
> menautkan ke `/warehouse/stock/balances` alih-alih mengarang angka).

> **`recentMovements` sengaja bentuk RAMPING** — tanpa `docNo`, lokasi asal/tujuan,
> kondisi, maupun catatan. Dua akibat yang harus diketahui klien: dokumen penyebabnya
> hanya bisa disebut lewat label `refType` (tak bisa ditelusuri ke nomornya), dan **arah
> `ADJUSTMENT` tidak dapat ditentukan** — `qty` selalu positif, sedangkan yang membedakan
> selisih-lebih dari selisih-kurang hanyalah pasangan lokasi yang tidak dikirim di sini.
> Klien yang butuh keduanya memakai `GET /stock/movements` (§9).

**Response 200:**
```json
{
  "totalProducts": 18,
  "totalStockValue": 245000000,
  "todayMovements": { "in": 8, "out": 15, "adjustment": 1 },
  "lowStockItems": [{ "productId":"...", "name":"Karak Kaliang", "qty":12, "threshold":30 }],
  "recentMovements": [
    { "id":"...", "productId":"...", "productName":"Keripik Sanjai 100g", "qty":20,
      "movementType":"OUT", "refType":"QUOTATION", "createdAt":"...",
      "createdTz":"Asia/Jakarta" }
  ]
}
```

### 14.3 GET `/dashboard/sales` (`dashboard:view_sales`) — **TERSEDIA (15 Agu 2026, dirombak 19 Agu 2026)**

**Tanpa query parameter.** Layar ini POTRET TRIP YANG SEDANG DIJALANI, bukan laporan
periode — `?period=` dicabut 19 Agu 2026 beserta seluruh jejaknya.

> **Kenapa `?period=` dibuang padahal sempat ada.** Seluruh angka di sini berlingkup trip,
> sementara pemilih periode di atasnya membuat layar terbaca sebagai laporan. Yang
> memutuskan: kartu kunjungan memajang `outletsVisited` di atas `routeOutletCount` sebagai
> pecahan, dan dengan periode `today` pembilangnya harian sedangkan penyebutnya se-trip —
> "3 dari 30" pada sales yang sudah mendatangi 15 outlet bukan sekadar membingungkan, ia
> SALAH, dan berselisih dengan `outletsToVisit` di sebelahnya yang memang se-trip. Pecahan
> yang dua sisinya berbeda lingkup tidak bisa diselamatkan oleh label.

> **Identitas sales dari token, tidak pernah dari parameter** (`Authentication.getName()`,
> pola `GET /trips/current`) — sales secara konstruksi mustahil menanyakan dashboard orang
> lain. OWNER memegang semua izin sehingga ia BOLEH memanggil endpoint ini dan menerima
> dashboard atas DIRINYA sendiri (nol, `activeTrip` null). Itu keputusan sadar: menolaknya
> menuntut backend menggating lewat NAMA PERAN, sedangkan repo ini menggating lewat izin
> granular.

**Response 200:**
```json
{
  "activeTrip": { "id":"...", "routeName":"Rute Aceh", "status":"IN_PROGRESS",
                  "currentDay":3, "totalDays":14 },
  "totalSales": 4850000,
  "totalCollected": 3100000,
  "cashOnHand": 1250000,
  "totalExpense": 640000,
  "outstandingReceivablesOutlets": 8200000,
  "newDebt": 1750000,
  "outletsVisited": 15,
  "outletsVisitedToday": 3,
  "routeOutletCount": 30,
  "outletsToVisit": 15
}
```

> **`totalSales` dihitung dari QUOTATION trip ini, bukan invoice.** Artinya ia "barang yang
> KELUAR ke outlet", bukan "uang yang ditagihkan": konsinyasi yang dititipkan tapi belum
> laku ikut terhitung. Dipilih begitu karena yang ditanyakan sales di lapangan adalah
> seberapa banyak yang sudah ia bongkar dari van. Quotation yang batal tidak pernah ikut.

> **`cashOnHand` adalah BAGIAN dari `totalCollected`, bukan tambahannya** — ia potongan
> tunainya saja. Transfer tidak pernah singgah di tangan sales, sehingga yang harus disetor
> saat tutup trip persis angka ini. Dua angka bersebelahan yang saling memuat akan
> dijumlahkan pembacanya bila layar tidak mengatakan hubungannya.

> **`newDebt` adalah BAGIAN dari `outstandingReceivablesOutlets`,** dengan hubungan yang
> sama. Yang di luar: seluruh tagihan belum lunas milik sales ini, LINTAS TRIP — piutang
> tidak berhenti ada karena tripnya sudah ditutup, dan justru tagihan lama itulah yang harus
> ditagih saat melewati outletnya lagi. Yang di dalam: invoice yang TERBIT pada trip ini dan
> belum dibayar, yaitu akibat penjualan hari-hari ini.

> **Invarian yang WAJIB dipegang: `outletsVisited + outletsToVisit == routeOutletCount`.**
> Keduanya diturunkan dari HIMPUNAN yang sama — outlet rute dikurangi outlet yang sudah
> didatangi — bukan dari dua perhitungan terpisah. Karena itu `outletsVisited` adalah
> IRISAN dengan rute: memakai semua outlet yang dikunjungi akan membuat kunjungan ke outlet
> di luar rute (mis. outlet baru UC-S-05) menambah pembilang, dan pecahannya berhenti cocok
> dengan sisa di sebelahnya.

> **`outletsVisitedToday` sengaja TIDAK dibatasi rute**, berbeda dari `outletsVisited`. Ia
> dipajang layar sebagai angka POLOS tanpa penyebut, jadi mustahil disalahbaca sebagai
> bagian dari rute — dan kunjungan di luar rute tetap pekerjaan yang dikerjakan hari itu.
> Batas "hari ini" memakai definisi WIB yang sama dengan §14.1.

> **Kunjungan dicacah `COUNT(DISTINCT outlet_id)` atas activity `NORMAL` + `COMPLETED`.**
> Satu outlet boleh punya beberapa activity dalam satu trip (tutup saat pergi, buka saat
> pulang), sehingga `COUNT(*)` melaporkan kunjungan lebih banyak daripada outlet yang
> benar-benar dilayani. Kunjungan yang DIBATALKAN tidak dihitung — `CANCELED` berarti
> "catatan ini keliru", bukan "kunjungannya gagal".

> **Muatan van TIDAK ada di endpoint ini, dan itu keputusan modularitas.** Aplikasi mobile
> membacanya langsung dari modul stok (`GET /stock/balances?locationId=<vanLocationId>`,
> izin `stock:view` yang memang sudah dipegang sales sejak V003). Menariknya ke sini berarti
> `snack-reporting` memikul dependensi baru ke `snack-stock` demi satu kartu, dan modul
> berhenti bisa dipisah jadi runtime sendiri (TECH_DEBT T-16) tanpa membongkar dashboard.
> Bonusnya di lapangan: isi van tersimpan di cache SQLite perangkat, sehingga tetap terbaca
> saat sales menawarkan barang tanpa sinyal — yang mustahil bila ia hanya hidup selama
> dashboard terbuka.

> **Batas ketelitian selama TECH_DEBT T-2 belum lunas:** `totalSales`, `totalCollected`,
> `cashOnHand`, dan `newDebt` bernilai 0 karena quotation, invoice, dan kuitansi lapangan
> belum bisa lahir dari aplikasi. Itu angka yang BENAR untuk keadaan sekarang, bukan
> kegagalan membaca — dan layar mobile menjelaskan sebabnya, lalu keterangan itu hilang
> sendiri begitu salah satu angkanya terisi.

> **Yang DIBUANG 19 Agu 2026 beserta `?period=`:** `todaySales`, `monthSales`,
> `myOutstandingReceivables` (diganti `outstandingReceivablesOutlets`), `topProductsByMe`,
> dan `recentOrders`. Dua yang terakhir dicabut karena dashboard sales adalah potret KEADAAN
> trip, bukan laporan riwayat; daftar produk terlaris dan invoice terakhir milik layar
> laporan yang belum ada, dan kartu yang dijamin kosong sampai T-2 mendarat hanya menempati
> ruang di layar yang paling sering dibuka.

> **Jumlah antrean outbox TIDAK ada di sini** — ia murni lokal di perangkat, dan server
> tidak pernah tahu ada berapa mutasi yang belum terkirim. Justru saat sinyal mati angka itu
> paling berarti, dan saat itulah endpoint ini tak bisa dihubungi sama sekali.
### 14.4 GET `/forecast/products` (`forecast:view`)
Query: `?period=30|60|90&productId=` (`productId` opsional; tanpa itu seluruh produk aktif).
`period` di luar 30/60/90 jatuh ke 30 — ini layar ringkasan, dan gagal total karena satu
angka di URL lebih merugikan daripada memakai jendela baku.

> ⚠️ **Arti `movingAverage30` selama modul sales belum ada.** Tidak ada baris invoice untuk
> dihitung, jadi "terjual" diukur dari stok yang KELUAR ke outlet (`movement_type = OUT`,
> `ref_type` `QUOTATION`/`FOC`; `SWAP` tidak ikut karena menukar barang bukan menambah
> permintaan). Konsekuensinya konsinyasi yang dititipkan tapi belum laku ikut terhitung dan
> retur belum mengurangi — angkanya cenderung **lebih besar** dari permintaan sebenarnya,
> dan saran produksinya ikut condong berlebih. Saat modul sales jadi, sumbernya pindah ke
> `invoice_items` (DEV_TASKS).
>
> Datanya diambil lewat interface `-client` (`StockForecastClient`, `ProductClient`), BUKAN
> view lintas modul: view mengunci reporting dan stock ke satu database, sedangkan client
> tetap benar bila salah satu modul kelak dipindah ke schema/database/service tersendiri.

`movingAverage30` dan `estimatedDaysCover` keduanya **INTEGER** — backend sudah membulatkan
di sumbernya (`Math.ceil` untuk rata-rata supaya 0,4/hari tidak jatuh ke 0 lalu terbaca
"aman selamanya"; pembagian integer untuk daysCover). Kontrak zod-nya `.int()` sejak
12 Agu 2026; sebelumnya longgar, dan kelonggaran itu tidak melindungi backend melainkan
membiarkan fixture mock berdesimal memajang "0,34 hari" yang mustahil muncul di sini.

`estimatedDaysCover` = `sellableQty / movingAverage30`, dibatasi **999** untuk produk yang
praktis tak pernah terjual. Angka itu **SENTINEL**, bukan hari. Layar `/owner/forecast`
menerjemahkannya jadi **"belum ada penjualan"** (bukan "—", dan bukan "999 hari" yang akan
berbunyi "stok aman 2,7 tahun" pada produk berstok NOL). Dengan seed apa adanya SELURUH
produk berada di keadaan ini, jadi ia bukan kasus pinggiran.

`reorderSuggestion` hanya muncul saat stok sudah **di bawah** `low_stock_threshold`; jumlahnya
= kekurangan sampai ambang + kebutuhan satu periode ke depan.

**Response 200:**
```json
[
  {
    "productId":"...",
    "productName":"Keripik Sanjai 100g",
    "movingAverage30":42,
    "currentStock":1200,
    "estimatedDaysCover":28,
    "reorderSuggestion": null
  },
  {
    "productId":"...",
    "productName":"Karak Kaliang 100g",
    "movingAverage30":35,
    "currentStock":12,
    "estimatedDaysCover":0,
    "reorderSuggestion": { "qty":500, "urgency":"HIGH" }
  }
]
```

### 14.5 GET `/performance/sales` (`performance:view`) — **TERSEDIA (15 Agu 2026)**

Peringkat sales menurut beberapa KPI sekaligus, dasar penilaian berkala & insentif —
layar `/owner/performance` (UC-O-23, FR-PERF-01/02).

Query (**semuanya opsional**): `?period=today|week|month` (baku `month`) ·
`?dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD` · `?sortBy=` · `?order=asc|desc` (baku `desc`).

`sortBy` menerima `totalSales` (baku), `invoiceCount`, `outletVisited`, `focValue`,
`expenseTotal`, `marginTrip`, `avgActivityDurationMinutes`, `outstandingReceivable`,
`tripCount`, `salesName`.

**Aturan yang membentuk daftarnya:**

- **Sebuah dokumen milik sales PEMILIK TRIP-nya** (`trip.trips.sales_user_id`), bukan milik
  pembuatnya. `invoices` memang punya `created_by_user_id` dan `foc_transactions` punya
  `given_by_user_id`, tetapi memakai keduanya berarti dua definisi "sales" hidup
  berdampingan di satu layar — dan biaya perjalanan tidak punya pilihan lain sama sekali
  (`trip_expenses` hanya tahu `trip_id`). Satu definisi untuk seluruh kolom.
- **Daftar ORANG, bukan daftar pekerjaan** — berbeda dari §13.1a. Setiap `SALES_STAFF` yang
  AKTIF muncul sebagai baris, termasuk yang seluruh angkanya nol: yang dicari owner saat
  menilai justru siapa yang tidak bergerak, dan baris yang hilang tak bisa dibedakan dari
  orang yang tidak ada. Sales ter-nonaktifkan/terhapus TIDAK muncul — orang yang sudah
  keluar tidak bisa dinilai lagi.
- **`outletVisited` = `COUNT(DISTINCT outlet_id)`** dari activity `OUTLET_VISIT` +
  `service_type = NORMAL` + `status = COMPLETED`. Satu outlet boleh punya beberapa activity
  dalam satu trip (tutup saat pergi, buka saat pulang, V011), jadi `COUNT(*)` akan
  melaporkan kunjungan lebih banyak daripada outlet yang benar-benar dilayani. Angka
  distinct juga **tidak boleh dilipat dari hasil per-trip** — outlet yang disinggahi dua
  trip akan tercacah dua kali; karena itu `SalesPerformanceClient` menerima peta
  grup→`tripIds` dan menghitungnya per grup.
- **Walk-in ikut di `totalSales`, `invoiceCount`, `focValue`, dan `outstandingReceivable`**
  (`trip_id`-nya NOT NULL, jadi pemiliknya jelas), tetapi mustahil ikut di `outletVisited`
  sebab ia memang tak punya outlet. Ini berbeda dari §13.1a yang membuang walk-in — di sana
  yang dicari adalah baris yang bisa DITAGIH, di sini yang dicari adalah kerja sales.
- Invoice ber-status **`VOID` tidak pernah ikut** di kolom mana pun, aturan yang sama dengan
  §14.1.
- **`outstandingReceivable` adalah SALDO, bukan angka periode** — sisa tagihan dari seluruh
  trip sales itu sampai hari ini, apa pun kapan invoicenya terbit. Kolom ini karena itu
  TIDAK berubah saat periode diganti, dan layar mengatakannya. Piutang per-periode akan
  membuat sales yang menumpuk tunggakan lama tampak bersih setiap awal bulan, sekaligus
  berselisih dengan angka piutang di §13.1/§13.1a dan §14.1.
- **`marginTrip = totalSales − expenseTotal` dihitung SERVER dan BOLEH NEGATIF** — tipe
  integer bertanda, bukan "rupiah non-negatif". Trip yang biayanya melebihi penjualannya
  adalah keadaan nyata dan justru yang paling perlu terbaca.
- **`avgActivityDurationMinutes` `null`, bukan 0, bila tak ada kunjungan selesai.** Nol
  menit berarti kunjungan yang selesai seketika — keadaan yang berbeda, dan pada
  pengurutan ia akan menempatkan sales yang belum bekerja sebagai yang tercepat. Baris
  ber-`null` selalu diletakkan paling belakang, apa pun arah `order`.
- **`summary` dihitung server atas SELURUH sales**, bukan atas baris yang tampil; layar
  DILARANG menjumlahkannya ulang dari `content`. **`summary.outletVisited` adalah outlet
  unik SE-PERUSAHAAN** — satu perhitungan distinct atas gabungan seluruh trip, bukan
  penjumlahan kolom, sebab outlet yang dilayani dua sales hanya satu outlet.
  **`summary` sengaja TIDAK memuat `avgActivityDurationMinutes`**: rata-rata dari
  rata-rata bukan rata-rata.
- **Amplopnya `{ content, summary }` TANPA `metadata` paginasi** — satu-satunya daftar di
  kontrak ini yang begitu. Peringkat hanya bermakna bila seluruh barisnya terlihat
  sekaligus; begitu ia dipotong halaman, arti "peringkat 1" bergantung pada halaman mana
  yang sedang dibuka. Urutan tetap ditetapkan SERVER lewat `sortBy`/`order` supaya lima
  batang grafik dan lima baris teratas tabel tidak bisa berselisih.
- `period` maupun `sortBy`/`order` yang tak dikenal **jatuh ke nilai baku, bukan 400** —
  pola yang sama dengan §14.1 dan §14.4. `dateFrom`+`dateTo` (keduanya, dan hanya bila
  keduanya terisi) mengalahkan `period`; `dateTo` inklusif sebagai hari kalender. `dateTo`
  lebih awal dari `dateFrom` → **400 `VALIDATION_FAILED`**, sebab rentang terbalik bukan
  salah ketik yang bisa ditebak maksudnya.
- Batas periode dihitung di **WIB**, rentang setengah terbuka `[from, to)` — alasannya sama
  dengan §14.1, dan zonanya tetap disebut di satu tempat (`DashboardPeriodRange.ZONE`).
  `week` dimulai hari **Senin**.

> **Angkanya masih banyak yang nol, dan itu benar.** Sisi TULIS modul penjualan belum ada
> (TECH_DEBT T-2) dan `trip.trip_expenses` tak punya satu pun baris seed, sehingga
> `expenseTotal` = 0 dan `marginTrip` = `totalSales` untuk semua orang. Hanya satu trip
> ter-seed, milik satu sales, jadi sales kedua muncul sebagai baris nol. Ini keadaan yang
> benar untuk data yang ada, bukan kegagalan membaca — dan layar `/owner/performance`
> MENGATAKANNYA, dengan keterangan yang hilang sendiri begitu angkanya terisi.

**Response 200:**
```json
{
  "content": [
    {
      "salesUserId": "...",
      "salesName": "Fajri Khairan Masti",
      "tripCount": 1,
      "totalSales": 863500,
      "invoiceCount": 6,
      "outletVisited": 4,
      "focValue": 85000,
      "expenseTotal": 0,
      "marginTrip": 863500,
      "avgActivityDurationMinutes": 40,
      "outstandingReceivable": 285000
    }
  ],
  "summary": {
    "salesCount": 2,
    "periodFrom": "2026-08-01",
    "periodTo": "2026-08-15",
    "totalSales": 863500,
    "invoiceCount": 6,
    "outletVisited": 4,
    "focValue": 85000,
    "expenseTotal": 0,
    "marginTrip": 863500,
    "outstandingReceivable": 285000
  }
}
```

### 14.6 GET `/performance/sales/{userId}` (`performance:view`) — **TERSEDIA (15 Agu 2026)**

Rincian satu sales — layar `/owner/performance/{userId}` (UC-O-23, FR-PERF-03). Query
periodenya **identik** dengan §14.5 (`period`, `dateFrom`, `dateTo`); tanpa `sortBy`/`order`.

- `userId` yang bukan `SALES_STAFF` aktif → **404 `RESOURCE_NOT_FOUND`**. Halaman ini
  menilai orang, dan menilai akun gudang atau akun yang sudah keluar bukan penolakan izin
  melainkan halaman yang memang tidak ada.
- `kpi` berisi delapan angka yang sama persis dengan baris §14.5, termasuk
  `outstandingReceivable` yang tetap SALDO.
- `trips` = trip milik sales itu yang **beririsan** dengan periode, terbaru dulu, tidak
  dipotong. Aturannya satu: `planned_start_date` masih di dalam periode **DAN**
  (`actual_end_at` kosong **ATAU** belum lewat awal periode). Batas atasnya diambil dari
  **hari terakhir yang benar-benar termasuk periode** — bukan dari tanggal batas atas yang
  eksklusif, sebab pada rentang custom batas itu sudah jatuh sehari sesudah `dateTo` dan
  akan menarik masuk trip yang berangkat di luar rentang. Agregat per trip memakai jalur
  yang sama dengan §14.5.
- Ketiga daftar dokumen dipotong **20 terbaru** masing-masing dan disaring oleh stempel
  waktunya sendiri (`issued_at` / `given_at` / `spent_at`) di dalam `[from, to)`. Layar
  menyebutkan bahwa yang tampil 20 terbaru — daftar yang diam-diam terpotong terbaca
  sebagai daftar yang lengkap.
- `outletName` berisi `"Walk-in"` untuk dokumen tanpa outlet dan `"—"` bila outletnya sudah
  dihapus; `routeName` `"—"` bila rutenya hilang. Pola pelabelan §14.1, selalu BATCH.
- **Tidak ada satu pun field foto**, meski FR-PERF-03 menyebut "foto outlet": backend belum
  punya infrastruktur berkas sama sekali (TECH_DEBT T-13), jadi setiap field foto di sini
  dijamin kosong. Layarnya menyebutkan bahwa foto belum tersedia alih-alih memajang galeri
  kosong yang terbaca sebagai gagal muat.

**Response 200:**
```json
{
  "salesUserId": "...",
  "salesName": "Fajri Khairan Masti",
  "periodFrom": "2026-08-01",
  "periodTo": "2026-08-15",
  "kpi": {
    "tripCount": 1,
    "totalSales": 863500,
    "invoiceCount": 6,
    "outletVisited": 4,
    "focValue": 85000,
    "expenseTotal": 150000,
    "marginTrip": 713500,
    "avgActivityDurationMinutes": 40,
    "outstandingReceivable": 285000
  },
  "trips": [
    {
      "tripId": "...", "routeId": "...", "routeName": "Rute Aceh", "status": "IN_PROGRESS",
      "plannedStartDate": "2026-07-26", "actualStartAt": "2026-07-26T01:00:00Z",
      "actualEndAt": null, "createdTz": "Asia/Jakarta",
      "totalSales": 863500, "invoiceCount": 6, "expenseTotal": 150000, "marginTrip": 713500
    }
  ],
  "invoices": [
    { "id":"...", "docNo":"IN-0826-900004", "outletName":"Toko Sumber Rejeki",
      "totalAmount":135000, "paidAmount":0, "status":"UNPAID",
      "issuedAt":"2026-08-07T02:10:00Z", "createdTz":"Asia/Jakarta" }
  ],
  "focTransactions": [
    { "id":"...", "docNo":"FC-0826-900001", "outletName":"Toko Sumber Rejeki",
      "reason":"SAMPLE", "totalValue":45000,
      "givenAt":"2026-08-07T02:30:00Z", "createdTz":"Asia/Jakarta" }
  ],
  "expenses": [
    { "id":"...", "docNo":"EX-0826-900001", "category":"FUEL", "amount":150000,
      "spentAt":"2026-08-07T01:00:00Z", "createdTz":"Asia/Jakarta" }
  ]
}
```

---

## 15. Sync (Mobile Offline)

> **Design note — kenapa pull memakai endpoint AGREGAT `/sync/pull` (bukan per-resource)?**
>
> Ini **keputusan di lapisan sinkronisasi klien, bukan dipaksa arsitektur backend.** Backend Aneka
> granular per-resource dan sebenarnya bisa melayani kedua pola pull (agregat maupun per-resource +
> cursor). Yang menentukan pilihan adalah **bentuk/ukuran/laju-perubahan working-set klien + profil
> konektivitas**, bukan struktur backend.
>
> Untuk kasus sales Aneka, **agregat dipilih** karena:
> - **Working-set per-trip terbatas & bisa dirakit server** — satu sales pada satu trip hanya butuh
>   produk, outlet di route-nya, harga, trip aktif, invoice outstanding, dan receivable.
>   (`customerCreditBalances` dicabut 14 Agu 2026 bersama §11.)
>   Kecil dan bounded, jadi server dapat menyusunnya menjadi satu bundle "kebutuhan trip ini".
> - **Konektivitas lapangan buruk** (persona Sales, pelosok, sinyal 1 bar/hilang) — **satu round-trip
>   atomik** jauh lebih andal daripada 7+ request berurutan yang tiap-tiapnya titik gagal; hasilnya juga
>   snapshot konsisten pada satu `syncedAt` (tanpa referensi menggantung antar-koleksi).
> - **Kesederhanaan klien** — panggil sekali, timpa/merge cache; cocok untuk cakupan skripsi.
>
> **Trade-off yang diterima:** delta kasar (`?since=` global, bukan cursor per-koleksi) dan tak bisa
> refresh selektif satu koleksi. Bila working-set membengkak nanti, dapat ditingkatkan ke **hybrid**
> (agregat untuk full/initial pull + per-resource untuk refresh selektif) **tanpa rewrite**, karena sync
> engine sudah berlapis. **Push tetap per-endpoint** (§15.2) + `X-Idempotency-Key`, urutan dependency
> §15.3 — bukan `/sync/push` agregat.
>
> _(Sebagai pembanding: project referensi KasirMu justru memilih pull per-resource + cursor per-koleksi,
> karena working-set POS-nya besar & berubah beda-laju sehingga delta granular lebih hemat — profil klien
> berbeda. Lihat `E:\kasirmu\docs\architecture.md` §8.)_

### 15.1 GET `/sync/pull` — **TERSEDIA (15 Agu 2026)**
Paket data offline satu sales, dirakit `snack-platform` lintas modul (melunasi TECH_DEBT T-3).

**Izin: cukup TERAUTENTIKASI** — satu-satunya endpoint baca tanpa `@PreAuthorize`, dan itu
bukan kelalaian. Isinya bekal kerja pemilik token SENDIRI, dirakit dari trip miliknya sendiri;
tak ada satu pun di dalamnya yang belum menjadi haknya lewat endpoint lain. Izin tersendiri
hanya menambah satu cara sales gagal bekerja tanpa menutup apa pun.

**Identitas sales dari TOKEN, tidak pernah dari parameter** — pola yang sama dengan
`GET /trips/current` dan `GET /dashboard/sales`. Ini BENTUK, bukan penjagaan tambahan: tanpa
parameter yang bisa diisi, seorang sales secara konstruksi mustahil menarik pelanggan, piutang,
dan tagihan milik sales lain. `?salesUserId=` akan membuka kebocoran itu tanpa butuh satu pun bug.

**Query:** `?since=2026-05-25T00:00:00` (opsional)

> **`since` DITERIMA, tetapi TIDAK MENYARING apa pun. Server selalu mengirim potret PENUH.**
> Ini keputusan sadar, bukan delta yang belum jadi — jangan "memperbaikinya" tanpa membaca
> alinea ini. Delta yang benar menuntut DUA hal yang belum dipenuhi sistem ini: (1) `updated_at`
> yang benar-benar terawat di **setiap** tabel sumber — perubahan pada tabel yang luput tidak
> akan pernah sampai ke perangkat; dan (2) **tombstone** untuk baris yang dihapus — tanpa itu
> produk yang dinonaktifkan dan outlet yang ditutup menetap selamanya di ponsel, sebab "hilang
> dari hasil" tak bisa dibedakan dari "tidak berubah". Keduanya gagal DIAM-DIAM: tanpa galat,
> tanpa tanda di layar, hanya perangkat yang perlahan bercerita tentang dunia yang sudah tidak
> ada. Potret penuh berukuran puluhan kilobyte jauh lebih murah daripada risiko itu.
>
> Parameternya tetap diterima — dan klien **sudah mengirimnya sejak sekarang** — supaya delta
> bisa ditegakkan kelak tanpa mengubah bentuk permintaan maupun respons. Nilainya sengaja tidak
> diurai menjadi tanggal: mengurai sesuatu yang tidak dipakai hanya bisa melahirkan 400 atas
> parameter yang tak berpengaruh apa-apa.

> **Karena potretnya penuh, KLIEN wajib MENGGANTI isi cache-nya, bukan menimpanya
> (`replace`, bukan `upsert`).** Payload ini hanya memuat yang masih BERLAKU: invoice yang
> sudah lunas, outlet yang sudah melunasi, dan harga yang dicabut owner **menghilang** dari
> respons — bukan dikirim bernilai nol. Klien yang sekadar menimpa akan menyimpan ketiganya
> selamanya, dan ketiganya kesalahan uang yang tidak terlihat sebagai kerusakan: sales
> menagih tagihan yang sudah dibayar dan membacakan harga yang sudah tidak berlaku.
> Aplikasi mobile menegakkannya lewat `replace*` di `SyncCachePort`, dengan satu pagar —
> baris ber-`synced = false` (catatan yang lahir di perangkat dan belum terkirim, mis. outlet
> baru UC-S-05) tidak pernah ikut dibuang, sebab server memang belum bisa menyebutnya.
> **Bila `since` kelak benar-benar ditegakkan, aturan ini WAJIB ditinjau ulang bersamaan**:
> pada delta, "tidak disebut" berarti "tidak berubah", bukan "dihapus".

**Isi tiap koleksi**

| Koleksi | Isi |
|---|---|
| `products` | Seluruh produk **AKTIF** (`ProductClient.listActiveProducts`). |
| `outletsAssigned` | **Outlet di rute trip aktif ∪ outlet yang masih punya tagihan beredar milik sales ini.** Gabungan itu bukan kemewahan: invoice yang merujuk outlet yang tak ikut terunduh menghasilkan tagihan tanpa nama di layar piutang offline — persis kelas cacat yang membuat pull dirancang agregat. Piutang juga tidak lenyap saat trip berganti. **`contactPhone` ikut sejak 16 Agu 2026** (aksi "telepon" pada daftar rencana kunjungan); `latitude`/`longitude` sudah ikut sejak awal (aksi "navigasi"). Ketiganya BOLEH null — kolomnya opsional di master, dan layar yang menerima null **mematikan aksinya** alih-alih menawarkan panggilan ke nomor kosong atau peta ke koordinat yang tak ada. |
| `priceCodeItems` | Isi price code yang **benar-benar dipakai** `outletsAssigned` (lihat tiga pagar di bawah). |
| `activeTrip` | `TripClient.findCurrentForSales` — **satu-satunya definisi "trip yang sedang dijalani"** di sistem ini (larangan eksplisit T-3). `outletsInRoute` terurut `sequenceOrder`. `null` bila sales sedang di antara dua trip: keadaan NORMAL, bukan 404. |
| `outstandingInvoices` | Invoice `UNPAID`/`PARTIAL` pada **seluruh** trip milik sales ini, sepanjang waktu — invoice yang terbit tiga trip lalu tetap tanggung jawabnya. `VOID` tidak pernah ikut; `PAID` juga tidak (sisanya nol). |
| `receivables` | Rekap piutang untuk `outletsAssigned`. Outlet lunas **tidak muncul** — daftar PEKERJAAN, bukan daftar entitas. |
| `visitDocuments` | **Ditambahkan 23 Agu 2026; `receipts` dan `foc` menyusul 24 Agu 2026.** Dokumen kunjungan trip BERJALAN: `quotations` (slip, **termasuk yang sudah diretur**), `balances` (dikelompokkan per `(activityId, quotationId)`), `receipts` (kuitansi lapangan, **termasuk yang sudah `VOID`** — perangkat harus bisa BERHENTI mengaku sebuah tagihan sudah dibayar begitu kantor membatalkan penerimaannya; `activityId`-nya null pada kuitansi yang lahir di luar kunjungan, dan `allocations` ikut dikirim agar perangkat tak membagi sendiri uangnya), dan `foc` (barang gratis §10.A — `outletId` null pada walk-in). `quotations` & `balances` masing-masing membawa `photoUrls`. Objeknya selalu ada; trip yang belum menyerahkan apa pun membawa empat larik kosong. |

**Tiga pagar `priceCodeItems`** (menggantikan `outletProductPrices` yang sudah diratakan):
1. **Hanya price code yang dipakai** outlet yang ikut terkirim. Mengirim seluruhnya berarti
   membocorkan struktur harga golongan pelanggan yang tak satu pun outletnya dikunjungi sales ini.
2. **Tanpa `code`/`name`/`description`.** Perangkat menerima id + angka, bukan daftar golongan
   harga beserta aturannya — sales memang tidak diberi `price_code:read` (V003, UC-S-01 Alt Flow B).
3. **Aturan fallback §4.6 tetap hidup di server sebagai satu-satunya kebenaran.** Produk tanpa
   baris memakai `basePrice`; outlet tanpa `priceCodeId` memakai `basePrice` untuk seluruh produk.
   Baris yang ABSEN karena itu **punya arti dan tidak boleh ditambal** dengan baris "harga dasar"
   buatan — tanda itulah yang membuat perubahan harga dasar kelak ikut terasa di outlet itu.
   Klien memetakannya lewat `@anekasnack/calc` yang ber-test.

> **Kenapa bukan bentuk rata `outletProductPrices` lagi.** Bentuk lama berukuran
> (jumlah outlet × jumlah produk): ribuan baris pada **setiap** sinkron, di jaringan lapangan yang
> justru menjadi alasan sinkron dibuat satu panggilan. Bentuk price code berukuran puluhan, sebab
> harga memang ditetapkan per GOLONGAN pelanggan, bukan per toko (§4.6).

> **Saldo kredit DICABUT (14 Agu 2026, V011 §3.9).** `customerCreditBalances` beserta
> `creditBalance` dan `netReceivable` dibuang dari respons ini. Kolom cache yang tidak punya satu
> pun penulis bukan kolom kosong: `netReceivable` dulu MENGURANGKANNYA dari tunggakan, sehingga
> angka yang dibacakan sales di depan pemilik toko lebih kecil daripada yang sebenarnya ditagih.

**Response 200:**
```json
{
  "syncedAt": "2026-05-27T08:00:00",
  "products": [
    { "id":"...", "sku":"KSB-100G", "name":"Keripik Sanjai Balado 100g",
      "categoryId":"...", "basePrice":12000, "unit":"pcs", "isActive":true }
  ],
  "outletsAssigned": [
    { "id":"...", "code":"OTL-0001", "name":"Toko Sumber Rejeki",
      "address":"Jl. Ahmad Yani No. 12", "city":"Bukittinggi",
      "provinceId":"...", "provinceName":"Sumatera Barat",
      "latitude":-0.3055000, "longitude":100.3691000,
      "status":"ACTIVE", "priceCodeId":"...", "contactPhone":"081234567890" }
  ],
  "priceCodeItems": [
    { "priceCodeId":"...", "productId":"...", "price":11500 }
  ],
  "activeTrip": { "id":"...", "routeId":"...", "outletsInRoute":["...","..."] },
  "outstandingInvoices": [
    { "id":"...", "docNo":"IN-0826-000031", "tripId":"...",
      "outletId":"...", "outletName":"Toko Sumber Rejeki",
      "totalAmount":480000, "paidAmount":200000, "outstandingAmount":280000,
      "status":"PARTIAL", "issuedAt":"2026-08-07T02:30:00", "dueDate":"2026-08-21",
      "items":[
        { "productId":"...", "productName":"Keripik Sanjai Balado 100g",
          "qty":40, "unitPrice":12000, "subtotal":480000 }
      ],
      "createdTz":"Asia/Jakarta" }
  ],
  "receivables": [
    { "outletId":"...", "outstandingInvoiceCount":2, "outstandingAmount":280000,
      "oldestDueDate":"2026-08-21", "status":"PARTIAL" }
  ]
}
```

**Empat hal pada `outstandingInvoices` yang mudah salah bila ditiru**
- **`outletName` dan `items` adalah SNAPSHOT, dan keduanya bukan kenyamanan.** Bentuknya
  mengikuti `InvoiceResponse` (§8.4) apa adanya supaya klien tidak memelihara dua pembaca yang
  mirip untuk dokumen yang sama. Nama outlet ikut karena `outletId` saja tidak cukup: outlet yang
  kelak dihapus lenyap dari `outletsAssigned`, dan tagihannya terpajang sebagai baris tanpa nama —
  pekerjaan penagihan yang tak bisa dikenali dari layar mana pun. `items` ikut karena harganya
  adalah harga **saat dokumen terbit**: perangkat yang mencocokkan ulang `productId` dengan
  katalognya akan mencetak harga hari ini pada struk minggu lalu, dan selisih itu tidak pernah
  muncul sebagai galat — hanya sebagai pelanggan yang protes. `productName` boleh `null` (produk
  sudah dihapus); barisnya tetap ada.
- **`outstandingAmount` dihitung SERVER** (`totalAmount − paidAmount`). Ia definisi milik modul
  penjualan; dua tempat yang menghitungnya bisa menyimpang tanpa ada yang terlihat salah.
  `paidAmount` tetap wajib — ia masukan alokasi pembayaran offline.
- **`outletId` boleh `null`** (penjualan WALK-IN) dan **`dueDate` boleh `null`** (tunai) — yang
  terakhir BUKAN berarti jatuh tempo hari ini.
> **Kenapa `visitDocuments` ada, dan kenapa isinya melampaui trip berjalan.** Aplikasi mobile
> memajang riwayat PER KUNJUNGAN. Sebelum muatan ini, satu-satunya sumbernya adalah cache
> perangkat yang sedang dipakai — muatan lama hanya membawa slip yang masih TERBUKA, dan
> dokumen balance tak punya tabel cache sama sekali. Riwayat karena itu hidup hanya di
> perangkat yang mencatatnya, dan hilang permanen begitu sales ganti HP, memasang ulang
> aplikasi, atau menekan "Hapus data lokal" — termasuk saat dibutuhkan menjawab sanggahan
> outlet atas tagihannya.
>
> **Slip yang ikut BUKAN hanya milik trip ini.** Balance pada trip berjalan menutup slip
> konsinyasi yang lahir pada trip SEBELUMNYA — itu bentuk normalnya, sebab titipan dihitung
> pada kunjungan berikutnya. Membatasinya pada slip bertrip-sama membuat baris balance
> menyebut slip yang tak ada di perangkat, dan layar hanya bisa menulis "slip yang tidak
> diketahui" tepat pada dokumen yang paling perlu ditelusuri.
>
> **Kuitansi menyusul 24 Agu 2026**, dan alasannya sama dengan slip & balance — hanya
> taruhannya lebih besar: yang hilang di sini adalah UANG. Sales yang tak melihat pembayaran
> kemarin akan menagihnya lagi ke toko yang sudah membayar. Kuitansi `VOID` IKUT dan tidak
> boleh disaring: perangkat harus bisa BERHENTI mengaku sebuah tagihan sudah dibayar ketika
> kantor membatalkan penerimaannya, dan yang batal dihilangkan dari muatan meninggalkan
> perangkat dengan keadaan lama tanpa satu pun tanda bahwa keadaan itu sudah dicabut.
> `allocations` ikut dikirim, tidak disimpulkan perangkat: satu kuitansi bisa menutup
> beberapa tagihan (FIFO tertua lebih dulu), dan pembagian yang dihitung ulang di perangkat
> bisa berselisih dengan catatan kantor — pada dokumen yang justru dibacakan ke pemilik toko.
>
> **Barang gratis (`foc`) menyusul 24 Agu 2026** bersama `POST /checkout`, padahal FOC tak
> bernilai uang bagi siapa pun. Yang hilang bila ia absen bukan angka melainkan JAWABAN:
> pemilik toko yang bertanya "contoh yang kemarin itu berapa" tak bisa dijawab dari layar mana
> pun, dan pemberian kedua atas hal yang sama tak punya penahan. `totalValue` ikut dikirim
> supaya perangkat tidak menghitungnya ulang dari harga katalog HARI INI — harga dasar
> berubah, dokumen yang sudah terbit tidak — walau layar mobile memang tidak memajangnya sama
> sekali (keputusan pemilik proyek).
>
> **`photoUrls` pada `quotations` & `balances`** ikut di tanggal yang sama, dan hanya URL-nya
> — bukan berkasnya. Perangkat yang mengunduh salinannya sendiri di latar (§17.3) yang
> membuat bukti itu bisa dibuka tanpa jaringan.
>
> **Lingkupnya trip BERJALAN saja**, berbeda dari `outstandingInvoices` yang berlingkup
> sepanjang waktu. Piutang memang menuntut itu — tagihan lama tetap harus tertagih. Riwayat
> kunjungan tidak, dan membuka pintunya untuk seluruh trip akan mengirim seluruh riwayat
> sales lewat jaringan lapangan pada SETIAP sinkron. Penelusuran lintas-trip dilayani
> `GET /balance-stock` (§9.1a), yang memang berpaginasi.

- **`status` pada `receivables` ditetapkan SERVER** (`PENDING | PARTIAL | OVERDUE`, ambang 30 hari
  §13.1), bukan diturunkan perangkat dari `oldestDueDate`: jam perangkat lapangan bisa meleset
  atau sengaja diubah, dan yang memutuskan sebuah tagihan menunggak adalah server. `PAID` tidak
  pernah muncul di sini — barisnya lahir dari `GROUP BY` atas invoice beredar.

**Batas ketelitian.** Sisi TULIS modul penjualan belum lengkap (T-2 — checkout, walk-in, dan
swap masih tersisa), jadi `outstandingInvoices` dan `receivables` yang kosong berarti "belum ada
yang tercatat", bukan "gagal dibaca". Penerbitan invoice (§8.1, §9.1) dan pembayarannya (§8.5)
sudah mendarat, jadi keduanya kini terisi dengan sendirinya begitu ada trip yang berjalan.

### 15.2 Push: pakai endpoint mutating biasa

Mobile pakai endpoint POST/PUT/PATCH/DELETE normal dengan header `X-Idempotency-Key`. Tidak ada endpoint `/sync/push` khusus — setiap pending item di-push satu per satu menggunakan endpoint asli (`POST /quotations`, `POST /receipts`, dll.).

### 15.3 Sync Order
Push items dari pending queue dalam **urutan dependency**:

| # | Entity outbox | Endpoint |
|---|---|---|
| 1 | `OUTLET` | `POST /outlets` |
| 2 | `TOPUP_REQUEST` | `POST /topup-requests` |
| 3 | `CARGO_PICKUP` | `POST /cargo/shipments/{id}/pickup` |
| 4 | `ACTIVITY` | `POST /activities` |
| 5 | `QUOTATION` | `POST /quotations` |
| 6 | `RECEIPT` | `POST /receipts` — menunjuk `selectedInvoiceIds` yang lahir dari slip/balance di atasnya, jadi ia wajib menyusul keduanya |
| 7 | `EXPENSE` | `POST /expenses` |
| 8 | `ACTIVITY_PHOTO` | `POST /activities/{id}/photos` |
| 9 | `TITIP` | `POST /stock/titips` |
| 10 | `TITIP_PICKUP` | `POST /stock/titip-pickups` |
| 11 | `CHECKOUT` | `POST /checkout` |

Mobile assemble urutan ini berdasarkan tipe entity, lalu `created_at` lokal untuk entity
yang sama. Sumber kebenarannya `OUTBOX_PUSH_ORDER` di `packages/contracts/src/outbox.ts`,
dan enum-nya TERTUTUP — entity yang absen di sana secara harfiah tidak bisa diantrekan.

**Tiga aturan yang menentukan urutan itu** (empat entity §6 ditambahkan 13 Agu 2026):

1. **Stok MASUK van mendahului yang memakainya.** `CARGO_PICKUP` memindahkan barang dari
   `CARGO_IN_TRANSIT` ke van; dokumen penjualan di bawahnya mengurangi van yang sama.
   Dikirim terbalik, penjualan yang sah di lapangan ditolak 422 `STOCK_INSUFFICIENT` hanya
   karena urutan pengirimannya.
2. **Stok KELUAR van menyusul sesudahnya.** `TITIP` memarkir sisa muatan; menitipkan lebih
   dulu berarti barang yang baru saja terjual sudah tak ada di van.
3. **Dokumen turunan menyusul induknya.** `TITIP_PICKUP` menunjuk `titipId`, jadi ia harus
   SESUDAH `TITIP` — mengambil dari titipan yang belum tercipta adalah **404 permanen**,
   bukan gangguan sementara yang membaik bila diulang. Alasan yang sama menaruh
   `CARGO_PICKUP` sesudah `TOPUP_REQUEST`.
4. `CHECKOUT` tetap paling akhir karena ia menyelesaikan activity.

---

## 16. Error Codes

### 16.1 HTTP Status Codes

| Status | Arti |
|---|---|
| 200 | Sukses |
| 201 | Created (POST sukses) |
| 204 | Tidak dipakai — DELETE sukses mengembalikan 200 ber-envelope `ApiResponse` (§1.1) |
| 400 | Bad request (validation, format) |
| 401 | Unauthorized (token invalid/expired) |
| 403 | Forbidden (permission tidak cukup) |
| 404 | Not found |
| 409 | Conflict (idempotency body mismatch, duplicate) |
| 422 | Unprocessable Entity (business rule violation, mis. stok kurang) |
| 500 | Internal server error |

### 16.2 Error Code Catalog (di field `errors.code`)

| Code | HTTP | Message |
|---|---|---|
| `AUTH_INVALID_CREDENTIALS` | 401 | Email atau password salah |
| `AUTH_TOKEN_EXPIRED` | 401 | Token kadaluwarsa |
| `AUTH_TOKEN_INVALID` | 401 | Token tidak valid |
| `AUTH_REFRESH_INVALID` | 401 | Refresh token invalid atau sudah di-revoke |
| `AUTH_PLATFORM_NOT_ALLOWED` | **403** | Role tidak boleh login dari platform itu (§2.1). Satu-satunya kode `AUTH_*` yang bukan 401 — kredensialnya benar, dan login ulang dari perangkat yang sama akan gagal lagi selamanya |
| `RECEIPT_SPANS_OTHER_INVOICES` | 422 | Cancel activity tertahan: ada receipt yang juga melunasi invoice di luar activity ini (§7.4). Owner harus `POST /receipts/{id}/void` dulu |
| `RECEIPT_ALREADY_VOID` | 422 | Receipt sudah pernah di-void (§8.8) |
| `PERMISSION_DENIED` | 403 | Anda tidak punya akses ke resource ini |
| `RESOURCE_NOT_FOUND` | 404 | Data tidak ditemukan |
| `VALIDATION_FAILED` | 400 | Field validation gagal (lihat `errors`) |
| `IDEMPOTENCY_KEY_MISSING` | 400 | Header X-Idempotency-Key wajib untuk mutating request |
| `IDEMPOTENCY_KEY_INVALID` | 400 | Format idempotency key bukan UUID v4 |
| `DUPLICATE_RESOURCE` | 409 | Data dengan nilai unik yang sama sudah ada (nama kategori / SKU produk / kode outlet / email user — termasuk email milik user ter-soft-delete) |
| `STOCK_INSUFFICIENT` | 422 | Stok tidak cukup untuk operasi ini |
| `OUTLET_PENDING_APPROVAL` | 422 | Outlet belum disetujui owner, tidak bisa transaksi |
| `OUTLET_NOT_PENDING` | 422 | Outlet tidak dalam status PENDING_APPROVAL, tidak bisa di-approve |
| `OUTLET_HAS_OUTSTANDING_RECEIVABLE` | 422 | Outlet masih punya piutang berjalan. Lunasi seluruh tagihannya sebelum menghapus outlet ini (§4.5) |
| `OUTLET_HAS_ACTIVE_TRIP` | 422 | Outlet sedang jadi perhentian trip yang berjalan. Tunggu tripnya ditutup sebelum menghapus outlet ini (§4.5) |
| `TRIP_NOT_ACTIVE` | 422 | Trip tidak dalam status IN_PROGRESS |
| `QUOTATION_ALREADY_RETURNED` | 422 | Quotation sudah pernah di-balance |
| `OUTLET_HAS_OPEN_QUOTATION` | 422 | Outlet masih punya stock in slip yang belum di-balance (J10); pesannya menyebut `docNo` penghalangnya |
| `UNIT_PRICE_MISMATCH` | 422 | Harga kiriman klien tidak sama dengan harga efektif outlet (D4) |
| `RETURN_EXCEEDS_QUOTATION` | 422 | Retur melebihi isi slip; kelebihannya dicatat lewat menu Swap (J16) |
| `RETURN_ITEMS_INCOMPLETE` | 422 | Ada produk di slip yang belum dihitung sama sekali; isi 0 bila memang habis |
| `INVOICE_ALREADY_PAID` | 422 | Invoice sudah lunas, tidak bisa terima pembayaran lagi |
| `WALK_IN_PAYMENT_MISMATCH` | 400 | Walk-in sale wajib full payment |
| `RECEIPT_EVIDENCE_REQUIRED` | 400 | Bukti transfer wajib di-upload untuk transferAmount > 0 |
| `FOC_PHOTO_REQUIRED` | 400 | FOC dengan items wajib upload minimal 1 foto bukti |
| `CHECKOUT_INVALID_CONTEXT` | 400 | Context checkout harus ACTIVITY atau WALK_IN dengan ID yang valid |
| `ACTIVITY_ALREADY_COMPLETED` | 422 | Activity sudah di-checkout sebelumnya, tidak bisa di-checkout lagi |
| `FILE_URL_INVALID` | 400 | URL berkas tidak dikenali sistem; unggah ulang fotonya. Yang ditolak bukan hanya URL di luar bucket, melainkan juga key yang polanya menyimpang dan key milik **trip lain** (§17.2) |
| `DOC_NO_GENERATION_FAILED` | 500 | Gagal generate doc_no, coba lagi |

### 16.3 Idempotency Conflict (Optional Strict Mode)

Bila server di-enable strict mode `request_hash` check:

```json
{
  "success": false,
  "message": "Idempotency key sudah dipakai dengan request body berbeda",
  "errors": { "code": "IDEMPOTENCY_BODY_MISMATCH" },
  "status": 409
}
```

---

## 17. Penyimpanan Berkas (Foto Bukti)

**TERSEDIA (21 Agu 2026)** — melunasi TECH_DEBT T-13 dan T-17.

**Backend tidak pernah menerima berkas.** Klien meminta izin unggah berumur pendek, meng-`PUT`
isinya **langsung** ke object storage (MinIO), lalu mengirim URL hasilnya di body dokumen.
Karena itu **tidak ada satu pun jalur multipart di seluruh sistem** — bentuk multipart yang
sempat direncanakan §7.2, §10.A.1, §11.5, dan §12.1 **dicabut** dan diganti pola ini.

Akibat yang disengaja: foto sebesar apa pun tidak pernah melewati memori aplikasi, penyimpanan
yang sedang mati tidak menjatuhkan backend, dan sales bisa mengunggah bukti tanpa menahan
dokumennya.

### 17.1 POST `/files/presign` (`file:upload`)

**Bukan idempotent** — sengaja tidak menerima `X-Idempotency-Key`. Permintaan yang sama HARUS
menghasilkan key baru: dua foto berbeda yang berbagi satu kunci idempotensi akan berbagi satu
key objek dan saling menimpa. Lagi pula responsnya berumur pendek, jadi meng-cache-nya berarti
mengembalikan URL yang sudah mati kepada pemanggil berikutnya.

**Request:**
```json
{
  "kind": "FOC",
  "tripId": "...",
  "contentTypes": ["image/jpeg", "image/jpeg"]
}
```

| Field | Aturan |
|---|---|
| `kind` | `ACTIVITY` · `FOC` · `RECEIPT` · `SWAP` · `EXPENSE` · `QUOTATION` · `BALANCE`. Menentukan **awalan key**, jadi ia bagian kontrak — bukan penamaan folder |
| `tripId` | **WAJIB**, ikut ke dalam key dan dicocokkan saat URL-nya dikirim balik (§17.2) |
| `contentTypes` | 1–10 entri, satu per berkas. Hanya `image/jpeg` dan `image/png`; selain itu **400 `VALIDATION_FAILED`** |

**Response 200:**
```json
{
  "uploads": [
    {
      "uploadUrl": "http://localhost:9000/anekasnack/foc/<tripId>/2026-08-21/<uuid>.jpg?X-Amz-...",
      "publicUrl": "http://localhost:9000/anekasnack/foc/<tripId>/2026-08-21/<uuid>.jpg",
      "key": "foc/<tripId>/2026-08-21/<uuid>.jpg",
      "expiresAt": "2026-08-21T13:15:00Z"
    }
  ],
  "maxSizeBytes": 5242880
}
```

- `uploadUrl` — untuk `PUT`. **Berlaku 15 menit**, dan `Content-Type` ikut ditandatangani:
  meng-`PUT` dengan tipe berbeda ditolak penyimpanan. Jangan pernah disimpan.
- `publicUrl` — yang **masuk ke kolom bukti** dan dikirim balik di body dokumen. Permanen
  dengan sengaja: URL yang kedaluwarsa akan mati **di dalam cache SQLite perangkat**, tepat pada
  keadaan yang paling membutuhkannya.
- `maxSizeBytes` — batas per berkas (5 MB). Ditegakkan klien sebelum meminta izin; diumumkan di
  sini supaya batasnya punya SATU sumber.

**Mengunggah:**
```
PUT <uploadUrl>
Content-Type: image/jpeg
<isi berkas>
```
Tanpa header `Authorization` — tujuannya bukan API ini, dan menyertakan token ke sana berarti
mengirimnya kepada pihak yang tidak membutuhkannya.

### 17.2 Pola key & validasi URL

```
{jenis}/{tripId}/{YYYY-MM-DD}/{uuid}.{jpg|png}
```

Server **menolak** URL bukti yang tidak lolos ketiganya sekaligus (**400 `FILE_URL_INVALID`**):

1. berada di bucket yang ia kelola;
2. bentuk key sesuai pola di atas;
3. **segmen `tripId` sama dengan trip dokumen yang mengirimnya** — bukti milik kunjungan
   tetangga tidak bisa ditempelkan ke dokumen ini.

Tanpa pemeriksaan itu, `photoUrls` hanyalah teks bebas: apa pun yang berbentuk URL akan tersimpan
permanen sebagai "bukti", termasuk tautan ke server lain yang isinya bisa berubah kapan saja.

> **`QUOTATION` dan `BALANCE` ditambahkan 24 Agu 2026** sebagai jenis SENDIRI, bukan menumpang
> `ACTIVITY` — walau ketiganya lahir di kunjungan yang sama. Sebabnya ada di pemeriksaan nomor 2
> & 3 di atas: yang menolak bukti asing adalah kecocokan AWALAN key, jadi jenis yang dipakai
> bersama membuat satu URL foto sah untuk check-in, slip, MAUPUN balance sekaligus — dan pagar
> yang tersisa cuma `tripId`, yang sama untuk seluruh kunjungan hari itu.

Dua catatan yang mudah salah dibaca:

- **Tanggal di key memakai jam SERVER (UTC), bukan `createdTz` dokumen.** Izin terbit sebelum
  dokumennya ada, jadi zona pembuatannya belum diketahui. Foto yang diambil menjelang tengah
  malam WIB karena itu bisa mendarat di folder tanggal sebelumnya — diterima, sebab tanggal di key
  adalah alat penataan berkas, bukan sumber kebenaran waktu.
- **Nama berkas asli dibuang, diganti UUID v4.** Nama dari perangkat bisa memuat penyusun path
  dan saling menimpa antar-sales. UUID itu pula satu-satunya penjaga bucket yang sengaja dibuat
  **public-read**: objeknya bisa dibaca siapa pun yang memegang URL-nya, tetapi isi bucket tidak
  bisa didaftar.

### 17.3 Foto yang diambil offline

Foto disimpan di perangkat lebih dulu. Saat ada jaringan, urutannya **presign → unggah → baru
dokumennya dikirim**; URI lokal di payload antrean ditukar `publicUrl` sebelum dokumen berangkat,
dan payload yang sudah ditukar **disimpan** supaya percobaan berikutnya tidak mengunggah gambar
yang sama dua kali.

**Berkas lokalnya DIPERTAHANKAN sebagai salinan** setelah dokumennya diterima (24 Agu 2026,
keputusan pemilik proyek) — sebelumnya dibuang. Sebabnya sisi baca: bukti tersimpan di server
sebagai URL, dan tanpa jaringan `<Image>` yang menunjuknya gagal DIAM-DIAM, kotak kosong tanpa
keterangan. Justru sales yang offline-lah yang paling sering membukanya — menjawab sanggahan
pemilik toko atas barang yang dititipkan minggu lalu.

Perangkat karena itu memelihara cache foto sederhana, dan bentuknya mengikuti pola key §17.2:
nama berkas salinannya DITURUNKAN dari `{uuid}.{ext}` di ujung key, bukan disimpan sebagai peta
di database — peta itu akan menjadi sumber kebenaran KEDUA yang bisa menyimpang dari isi
direktori. Foto yang belum punya salinan (dokumen dari perangkat lain) **diunduh di LATAR
sesudah sinkron**: sinkron dinyatakan selesai begitu datanya masuk, dan satu unduhan yang gagal
tidak menjatuhkan sinkron yang datanya sudah benar. Salinan yang tak lagi disebut satu pun
dokumen di cache **disapu** sesudah tiap sinkron — muatan `/sync/pull` adalah potret PENUH trip
berjalan, jadi foto trip yang sudah ditutup hilang sendiri tanpa perlu ambang umur maupun
ukuran.

**Bentuk body TIDAK berubah demi berkas.** Trip tempat foto disimpan dicatat di **baris
antrean** perangkat (`photoTripId`), bukan di payload — ia keterangan tentang di mana berkasnya
tersimpan, bukan bagian dokumennya, dan sifatnya sama dengan kunci idempotensi yang juga tinggal
di baris itu. Server tetap menurunkan trip dari dokumennya sendiri (`/checkout` dari `activityId`,
`/activities/{id}/photos` dari activity-nya) saat memvalidasi URL, jadi tidak pernah ada dua
sumber untuk satu fakta.

Nilainya diisi **saat mengantre**, bukan dibaca saat push: antrean dikirim belakangan, dan sales
yang menutup trip malam hari lalu sinkron besok pagi — ketika trip baru sudah berjalan — akan
mengunggah seluruh fotonya ke trip yang salah lalu ditolak `FILE_URL_INVALID`, tanpa satu pun
cara memperbaikinya dari lapangan.

### 17.4 Konfigurasi

| Env | Arti |
|---|---|
| `S3_ENDPOINT` | Alamat penyimpanan yang dipakai **menandatangani** URL unggah. **Harus alamat yang dijangkau PERANGKAT** — bukan nama service compose. Salah isi di sini gagalnya di ponsel, bukan di backend, jadi tak meninggalkan jejak di log aplikasi |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | Kredensial penanda tangan |
| `S3_BUCKET` | Satu bucket untuk semua jenis; yang memisahkan adalah awalan key (default `anekasnack`) |
| `S3_PUBLIC_URL` | Basis URL BACA (default mengikuti `S3_ENDPOINT`) |
| `S3_PRESIGN_TTL` | Umur URL unggah (default `15m`) |
| `S3_MAX_SIZE` | Batas ukuran berkas (default `5242880`) |

---

## Lampiran

- **DB Schema**: lihat [DB_SCHEMA.md](DB_SCHEMA.md) untuk DDL lengkap & relasi tabel.
- **PRD**: lihat [PRD.md](PRD.md) untuk konteks bisnis & FR mapping.
- **PDD**: lihat [PDD.md](PDD.md) untuk arsitektur, UML, dan UI/UX.
