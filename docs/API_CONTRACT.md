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
  `dashboard.recentOrders[].createdTz` (§14.1) dan `recentMovements[].createdTz` (§14.2).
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
11. [Refund](#11-refund)
12. [Trip Expense](#12-trip-expense)
13. [Receivable](#13-receivable)
14. [Dashboard & Forecast](#14-dashboard--forecast)
15. [Sync (Mobile Offline)](#15-sync-mobile-offline)
16. [Error Codes](#16-error-codes)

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
        "permissions": ["outlet:approve", "refund:approve", "dashboard:view_owner", "..."]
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
        "permissions": ["outlet:approve", "refund:approve", "dashboard:view_owner", "..."]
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
| GET | `/categories` | Any logged-in | Paginated |
| POST | `/categories` | `product:create` | |
| PUT | `/categories/{id}` | `product:update` | |
| DELETE | `/categories/{id}` | `product:delete` | Soft delete |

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
SENGAJA bukan `product:*`: WAREHOUSE_STAFF memegang `product:create/read/update`,
sehingga price code yang menumpang keluarga produk berarti staf gudang bisa
menaikkan harga jual. V002 mengecualikan `price_code` dari aturan grant warehouse
maupun sales — praktisnya OWNER-only, termasuk GET.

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

#### POST `/production-batches` (`stock:movement`)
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

Bagian trip dan cargo menampung sejumlah perubahan dari pendalaman alur bisnis (Juli 2026). Endpoint barunya ada di beberapa tempat: permintaan top-up (§6.3), titip barang (§6.4), swap (§11.5), penolakan outlet (§4.5), serta bentuk packing list pada van loading dan cargo.

Stok van dikosongkan setiap trip. Van loading mengisi dari nol, dan saat trip ditutup gudang menghitung opname van, mengembalikan barang yang masih layak ke gudang, lalu mencatat barang rusak sebagai kerugian sampai van kosong. Opname van dilakukan gudang lewat `POST /stock/opnames` (dengan lokasi van dan trip terkait), bukan sales. Penutupan trip lewat `POST /trips/{id}/close` mencatat pencocokan setoran: sistem menghitung angka yang seharusnya disetor (tunai penjualan dikurangi biaya), lalu owner mencocokkannya.

Dokumen bulk — van loading, cargo, dan titip — memakai packing list. Tiap baris `items[]` mewakili satu kemasan berisi `{packageLabel, packageType, productId, condition, qty, weightKg}`, dan boleh ada beberapa baris untuk produk yang sama. Header cargo punya `totalWeightKg`. Untuk stok, jumlahnya digabung ke satuan pcs; penjualan, FOC, opname, dan pengambilan titip juga dalam pcs.

Titip barang (parkir stok, berbeda dari konsinyasi) dilakukan lewat `POST /stock/titips` — barang keluar dari van ke lokasi titip yang dibuat sesuai kebutuhan — dan diambil kembali lewat `POST /stock/titip-pickups`, boleh sebagian. Titip yang belum diambil tetap tercatat walau trip sudah ditutup. Ini menggantikan mekanisme cargo-titip yang lama.

Permintaan top-up lewat `POST /topup-requests`: sales mengajukan, gudang mendapat notifikasi, lalu memenuhinya lewat `POST /cargo/shipments`. Statusnya bisa terpenuhi penuh, sebagian, atau ditolak.

Swap (tukar barang atas penjualan langsung) lewat `POST /swaps` dengan foto wajib. Tiap item menghasilkan sepasang pergerakan stok: barang rusak masuk van, barang bagus keluar. Uang tidak berubah dan invoice asalnya tetap.

Beberapa hal lain. Konsinyasi dihitung pada trip berikutnya, jadi quotation yang masih menunggu bisa melintasi batas trip. Pembayaran (`POST /receipts`) berdiri sendiri tanpa perlu terikat kunjungan, sehingga boleh dilakukan sebelum atau sesudah checkout. Urutan kegiatan di outlet: check-in, balance stock, stock in slip, cetak dokumen, lalu checkout (FOC dan catatan). Untuk kasus khusus: invoice hanya bisa dibatalkan lewat pembatalan kunjungan; penolakan outlet lewat `POST /outlets/{id}/reject`; cargo tidak lagi punya status "tiba" tersendiri; kunjungan tidak lagi punya status "sedang berjalan"; refund tunai mengurangi kas saat diminta, sedangkan refund kredit berlaku saat disetujui.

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

#### GET `/trips`
Query: `?salesUserId=...&status=IN_PROGRESS&page=0`

#### GET `/trips/{id}`
Detail trip + ringkasan (total sales, total expense, dst.).

#### POST `/trips/{id}/van-loadings` (Warehouse, `stock:movement`)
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
Sistem menghitung `seharusnya_setor = Σ tunai penjualan − Σ expense − Σ refund CASH`; owner mencocokkan dengan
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

#### GET `/cargo/shipments` (`cargo:read`)
Query: `?tripId=...&status=IN_TRANSIT`

### 6.3 Permintaan Top-up (`topup-requests`)

> **Izin (dikoreksi 11 Agu 2026).** Bagian ini dan §6.4 dulu menyebut `trip:create` dan
> `stock:movement` — keduanya TIDAK dimiliki `SALES_STAFF`, jadi seluruh alur resupply
> di tengah rute akan 403 begitu controller-nya jadi. Diganti keluarga izin sendiri per
> domain (`topup:*`, `cargo:*`, `titip:*`, seed V003 §9.10), bukan dengan memberi sales
> `stock:movement`: izin itu juga membuka `POST /stock/movements` manual, yaitu
> kemampuan mengarang mutasi stok sesukanya. Pembagiannya meniru
> `refund:create` vs `refund:approve` — yang mengajukan dan yang memenuhi dipisah.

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

### 7.1 POST `/activities` (`activity:create`)
**Headers:** `X-Idempotency-Key`

Hanya untuk `kind = OUTLET_VISIT`. Walk-in tidak memanggil endpoint ini.

**Request:**
```json
{
  "tripId": "...",
  "outletId": "...",
  "serviceType": "NORMAL",
  "checkInLat": 5.5483,
  "checkInLng": 95.3238,
  "checkInAt": "2026-05-30T09:00:00"
}
```

`checkInLat`/`checkInLng` boleh `null` bila perangkat gagal mengunci GPS dalam 10 detik.
**Foto bukti juga opsional** (revisi FR-ACT-01b, 12 Agu 2026): mewajibkannya menghalangi
penjualan di tempat bersinyal buruk — persis tempat yang paling sering dikunjungi.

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

### 7.2 POST `/activities/{id}/photos` (multipart)
**Multipart fields:**
- `file` (image file, max 5MB)
- `caption` (optional)

**Response 201:**
```json
{ "id": "...", "photoUrl": "https://.../photo123.jpg", "capturedAt": "..." }
```

### 7.3 POST `/activities/{id}/complete`
**Body kosong.**

**Response 200:**
```json
{ "id": "...", "status": "COMPLETED", "completedAt": "..." }
```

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
barang dan refund mengurus pengembalian uang, sehingga receipt yang **salah input** tidak punya
jalan koreksi mana pun. Penggantinya:

> Cancel mem-void receipt yang alokasinya **HANYA** menyentuh invoice milik activity ini.
> Bila ada receipt yang juga melunasi invoice lain → **422 `RECEIPT_SPANS_OTHER_INVOICES`**
> beserta `doc_no` receipt penghalangnya.

Syarat "hanya" itu membuat dua kasus terpisah jadi satu aturan, karena bentuk datanya sendiri
yang membedakan:

| `kind` | Bentuk receipt-nya | Akibatnya |
|---|---|---|
| `WALK_IN` | Selalu tepat satu invoice milik activity itu, dan wajib lunas | Syarat selalu terpenuhi → sales bisa membatalkan sendiri di depan van |
| `OUTLET_VISIT` | Pembayaran berdiri di luar kunjungan (§8.5) dan lazimnya menyapu piutang lama | Syarat tidak terpenuhi → tertahan; owner harus `POST /receipts/{id}/void` dulu (§8.8) |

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

Belum tersedia: filter `?tripId=` dan `?status=` (menunggu layar yang memakainya).

---

## 8. Sales: Quotation, Invoice, Receipt

### 8.1 POST `/quotations` (Stock In Slip menu, `quotation:create`)
**Headers:** `X-Idempotency-Key`

**Request:**
```json
{
  "activityId": "...",
  "outletId": "...",
  "tripId": "...",
  "items": [
    { "productId":"...", "qty":20, "unitPrice":12000 },
    { "productId":"...", "qty":10, "unitPrice":10000 }
  ],
  "confirmWithInvoice": false,
  "notes": "Titip dulu, balance minggu depan"
}
```

**Field `confirmWithInvoice`**:
- `false` → mode konsinyasi: quotation `PENDING`, **tidak ada invoice**.
- `true` → mode direct sale: quotation `SUCCESS` + invoice auto-create.

**Response 201 (konsinyasi):**
```json
{
  "id": "...",
  "docNo": "SI-0526-000001",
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

**Side effect**: stock movement OUT van, IN ke outlet (logical). Pada direct sale, invoice + invoice_items snapshot dibuat.

### 8.2 GET `/quotations`
Query: `?outletId=...&status=PENDING&tripId=...&page=0`

### 8.3 GET `/quotations/{id}`
Detail dengan items.

### 8.4 GET `/invoices` (`invoice:read`) — **TERSEDIA**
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

Belum tersedia: filter `?status=`, `?dueBefore=`, dan daftar benar-benar TANPA lingkup
(membuka daftar tanpa lingkup berarti memutuskan bentuk paginasi & filternya sekarang,
tanpa layar yang mengujinya — TECH_DEBT T-4).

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

### 8.5 POST `/receipts` (Payment, `receipt:create`)

Multi-invoice allocation, sistem auto-alokasi FIFO oldest-first.

**Headers:** `X-Idempotency-Key`

**Request:**
```json
{
  "outletId": "...",
  "tripId": "...",
  "selectedInvoiceIds": ["...invoice-A", "...invoice-B", "...invoice-C"],
  "cashAmount": 200000,
  "transferAmount": 50000,
  "transferRef": "BCA-20260530-12345",
  "notes": "Bayar 3 invoice sekaligus",
  "evidenceUrls": ["https://.../transfer-proof.jpg"]
}
```

**Validation:**
- `cashAmount + transferAmount > 0` dan `<=` total outstanding dari selected invoices.
- Bila `transferAmount > 0` → `transferRef` wajib + minimal 1 evidence URL.

**Response 201:**
```json
{
  "id": "...",
  "docNo": "OR-0526-000001",
  "totalAmount": 250000,
  "cashAmount": 200000,
  "transferAmount": 50000,
  "transferRef": "BCA-20260530-12345",
  "receivedAt": "2026-05-30T14:00:00",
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

### 8.6 GET `/receipts`
Query: `?outletId=...&tripId=...&status=ACTIVE|VOID&dateFrom=...&dateTo=...&page=0`

Tanpa `status`, **keduanya dikembalikan**. Receipt `VOID` sengaja tidak disembunyikan:
ia bagian dari jejak audit, dan menyembunyikannya membuat pembatalan tak bisa ditelusuri.
Yang wajib mengabaikannya adalah perhitungan uang (§8.4b, §13, setoran trip §6.1).

### 8.7 GET `/receipts/{id}`
Detail receipt + allocations + evidences, termasuk `status`, `voidedAt`, `voidedByUserName`,
dan `voidReason` bila sudah di-void.

### 8.8 POST `/receipts/{id}/void` (`receipt:void`, **Owner only**) — **BELUM ADA**

Membatalkan sebuah penerimaan uang yang **salah dicatat**. Sebelum endpoint ini ada, tabel
`receipts` tidak punya status sama sekali: sekali tertulis ia permanen, dan satu-satunya
"koreksi" adalah membuat refund — yang mengarang kejadian *"pelanggan bayar lalu kami
kembalikan"* yang tak pernah terjadi, sekaligus mencemari laporan refund.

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

**Kenapa Owner-only.** Mengikuti pemisahan yang sudah berlaku untuk refund — sales
mengajukan, owner memutuskan. Membatalkan penerimaan uang sama sensitifnya dengan
mengembalikan uang. Void receipt **tidak menggerakkan stok**, jadi penyalahgunaannya tak
tertangkap opname van; rekonsiliasi setoran pun buta terhadapnya, sebab setoran-seharusnya
ikut turun sebesar receipt yang di-void.

**Error:**
- **422 `RECEIPT_ALREADY_VOID`** — sudah pernah di-void.
- **400 `VALIDATION_FAILED`** — `reason` kosong.

---

## 9. Balance Stock

### 9.1 POST `/balance-stock` (`balance_stock:create`)
**Headers:** `X-Idempotency-Key`

**Request:**
```json
{
  "activityId": "...",
  "quotationId": "...",
  "returnItems": [
    { "productId":"...", "qtyGood":2, "qtyObbf":3, "qtySpoiled":0 },
    { "productId":"...", "qtyGood":0, "qtyObbf":0, "qtySpoiled":1 }
  ],
  "notes": "Balance stock kunjungan kedua"
}
```

**Behavior tergantung quotation.status:**

#### 9.1.1 Quotation status = PENDING
- Sistem hitung qty laku per item = `qty_quotation - (qty_good + qty_obbf + qty_spoiled)` per produk.
- Auto-create Invoice untuk qty laku (items dengan qty > 0 saja).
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
- Tidak ada perubahan invoice. Tidak ada refund otomatis.
- Untuk pengembalian uang, sales bisa request refund via `/refunds`.

**Response 201:**
```json
{
  "activityStockReturnIds":["..."],
  "quotation":{"id":"...","status":"SUCCESS","isReturned":true},
  "invoice":null
}
```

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

**Checkout** adalah endpoint finalisasi flow penjualan di outlet (activity) atau walk-in. Endpoint ini:
- **Wajib di-call** setelah payment/walk-in selesai sebagai step akhir.
- Mencatat **FOC opsional** (bila sales memberikan barang gratis ke outlet/customer di step ini).
- Untuk B2B (activity): jika di-call, **menutup activity** (status → `COMPLETED`). Aktivitas yang sudah di-checkout tidak bisa diubah lagi.
- Untuk walk-in: hanya recording FOC bila ada; checkout tanpa FOC = no-op tetap valid.

**Aturan FOC wajib foto**:
- Bila `foc.items` kosong / tidak ada → **tidak perlu** foto.
- Bila `foc.items.length >= 1` → **wajib minimal 1 foto** (`foc.photoUrls.length >= 1` atau minimal 1 file di multipart `foc_photos`).

### 10.A.1 POST `/checkout` (`activity:create` untuk B2B, atau `walk_in_sale:create` untuk walk-in)

**Headers:** `X-Idempotency-Key: <uuid>`

**Request (JSON, dengan foto URL pre-uploaded — recommended untuk offline-friendly):**
```json
{
  "context": "ACTIVITY",
  "activityId": "...",
  "walkInTripId": null,
  "foc": {
    "items": [
      { "productId":"...", "qty":2, "unitPrice":12000 }
    ],
    "reason": "SAMPLE",
    "notes": "Sampel produk baru untuk dipajang",
    "photoUrls": ["https://.../foc-evidence-1.jpg"]
  }
}
```

**Alternatif multipart (upload foto langsung):**
```
POST /api/checkout
Content-Type: multipart/form-data
- payload (JSON di atas, tanpa photoUrls)
- foc_photos (file[]): minimal 1 file
```

**Tanpa FOC (skip):**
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
    "items": [{ "productId":"...", "qty":1, "unitPrice":25000 }],
    "reason": "BONUS",
    "photoUrls": ["https://.../foc-walkin.jpg"]
  }
}
```

**Validasi:**
- `context = ACTIVITY` → `activityId` wajib; `walkInTripId` ignored.
- `context = WALK_IN` → `walkInTripId` wajib; `activityId` ignored.
- `foc.items.length >= 1` → minimal 1 foto via `photoUrls` atau multipart `foc_photos`. Jika kosong → 400 `FOC_PHOTO_REQUIRED`.
- `foc.items` kosong / null / undefined → foto tidak diwajibkan.
- Stok van cukup untuk setiap FOC item.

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
- Insert `foc_transactions` + auto-generate `doc_no` prefix `FC`.
- Insert `foc_items` (snapshot product + qty + unit_price).
- Insert `foc_photos` per foto.
- Stock movement OUT van per item (ref_type = `FOC`).

**Side effect bila context=ACTIVITY**: activity status → `COMPLETED`.

**Error 400 (FOC tanpa foto):**
```json
{
  "success": false,
  "message": "FOC wajib upload minimal 1 foto bukti",
  "errors": { "code": "FOC_PHOTO_REQUIRED" },
  "status": 400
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

### 10.A.2 GET `/foc-transactions` (Laporan FOC, untuk Owner)
Query: `?tripId=...&outletId=...&salesUserId=...&dateFrom=...&dateTo=...&page=0`

**Response 200:** `PageResponse<FocTransactionDto>` + summary:
```json
{
  "content": [{ "id":"...", "docNo":"FC-0526-000001", "...":"..." }],
  "summary": {
    "totalValue": 350000,
    "totalTransactions": 12,
    "byReason": {
      "SAMPLE": 200000, "PROMO": 100000, "BONUS": 50000
    }
  }
}
```

> **Catatan**: tidak ada endpoint POST untuk `/foc-transactions` standalone — semua pembuatan FOC harus melalui `POST /checkout`.

### 10.A.3 GET `/foc-transactions/{id}`
Detail FOC + items + photos (read-only).

## 11. Refund

### 11.1 POST `/refunds` (`refund:create`)
Sales request refund.

**Headers:** `X-Idempotency-Key`

**Request:**
```json
{
  "invoiceId": "...",
  "refundMethod": "CASH",
  "tripId": "...",
  "reason": "Outlet retur 20 bungkus karena basah saat pengiriman",
  "items": [
    { "productId":"...", "qty":20, "unitPrice":12000, "condition":"SPOILED" }
  ]
}
```

**Response 201:**
```json
{
  "id": "...",
  "docNo": "RF-0526-000001",
  "status": "PENDING_APPROVAL",
  "totalAmount": 240000,
  "refundMethod": "CASH"
}
```

**Catatan:** Sebelum APPROVED, refund tidak efektif (no cash outflow, no credit balance update).

### 11.2 POST `/refunds/{id}/approve` (`refund:approve`, Owner only)
**Request:** `{ "notes": "Disetujui setelah verifikasi foto" }`

**Response 200:**
```json
{
  "id":"...",
  "status":"APPROVED",
  "approvedAt":"2026-05-31T14:00:00"
}
```

**Side effect berdasarkan `refundMethod`:**
- `CASH`: catat sebagai cash outflow trip (di summary trip closure, total_cash_collected berkurang).
- `CREDIT`: tambah `customer_credit_balances.balance` outlet itu sebesar `totalAmount`.

### 11.3 POST `/refunds/{id}/reject` (`refund:approve`, Owner)
**Request:** `{ "notes": "Bukti tidak cukup" }`
**Response 200:** status `REJECTED`. Tidak ada efek.

### 11.4 GET `/refunds`
Query: `?status=PENDING_APPROVAL&outletId=...&page=0`

Untuk refund tunai, uangnya keluar saat sales memberikannya di tempat, dan persetujuan owner sifatnya sebagai catatan. Refund kredit baru berlaku setelah disetujui (menambah saldo kredit outlet). Refund sendiri jarang dipakai — retur penjualan langsung yang sudah dibayar biasanya diselesaikan lewat swap (§11.5).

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

**Atau multipart kalau ada foto struk:**
```
POST /api/expenses
Content-Type: multipart/form-data
- expense (JSON di atas)
- photo (file image, optional)
```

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

### 12.2 GET `/expenses`
Query: `?tripId=...&category=FUEL&dateFrom=...&dateTo=...`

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
dihitung berjalan; `netReceivable` = sisa tagihan − saldo kredit, tidak pernah negatif;
`status` = `OVERDUE` bila tagihan tertua lewat **30 hari**, `PAID` bila sisa nol,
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
  "creditBalance": 0,
  "netReceivable": 540000,
  "oldestDueDate": "2026-04-15",
  "status": "OVERDUE"
}
```

### 13.2 GET `/receivables/{outletId}/invoices` — belum dibuat
Detail invoice outstanding per outlet (untuk payment menu). Sementara ini
`GET /invoices?outletId=` (§8.4) sudah menjawab kebutuhan back-office.

### 13.3 GET `/customer-credit-balances/{outletId}`
**Response 200:** `{ "outletId":"...", "balance":150000, "lastUpdatedAt":"..." }`

---

## 14. Dashboard & Forecast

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
  "recentOrders": [{ "id":"...", "docNo":"IN-0526-000050", "outletName":"...", "totalAmount":86000, "issuedAt":"...", "createdTz":"Asia/Jakarta" }]
}
```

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

### 14.3 GET `/dashboard/sales` (`dashboard:view_sales`) — **BELUM ADA**
Untuk sales yang sedang login. `SalesDashboardResponse` sudah lengkap di
`snack-reporting/model`, tapi controller-nya sengaja belum dibuat: ia butuh identitas
sales dari `SecurityContextHolder` dan konsumennya (aplikasi mobile) belum digarap —
endpoint tanpa pemakai adalah kode yang tidak pernah dibuktikan benar. Lihat TECH_DEBT T-11.

```json
{
  "todaySales": 850000,
  "monthSales": 8500000,
  "myOutstandingReceivables": 2400000,
  "outletsToVisit": 5,
  "topProductsByMe": [{ "...":"..." }],
  "recentOrders": [{ "...":"..." }],
  "activeTrip": {
    "id":"...",
    "routeName":"Rute Aceh",
    "status":"IN_PROGRESS",
    "currentDay":3,
    "totalDays":14
  }
}
```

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

`estimatedDaysCover` = `sellableQty / movingAverage30`, dibatasi **999** untuk produk yang
praktis tak pernah terjual. Angka itu penanda "tak terhitung" — layar menampilkannya sebagai
"—", bukan sebagai ramalan bahwa stok cukup tiga tahun.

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
>   produk, outlet di route-nya, harga, trip aktif, invoice outstanding, receivable, dan credit balance.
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

### 15.1 GET `/sync/pull`
Endpoint untuk mobile pull semua data yang dibutuhkan offline.

**Query:** `?since=2026-05-25T00:00:00` (optional, untuk incremental sync)

**Response 200:**
```json
{
  "syncedAt": "2026-05-27T08:00:00",
  "products": [{ "...":"..." }],
  "outletsAssigned": [{ "...":"..." }],
  "outletProductPrices": [{ "outletId":"...", "productId":"...", "price":12000 }],
  "activeTrip": { "id":"...", "routeId":"...", "outletsInRoute":["...","..."] },
  "outstandingInvoices": [{ "...":"..." }],
  "receivables": [{ "...":"..." }],
  "customerCreditBalances": [{ "outletId":"...", "balance":100000 }]
}
```

### 15.2 Push: pakai endpoint mutating biasa

Mobile pakai endpoint POST/PUT/PATCH/DELETE normal dengan header `X-Idempotency-Key`. Tidak ada endpoint `/sync/push` khusus — setiap pending item di-push satu per satu menggunakan endpoint asli (`POST /quotations`, `POST /receipts`, dll.).

### 15.3 Sync Order
Push items dari pending queue dalam **urutan dependency**:
1. Master data baru (mis. outlet baru) dulu — `POST /outlets`
2. Trip activities — `POST /activities`
3. Quotations — `POST /quotations`
4. Receipts — `POST /receipts`
5. Refunds — `POST /refunds`
6. Expenses — `POST /expenses`
7. Photos upload — `POST /activities/{id}/photos`
8. Checkout (+ FOC bila ada) — `POST /checkout` — harus paling akhir karena complete activity

Mobile assemble urutan ini berdasarkan `created_at` lokal + tipe entity.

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
| `TRIP_NOT_ACTIVE` | 422 | Trip tidak dalam status IN_PROGRESS |
| `QUOTATION_ALREADY_RETURNED` | 422 | Quotation sudah pernah di-balance |
| `INVOICE_ALREADY_PAID` | 422 | Invoice sudah lunas, tidak bisa terima pembayaran lagi |
| `WALK_IN_PAYMENT_MISMATCH` | 400 | Walk-in sale wajib full payment |
| `RECEIPT_EVIDENCE_REQUIRED` | 400 | Bukti transfer wajib di-upload untuk transferAmount > 0 |
| `REFUND_NOT_PENDING` | 422 | Refund sudah diproses, tidak bisa approve/reject lagi |
| `FOC_PHOTO_REQUIRED` | 400 | FOC dengan items wajib upload minimal 1 foto bukti |
| `CHECKOUT_INVALID_CONTEXT` | 400 | Context checkout harus ACTIVITY atau WALK_IN dengan ID yang valid |
| `ACTIVITY_ALREADY_COMPLETED` | 422 | Activity sudah di-checkout sebelumnya, tidak bisa di-checkout lagi |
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

## Lampiran

- **DB Schema**: lihat [DB_SCHEMA.md](DB_SCHEMA.md) untuk DDL lengkap & relasi tabel.
- **PRD**: lihat [PRD.md](PRD.md) untuk konteks bisnis & FR mapping.
- **PDD**: lihat [PDD.md](PDD.md) untuk arsitektur, UML, dan UI/UX.
