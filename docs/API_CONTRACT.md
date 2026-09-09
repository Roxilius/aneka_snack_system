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
14. [Dashboard, Forecast, Performance & Monitoring](#14-dashboard-forecast-performance--monitoring)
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
- Enum value: `UPPERCASE_SNAKE_CASE` (mis. `IN_PROGRESS`).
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
        "permissions": ["outlet:delete", "receipt:void", "dashboard:view_owner", "..."]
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
        "permissions": ["outlet:delete", "receipt:void", "dashboard:view_owner", "..."]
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

Ditolak **422 `ROLE_LOCKOUT_FORBIDDEN`** bila `user:manage` dicabut dari peran
TERAKHIR yang memilikinya (9 Sep 2026, UC-O-14 E2). Pagarnya digambar pada
"pemegang terakhir", **bukan pada nama `OWNER`**: izin itu bisa didelegasikan ke
peran lain lewat data (§4.1), jadi mengunci pada satu nama akan menolak
pencabutan yang sah sekaligus meloloskan yang mematikan. Hitungannya dijalankan
SEBELUM baris mana pun dihapus, sehingga penolakannya tidak bergantung pada
rollback. Mencabut dari peran yang bukan pemegang terakhir tetap diizinkan.

> Perubahan izin **langsung berlaku** (cache izin per-role di-evict saat
> replace) — tanpa menunggu TTL cache 15 menit maupun token baru.

> Setiap penggantian dicatat ke `reporting.audit_logs` dengan
> `entity_type` = **`role_permissions`** (nama tabel JOIN — baris `roles` sendiri
> tak tersentuh), `action` = `UPDATE`, dan `before`/`after` berisi daftar
> `resource:action` yang SUDAH terurut beserta jumlahnya. Terurut supaya dialog
> UC-O-24 tidak menyorot seluruh daftar sebagai "berubah" pada penyimpanan yang
> hanya menambah satu izin. Layarnya: `/owner/roles` (§4.2, UC-O-14).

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
  "createdAt": "2026-05-01T08:00:00"
}
```

> **Persetujuan outlet DICABUT 2 Sep 2026** (UC-O-06 & UC-O-07). Status
> `PENDING_APPROVAL` tidak ada lagi — `status` kini hanya `ACTIVE` | `INACTIVE` — dan
> ketiga field `approvedByUserId`/`approvedAt`/`approvalNotes` ikut hilang dari kolom
> maupun response. Alasannya: outlet yang didaftarkan sales adalah kedai di daerah tanpa
> jaringan, dan koordinasinya sudah terjadi lewat telepon SEBELUM formnya dibuka; gerbang
> persetujuan hanya menahan sales di tempat yang tak punya sinyal untuk memintanya.
> `createdByUserId` TETAP di tabel — jejak siapa yang mendaftarkan adalah satu-satunya
> cara menelusuri outlet yang datanya keliru.

#### POST `/outlets` (`outlet:create`)
Outlet selalu lahir `ACTIVE`, siapa pun pembuatnya. Klien TIDAK mengirim `status`.

**Request:**
```json
{
  "id": "0f6a1c22-...",
  "tripId": "70000000-...",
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

**Response 201:** outlet baru berstatus `ACTIVE`.

`id` OPSIONAL dan hanya dihormati pada POST (pola J8): perangkat sales menyuplai UUID v4
buatannya sendiri supaya outlet yang didaftarkan offline bisa langsung dikunjungi di menit
berikutnya — dokumen kunjungan menunjuk sebuah id, dan id yang lahir di server belum ada di
perangkat yang sedang tanpa sinyal. Bentrok → **409 `DUPLICATE_RESOURCE`**; pemeriksaannya
menembus soft-delete, sebab `@SQLRestriction` membuat `existsById` buta terhadap baris
terhapus yang masih memegang PK itu.

`tripId` OPSIONAL: bila terisi dan tripnya benar-benar `IN_PROGRESS`, outlet disisipkan
sebagai perhentian TERAKHIR pada rute trip itu sehingga langsung muncul di Rencana
kunjungan sales. Trip yang tak ditemukan atau belum berjalan diabaikan diam-diam — outletnya
tetap sah tercatat, dan menggagalkan pendaftaran demi keanggotaan rute berarti sales yang
berdiri di depan toko pulang tanpa outlet.

Owner dikabari lewat event notifikasi `OUTLET_CREATED` bila pembuatnya bukan owner —
pemberitahuan, bukan pekerjaan.

Validasi mengikuti DDL V001: `code` ≤20, `name` ≤200, `city` ≤100, `contactPerson` ≤100,
`contactPhone` ≤20; `latitude` ±90 dan `longitude` ±180 dengan maksimal 7 angka desimal
(`DECIMAL(10,7)`). `provinceId` wajib dan harus ada — id tak dikenal → 404
`RESOURCE_NOT_FOUND`, bukan 500 dari pelanggaran FK.

> **`POST /outlets/{id}/approve`, `POST /outlets/{id}/reject`, dan
> `GET /outlets/pending-approval` DICABUT 2 Sep 2026.** Yang pertama pernah ada dan
> dibongkar; yang kedua tak pernah dibuat. Izin `outlet:approve` ikut dihapus dari V003.
> Outlet yang datanya keliru dibereskan lewat `PUT /outlets/{id}` (ubah), menonaktifkannya,
> atau `DELETE /outlets/{id}` — lengkap dengan pagar `OUTLET_HAS_OUTSTANDING_RECEIVABLE`
> dan `OUTLET_HAS_ACTIVE_TRIP` yang sudah ada.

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

Swap (tukar barang yang sudah TERTAGIH) lewat `POST /swaps` dengan foto wajib — **TERSEDIA 29 Agu 2026**. Dua sumbernya: retur penjualan langsung, dan kelebihan retur konsinyasi yang ditolak §9.1 (J16). Tiap item menghasilkan sepasang pergerakan stok: barang lama masuk van, barang pengganti keluar; lokasi ledger `OUTLET` tidak tersentuh. Uang tidak berubah dan tagihannya tetap. Dokumennya menunjuk SLIP (`quotation_id`), bukan invoice: yang ditukar adalah barang, dan quotation adalah dokumen barangnya.

Beberapa hal lain. Konsinyasi dihitung pada trip berikutnya, jadi quotation yang masih menunggu bisa melintasi batas trip. Pembayaran (`POST /receipts`) punya DUA pintu sejak 24 Agu 2026 (J12): ia langkah ke-5 DI DALAM kunjungan, dan sekaligus menu tersendiri di luar kunjungan untuk menyapu piutang lama — yang lewat pintu kedua lahir tanpa `activityId`. Urutan kegiatan di outlet ada ENAM langkah: check-in, balance stock, swap, stock in slip, pembayaran, lalu checkout (FOC dan catatan). Urutannya bukan selera — barang dibereskan lebih dulu, uang ditagih belakangan; menagih sebelum swap berarti menghitung uang atas keadaan barang yang masih akan berubah di langkah berikutnya. Swap mendahului stock in slip (30 Agu 2026): balance dan swap sama-sama membereskan barang LAMA yang sudah ada di rak, sedangkan stock in slip menyerahkan barang BARU — dan pengganti pada swap keluar dari van sebagai `GOOD`, sehingga slip yang berjalan lebih dulu bisa menguras saldo yang dibutuhkan penukaran lalu menolaknya `STOCK_INSUFFICIENT`. Untuk kasus khusus: invoice hanya bisa dibatalkan lewat pembatalan kunjungan; penolakan outlet lewat `POST /outlets/{id}/reject`; cargo tidak lagi punya status "tiba" tersendiri; kunjungan tidak lagi punya status "sedang berjalan"; dan refund **dicabut seluruhnya** 14 Agu 2026 (§11) sehingga tak ada jalur uang keluar di lapangan sama sekali.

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
> **REVISI 26 Agu 2026 — walk-in dibuat lewat endpoint ini juga.** Sebelumnya ia dijanjikan
> lahir "implisit" dari `POST /walk-in-sales`; endpoint itu **DICABUT** (§10.1). Penjualan di
> depan van kini KUNJUNGAN biasa ber-`kind = WALK_IN` yang memakai rantai dokumen yang sama —
> `/activities` → `/quotations` → `/receipts` → `/checkout` — dan hanya berbeda dua hal:
> **tidak ada balance stock**, dan **tagihannya wajib dibayar di tempat**.
>
> Alasannya bukan penghematan endpoint melainkan penyimpangan: rantai kedua yang mirip akan
> berbeda dari yang pertama tepat pada aturan yang paling jarang disentuh — dan yang berbeda
> di sana adalah uang. Efek sampingnya tetap seperti dulu: `POST /activities/{id}/cancel`
> mengurus walk-in juga, jadi tidak ada endpoint void walk-in terpisah.

### 7.1 POST `/activities` (`activity:create`) — **TERSEDIA (21 Agu 2026)**
**Headers:** `X-Idempotency-Key`

Melayani **kedua** `kind`. Yang menentukan adalah field `kind`, dan ia **disilang-validasi**
dengan `outletId`:

| `kind` | `outletId` | Ditolak bila |
|---|---|---|
| `OUTLET_VISIT` (baku) | **wajib** | kosong → **400 `VALIDATION_FAILED`** |
| `WALK_IN` | **wajib kosong** | terisi → **400 `VALIDATION_FAILED`** |

> **Kenapa `kind` eksplisit, bukan disimpulkan dari `outletId` yang kosong.** `outletId` pada
> rantai kunjungan mobile datang dari parameter URL, dan parameter URL yang tertinggal adalah
> kegagalan yang memang terjadi. Bila walk-in disimpulkan, satu check-in outlet yang kehilangan
> parameternya akan tercatat sebagai penjualan di van — dokumennya sah, tak ada layar yang
> terlihat salah, dan kunjungan itu lenyap dari `COUNT(DISTINCT outlet_id)` yang menghitung
> "outlet dikunjungi" di dashboard maupun peringkat sales.

Pada `kind = WALK_IN`, `serviceType` **DIPAKSA `NORMAL`** — DDL menolak yang lain (CHECK
`kind = 'OUTLET_VISIT' OR service_type = 'NORMAL'`), dan "toko tutup" tak punya arti di depan
van. Pengisian koordinat outlet (D13–D16) juga tidak berjalan: tak ada baris master yang bisa
diisi.

**Request:**
```json
{
  "id": "3b7e4a11-…",
  "tripId": "...",
  "kind": "OUTLET_VISIT",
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
4. **Berlaku juga untuk `serviceType = CLOSED`.** Larangan transaksi pada kunjungan
   `CLOSED` **TIDAK mencakup pengisian ini** — ia bukan transaksi.

#### Status outlet tidak lagi diperiksa di jalur mana pun (2 Sep 2026)

Blok ini dulu menjelaskan kenapa outlet `PENDING_APPROVAL` tetap boleh DIKUNJUNGI meski tak
boleh bertransaksi. Persetujuan outlet kini DICABUT (§4.5): outlet buatan sales lahir
`ACTIVE` dan boleh dikunjungi maupun ditransaksikan sejak menit pertama. Yang tetap berlaku
dari alasan lamanya: outlet yang baru didaftarkan dari lapangan justru yang paling
membutuhkan pengisian koordinat di atas, sebab ia lazimnya lahir tanpa titik.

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

### 7.4 POST `/activities/{id}/cancel` (`activity:cancel`) — **TERSEDIA (1 Sep 2026)**

**Murni untuk membatalkan catatan yang keliru** — bukan untuk merekam outlet tutup.
Outlet tutup dicatat saat check-in lewat `serviceType = CLOSED` (§7.1); dipakai di sini
ia akan menghapus kunjungan yang sebenarnya sah.

**`X-Idempotency-Key` (UUID v4) wajib** — sama dengan §7.1/§7.2. Jalur ini ONLINE-ONLY dan
dijalankan dari lapangan, jadi ia justru yang paling mungkin ditekan dua kali karena
balasannya tak kunjung terlihat.

**Kepemilikan.** Sales hanya bisa membatalkan kunjungannya sendiri; kunjungan milik orang lain
dijawab **404**, bukan 403 (menjawab "ada tapi bukan milikmu" memberi tahu penanya sesuatu yang
tak perlu diketahuinya). Pemegang `dashboard:view_owner` menembus pagar itu — tanpa
pengecualian ini `activity:cancel` yang dipegang OWNER sejak seed V003 adalah izin tanpa satu
pun jalur pemakaian.

**Kunjungan `serviceType = CLOSED` BOLEH dibatalkan**, berbeda dari seluruh endpoint dokumen
lapangan yang menolaknya. Yang ditolak di sana adalah TRANSAKSI pada kunjungan toko-tutup;
di sini yang dibatalkan catatannya sendiri, dan catatan toko-tutup pada outlet yang keliru tak
punya jalan koreksi lain.

**Request:** `{ "reason": "Salah pilih outlet" }` — wajib, tak boleh spasi belaka.

**Response 200:**
```json
{ "id": "...", "status": "CANCELED", "canceledAt": "..." }
```

**Side effect**: rollback total — stock return yang sudah tercatat di-revert (movement balik),
quotation di-void, **invoice direct → `VOID`** (ini satu-satunya cara invoice menjadi `VOID`;
tidak ada endpoint VOID invoice manual), dan **FOC yang menempel ikut batal** — barangnya
diberikan dalam rangka transaksi yang ternyata tidak jadi.

**Swap ikut dibatalkan (ditambahkan 1 Sep 2026).** Bagian ini ditulis sebelum tukar barang ada
(§11.5, 29 Agu 2026), jadi kontrak lama diam soal swap. Sepasang gerakannya dibalik — barang
lama keluar van lagi, penggantinya masuk kembali — dan barisnya ditandai `canceled_at`. Yang
dibatalkan hanya swap ber-`activity_id` kunjungan ini; swap yang menunjuk SLIP milik kunjungan
ini tetapi dicatat di kunjungan lain tidak disentuh.

**Balance stock yang menutup slip kunjungan LAIN: slipnya DIBUKA kembali.** Bentuk terlazimnya
justru ini — konsinyasi dititipkan pada satu kunjungan dan dihitung pada kunjungan berikutnya.
`is_returned` kembali `false`, dan statusnya kembali `PENDING` **hanya bila** tagihannya lahir
dari balance ini (`invoices.activity_id`). Slip direct sale yang kebetulan di-balance di sini
sudah `SUCCESS` sejak dibuat dan tagihannya tak disentuh.

> **Kolom `invoices.activity_id` ada karena aturan itu.** Sesudah balance, slip konsinyasi dan
> slip direct sale sama-sama `SUCCESS` ber-`is_returned` — fakta "siapa yang menerbitkan
> tagihan ini" HILANG, dan tanpa kolomnya pembatalan hanya bisa menebak tagihan mana yang
> di-`VOID`.

**Dokumen yang dibatalkan BERHENTI ikut `/sync/pull`** (slip `VOID`, baris balance, swap, dan
FOC ber-`canceled_at`). Muatan sinkron adalah potret PENUH trip berjalan, jadi itu cukup untuk
menghapusnya dari perangkat. **Kunjungannya sendiri TETAP dikirim** berstatus `CANCELED`
(§7.5) — sales harus melihat kunjungan yang batal, bukan kunjungan yang dokumennya raib.

**Pembalikan stok bisa DITOLAK → 422 `ACTIVITY_CANCEL_STOCK_MOVED`.** Membalik berarti
memindahkan barang kembali ke tempat asalnya: retur yang pulang ke van harus keluar lagi ke rak
outlet, slip yang mengisi rak harus ditarik lagi ke van. Bila saldo yang dibutuhkan sudah
ditarik gerakan LAIN — kunjungan berikutnya memuat barang yang sama — pembatalan gagal
seluruhnya dan **tidak ada satu pun baris yang berubah**. Pesannya menyebut produk
penghalangnya lalu menunjuk koreksi yang tersedia: teruskan kunjungannya, lalu perbaiki lewat
Swap (barang) atau void kuitansi (uang) — jawaban yang sama dengan kunjungan yang sudah ditutup.

> Kode SENDIRI, bukan `STOCK_INSUFFICIENT` apa adanya: yang dibaca sales adalah pesannya, dan
> "stok tidak cukup" pada aksi yang menurutnya justru MENGEMBALIKAN barang terbaca terbalik.
>
> **Sengaja menolak, bukan memaksa lewat `ADJUSTMENT`** seperti pickup cargo (§6.4). Di sana
> menolak berarti sales tak bisa mencatat apa yang benar-benar terjadi; di sini kebalikannya —
> gerakan pembaliknya adalah klaim bahwa barang kembali ke tempat yang secara fisik tidak
> menerimanya, dan selisihnya menumpuk di RAK OUTLET, dihitung sales pada balance berikutnya,
> yang lalu menyimpulkan tokonya kehilangan barang.

**Gerakan pembaliknya ber-`refType = ACTIVITY_CANCEL`, `refId` = id KUNJUNGAN** — bukan meminjam
ref dokumen asalnya dengan arah dibalik. Sepasang `QUOTATION` yang berlawanan arah terlihat
persis seperti dua pengiriman biasa di layar Mutasi gudang, dan yang membacanya saat opname
harus memeriksa waktunya satu per satu untuk menyadari yang kedua adalah pembatalan.

**Kunjungan yang sudah di-checkout ditolak 422 `ACTIVITY_ALREADY_COMPLETED`** (E2), begitu pula
kunjungan yang sudah dibatalkan sebelumnya.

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

#### Slip WALK-IN (26 Agu 2026)

Endpoint yang SAMA melayani penjualan di depan van. Yang menentukan bukan field di body
melainkan **`kind` kunjungan yang ditunjuk `activityId`** — server membacanya dari sana, bukan
dari klaim klien, sebab yang boleh menentukan bentuk sebuah dokumen adalah kunjungan yang
melahirkannya.

| | Slip outlet | Slip walk-in |
|---|---|---|
| `outletId` | **wajib** | **wajib kosong** |
| `confirmWithInvoice` | bebas | **wajib `true`** → 422 **`WALK_IN_REQUIRES_INVOICE`** |
| Harga dicocokkan ke | price code OUTLET | price code ber-`code` **`Walk-In`** |
| `customerName`/`customerPhone` | **diabaikan** (potret nama toko dari master) | dipakai apa adanya — identitas SATU-SATUNYA dokumen ini |
| Gerakan stok | `TRANSFER` van → lokasi `OUTLET` | **`OUT` van, `toLocationId` null** |
| `is_returned` saat lahir | `false` | **`true`** |
| `invoice.dueDate` | `issued_at + payment_term_days` outlet | **null** |

> **Kenapa konsinyasi walk-in ditolak.** Konsinyasi berarti barang ditinggal untuk dihitung
> pada kunjungan berikutnya — kepada orang yang tidak akan dikunjungi lagi. Barangnya akan
> keluar van menuju ketiadaan tanpa satu pun dokumen yang kelak menagih atau
> mengembalikannya, dan tak ada layar yang akan terlihat salah.

> **Kenapa `is_returned = true` sejak lahir**, satu-satunya slip yang begitu. Barangnya tidak
> tertinggal di rak siapa pun; ia dibawa pulang pembeli dan sudah keluar dari ledger pada
> dokumen ini juga. Slip yang selamanya "belum diretur" adalah pekerjaan hantu yang akan ikut
> terhitung oleh setiap penyaring `?isReturned=false` yang kelak ditulis.

> **Price code walk-in dikenali dari KODE-nya**, bukan dari kolom penanda (keputusan pemilik
> proyek). Konsekuensinya diterima sadar: owner boleh menghapus, menonaktifkan, atau mengganti
> kodenya dari layar price code, dan penjualan van lalu jatuh ke `products.base_price` — dicatat
> log WARN, **tidak** menggagalkan penjualan. Aturan §4.6 tetap berlaku utuh di dalamnya: produk
> yang tak terdaftar di price code itu memakai harga dasar.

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

#### Tiga pagar sebelum satu barang pun bergerak

| Pagar | Penolakan |
|---|---|
| Kunjungan harus **terbuka** dan bukan `serviceType = CLOSED` | 400 `VALIDATION_FAILED` / 422 `ACTIVITY_ALREADY_COMPLETED` |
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

#### Kuitansi WALK-IN (26 Agu 2026)

Endpoint yang SAMA, dan yang menentukan tetap `kind` kunjungan yang ditunjuk `activityId`.

- **`outletId` wajib KOSONG**, `activityId` wajib TERISI. Tagihan walk-in ber-`outlet_id`
  null, jadi kunjungannya satu-satunya yang bisa menerangkan uang ini milik penjualan yang
  mana. Bentuk yang keliru ditolak **400 `VALIDATION_FAILED`**.
- **Tagihan terpilih wajib milik kunjungan ITU** — ditelusuri lewat slipnya
  (`invoice.quotation.activity.id`). Pencocokan outlet tidak bisa menjawabnya: SELURUH tagihan
  walk-in ber-`outlet_id` null, jadi tanpa pagar ini uang yang diterima untuk satu penjualan
  bisa menutup penjualan van LAIN yang kebetulan juga terbuka — dan yang benar tertinggal
  menunggak kepada pembeli yang sudah pergi.
- **WAJIB LUNAS SEKALIGUS**: `cashAmount + transferAmount` harus PERSIS sama dengan Σ sisa
  tagihan terpilih. Kurang → **400 `WALK_IN_PAYMENT_MISMATCH`**; lebih sudah tertahan pagar
  kelebihan bayar di atas. Mencicil tak punya arti di sini — piutang melekat pada outlet, dan
  pembeli perorangan tidak meninggalkan alamat untuk didatangi lagi.
- `is_walk_in` pada kuitansinya **diturunkan** dari `activity.kind`, tidak diterima dari klien.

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
>
> **Balance stock TIDAK mengenal swap sama sekali** (29 Agu 2026). Penukaran tuntas pada saat
> ia dicatat: barangnya sudah dibayar, jadi penggantinya milik outlet seketika dan tak pernah
> menumpuk di lokasi ledger `OUTLET`. Perhitungan di sini karena itu tetap berlingkup SLIP —
> satu tumpukan, bukan dua — dan swap kunjungan sebelumnya tidak menambah maupun mengurangi
> satu angka pun di halaman ini.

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

### 10.1 POST `/walk-in-sales` — **DICABUT (26 Agu 2026), tidak pernah dibuat**

Endpoint 1-klik yang dijanjikan bagian ini **tidak jadi ada**. Penjualan kepada pembeli
perorangan di depan van adalah **KUNJUNGAN biasa** ber-`kind = WALK_IN`, dan ia memakai rantai
dokumen yang sama persis dengan kunjungan outlet:

```
POST /activities   (kind = WALK_IN, outletId null)   → §7.1
POST /quotations   (outletId null, confirmWithInvoice WAJIB true) → §8.1
POST /receipts     (outletId null, activityId wajib, WAJIB lunas) → §8.5
POST /checkout     (activityId; FOC opsional)        → §10.A.1
```

**Dua hal saja yang membedakannya dari kunjungan outlet:**

1. **Tidak ada balance stock.** Barangnya dibawa pulang pembeli saat itu juga — tak ada rak
   siapa pun yang akan dihitung. Slipnya karena itu lahir sudah ber-`is_returned = true`, dan
   barangnya keluar dari LEDGER (`OUT`, `toLocationId` null) alih-alih pindah ke lokasi
   `OUTLET`.
2. **Wajib dibayar di tempat.** Piutang melekat pada outlet, dan pembeli walk-in tidak
   meninggalkan alamat untuk didatangi lagi.

> **Kenapa endpointnya dicabut alih-alih dibuat.** Bentuk 1-klik berarti rantai KEDUA yang
> menerbitkan quotation, invoice, dan receipt dengan aturannya sendiri. Rantai kedua yang
> mirip akan menyimpang dari yang pertama tepat pada aturan yang paling jarang disentuh —
> alokasi FIFO, pewarisan `createdTz`, penolakan harga, id dari klien — dan yang menyimpang di
> sana adalah UANG. Yang hilang bersamanya cuma satu ketukan; yang didapat adalah satu jalur
> yang diperbaiki sekali untuk kedua bentuk.
>
> Izin `walk_in_sale:create` ikut **DIHAPUS** dari V003 pada tanggal yang sama: tidak ada lagi
> endpoint yang menjaganya, dan izin tanpa endpoint tetap muncul di layar Peran & Izin sebagai
> kemampuan yang bisa dicentang — kendali yang berbohong.

**Yang TIDAK berubah dari janji lama:** walk-in tetap punya activity-nya sendiri, dan
`POST /activities/{id}/cancel` (§7.4) tetap membatalkan ketiga dokumennya sekaligus. Syarat
"receipt hanya menyentuh invoice activity ini" **selalu terpenuhi** untuk walk-in, jadi sales
bisa mengulang transaksi saat pembeli masih di depan van tanpa menunggu owner.

**Aturan "wajib lunas" ditegakkan di DUA titik**, dan keduanya perlu:

| Titik | Yang dijaga | Kode |
|---|---|---|
| `POST /receipts` | kuitansi walk-in tak boleh MENCICIL; jumlahnya harus persis sisa tagihan | **400 `WALK_IN_PAYMENT_MISMATCH`** |
| `POST /checkout` | penjualan yang tagihannya belum lunas tak bisa DITUTUP | **422 `WALK_IN_NOT_SETTLED`** |

Yang pertama saja tidak cukup: ia hanya berlaku pada kuitansi yang benar-benar dikirim, dan
penjualan yang tak pernah dibayar sama sekali akan lolos begitu saja — meninggalkan tagihan
tanpa outlet, yaitu piutang yang melekat pada tidak siapa-siapa.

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
- Untuk walk-in: **SAMA PERSIS** sejak 26 Agu 2026 — penjualan di van punya kunjungannya
  sendiri, jadi ia ikut ditutup di sini. (Sebelumnya bagian ini berbunyi "hanya recording FOC
  bila ada; tidak ada kunjungan yang ditutup"; itu tidak lagi berlaku.) Satu pagar tambahan
  berlaku di sana: penjualan yang tagihannya belum lunas ditolak **422 `WALK_IN_NOT_SETTLED`**.

**Aturan FOC wajib foto**:
- Bila `foc.items` kosong / tidak ada → **tidak perlu** foto, dan foto yang tetap dikirim
  **DITOLAK** — ia bukti atas sesuatu yang tak pernah diberikan.
- Bila `foc.items.length >= 1` → **wajib minimal 1 foto** (`foc.photoUrls.length >= 1`).

### 10.A.1 POST `/checkout` (`activity:create`) — **TERSEDIA (24 Agu 2026)**

**Headers:** `X-Idempotency-Key: <uuid>`

> **Varian multipart DICABUT.** Backend tidak pernah menerima berkas: klien meminta izin
> unggah (§17.1), meng-`PUT` isinya langsung ke penyimpanan, lalu mengirim URL hasilnya di
> sini. URL di luar terbitan server ditolak 400 `FILE_URL_INVALID`.

> **Field `context` DICABUT 26 Agu 2026**, bersama `walkInTripId` dan `walkInReceiptId`.
> Sejak penjualan walk-in menjadi kunjungan biasa yang dibedakan `activity.kind`, tidak ada
> lagi konteks yang bisa disebut klien — dan konteks yang tidak menentukan apa pun adalah field
> yang akan diisi salah suatu hari, lalu membuat checkout kunjungan outlet terbaca sebagai
> checkout walk-in: barang gratisnya tercatat tanpa outlet, dan kunjungannya tak pernah
> tertutup. `activityId` karena itu **WAJIB**, dan izinnya kembali tunggal
> (`activity:create`). Kode error `CHECKOUT_INVALID_CONTEXT` ikut dihapus dari §16.2 — ia
> tak pernah benar-benar dilempar, dan sekarang tak punya arti sama sekali.

**Request:**
```json
{
  "activityId": "...",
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
  "activityId": "...",
  "foc": null
}
```
atau body tanpa field `foc` sama sekali.

**Untuk walk-in — bentuknya SAMA**, yang berbeda hanya kunjungan yang ditunjuknya:
```json
{
  "activityId": "<activity ber-kind WALK_IN>",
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
- `activityId` **wajib**; kunjungannya harus milik sales pemegang token, masih `STARTED`, dan
  bukan `serviceType = CLOSED`.
- Kunjungan ber-`kind = WALK_IN` yang tagihannya belum lunas ditolak **422
  `WALK_IN_NOT_SETTLED`**, pesannya menyebut sisa tagihannya.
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
    "activityId": "...",
    "activityKind": "OUTLET_VISIT",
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
    "activityId": "...",
    "activityKind": "OUTLET_VISIT",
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

**Side effect, SELALU**: activity status → `COMPLETED`, `completed_at` terisi — kunjungan
outlet maupun penjualan walk-in.

> **`context` DIGANTI `activityKind` di response** (26 Agu 2026). Bedanya bukan penamaan: yang
> dulu dikirim balik adalah apa yang DIKATAKAN pemanggil, yang sekarang adalah apa yang
> benar-benar tercatat di kunjungannya — dan hanya yang kedua yang bisa dipercaya layar untuk
> memutuskan kalimat apa yang dipajangnya. Ketiga field kini SELALU terisi; sejak walk-in punya
> kunjungannya sendiri, tak ada lagi checkout yang tak menutup apa pun.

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

### 11.5 Swap — Tukar Barang (`swaps`) — **TERSEDIA (29 Agu 2026)**

Penukaran **1:1 produk yang SAMA** atas barang yang **sudah TERTAGIH**: X unit kondisi-retur
masuk van + X unit `GOOD` keluar van, **nol uang**, tagihan **tak berubah**. Bukan refund,
bukan stock-in-slip baru.

**Dua sumbernya**, dan keduanya bertemu di satu titik — barang yang uangnya sudah masuk:

1. **retur penjualan langsung** yang sudah dibayar;
2. **kelebihan retur konsinyasi** — barang yang di kunjungan lalu tak terlihat di rak lalu
   terlanjur dihitung laku, dan karena itu ditolak `RETURN_EXCEEDS_QUOTATION` oleh §9.1 (J16).
   Memperlakukannya sebagai retur akan mengurangi tagihan atas uang yang sudah diterima.

**Menunjuk SLIP, bukan tagihan** (J20). Yang ditukar selalu barang dari sebuah slip, dan
quotation adalah dokumen BARANGNYA; invoice hanya dokumen uangnya — menunjuk invoice membuat
swap atas slip konsinyasi yang belum menerbitkan tagihan mustahil dicatat. Slipnya **BOLEH yang
sudah `is_returned`**, dan justru itu bentuk yang paling lazim: yang tertagih adalah yang
perhitungannya sudah selesai.

**TUNTAS SEKETIKA.** Tidak ada keadaan "belum tuntas", tidak ada kolom `settled_at`, dan
**balance stock (§9.1) tidak mengenal swap sama sekali** — barangnya sudah dibayar, jadi begitu
ditukar penggantinya milik outlet.

#### POST `/swaps` (`swap:create`, Sales) — *idempotent, JSON*

**Headers:** `X-Idempotency-Key`

```json
{
  "id": "<uuid v4 dari klien, opsional>",
  "activityId": "...",
  "quotationId": "<slip asal barangnya>",
  "notes": "Tukar 10 rusak dengan 10 baru",
  "items": [
    { "productId":"...", "qty":10, "returnedCondition":"SPOILED" }
  ],
  "photoUrls": ["http://localhost:9000/anekasnack/swap/<tripId>/2026-08-29/<uuid>.jpg"],
  "createdTz": "Asia/Jakarta"
}
```

| Field | Aturan |
|---|---|
| `id` | Dari KLIEN (§3.1a); id yang sudah terpakai → **409 `DUPLICATE_RESOURCE`**. Boleh null untuk pemanggil online |
| `activityId` | Kunjungan harus terbuka, milik sales ini, dan **punya outlet** — penjualan walk-in ditolak 422: tak ada rak siapa pun untuk ditukar. `outletId` & `tripId` DITURUNKAN dari sini, tidak diterima dari body |
| `quotationId` | Wajib milik outlet kunjungan ini (422 bila bukan); slip `VOID` ditolak. Slip yang sudah di-balance **DITERIMA** |
| `items[].productId` | **Wajib ada di slip yang ditunjuk** → 422 bila asing. Baris ganda untuk produk yang sama DIJUMLAHKAN |
| `items[].qty` | **TIDAK dibatasi isi slip** (keputusan pemilik proyek 29 Agu 2026) — berapa banyak barang tertagih yang masih di rak hanya diketahui orang yang berdiri di depannya, dan server tak punya sumber untuk membandingkannya |
| `items[].returnedCondition` | Kondisi barang yang MASUK van (`GOOD`/`OBBF`/`SPOILED`); yang keluar selalu `GOOD` (J14), jadi ia tak punya field sendiri |
| `photoUrls` | **WAJIB ≥1** → 400 **`SWAP_PHOTO_REQUIRED`**. URL hasil presign ber-`kind=SWAP` (§17); di luar itu 400 `FILE_URL_INVALID` |
| `createdTz` | Zona pembuatan; DIWARISI movement yang lahir darinya |

> **Kenapa fotonya wajib** padahal slip & balance boleh tanpa foto (24 Agu 2026): swap tidak
> menggerakkan uang sama sekali, jadi tak ada satu pun angka yang bisa membantahnya kelak.
> Fotonya adalah satu-satunya bukti bahwa barang yang ditukar memang ada.

> **Kode errornya SENDIRI, bukan `FOC_PHOTO_REQUIRED`** yang dipakai kontrak lama: yang sampai
> ke sales adalah PESANNYA, dan pesan tentang FOC pada layar Tukar barang membuatnya mencari
> bagian barang gratis yang memang tidak ada di sana.

**Response 201:** `{ id, quotationId, quotationDocNo, outletId, outletName, tripId, activityId,
notes, createdAt, createdTz, items[{ productId, productName, qty, returnedCondition }],
photoUrls[] }`.

**Tanpa `docNo`** — swap tak masuk deret nomor mana pun (§10.B). Yang menamainya di layar
adalah slip asalnya, dan itulah sebabnya `quotationDocNo` ikut di respons.

#### Side effect: DUA movement per produk — lokasi `OUTLET` **tidak tersentuh**

| Bagian | Gerakan |
|---|---|
| barang lama masuk | `IN` — → van, qty, `returnedCondition` |
| barang baru keluar | `OUT` van → —, qty, `GOOD` |

Keduanya `ref_type = SWAP`, `ref_id` = swap.id, `doc_no` null. **Tidak menyentuh invoice,
kuitansi, `quotations.status`, maupun `is_returned`.**

> **Kenapa lokasi ledger `OUTLET` dilewati** (keputusan pemilik proyek 30 Agu 2026, mencabut
> J19). Toko tetap memegang jumlah yang sama — yang keluar dan yang masuk sama banyak — jadi
> saldo lokasi outlet memang TIDAK boleh bergerak. Melewatkannya lewat sana menuntut sepasang
> gerakan yang saling meniadakan, dan pada sumber swap yang KEDUA (kelebihan retur konsinyasi)
> pasangan itu bercerita tentang barang yang sudah lama keluar ledger: saldonya nol, dan
> `TRANSFER` dari sana akan ditolak `STOCK_INSUFFICIENT` pada dokumen yang paling berhak
> dicatat.

Van yang `GOOD`-nya kurang untuk barang pengganti → **422 `STOCK_INSUFFICIENT`**.

#### GET `/swaps` (`swap:read`) — Query: `?activityId=&tripId=&outletId=&quotationId=`

Salah satu penyaring **WAJIB** (pola `SalesScope`, §7.5/§8.3) — daftar tanpa lingkup memindai
seluruh tabel lewat endpoint yang dirancang untuk satu kunjungan. Terbaru lebih dulu,
berpaginasi (`?page=&size=`, baku 20). Bentuk barisnya sama dengan response `POST`.

**Tanpa penyaring "belum tuntas"**, dan itu pernyataan: swap tuntas pada saat ia dibuat.
Penyaring yang selalu menjawab himpunan kosong akan membuat pembacanya mengira ada keadaan
menggantung yang tak pernah ada.

Swap trip berjalan juga ikut muatan **`GET /sync/pull`** (`visitDocuments.swaps`, §15.1) —
riwayat kunjungan di perangkat harus selamat dari ganti HP, dan yang hilang bila ia absen bukan
angka melainkan BUKTI.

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

## 14. Dashboard, Forecast, Performance & Monitoring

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

### 14.7 GET `/monitoring/trips/{id}` (`trip:read`) — **TERSEDIA (2 Sep 2026)**

Potret satu trip untuk layar pemantauan `/owner/trips/{id}/live-monitor` (UC-O-18b,
FR-TRIPMON-01/02/03). **Tanpa satu pun query parameter** — seluruh angkanya berlingkup TRIP,
dan pemilih periode di atasnya akan melahirkan pecahan yang dua sisinya berlingkup berbeda
(pelajaran dashboard sales §14.3, 19 Agu 2026).

> **Kenapa `/monitoring/trips/{id}`, bukan `GET /trips/{id}/live-monitor` seperti yang
> dijanjikan PRD FR-TRIPMON-03 & OWNER_FLOW §F-22?** Path lamanya **tidak pernah dibuat**;
> ditulis di sini supaya pencari berikutnya tidak menghabiskan waktu mencarinya. Yang dirakit
> endpoint ini bukan sub-sumber daya milik trip melainkan BACAAN LINTAS MODUL atasnya —
> kunjungan milik `snack-sales`, koordinat outlet milik `snack-master`, sisa van milik
> `snack-stock`, biaya milik `snack-trip`. Controller-nya hidup di **`snack-reporting`**
> (bukan `snack-trip`, sebagaimana dokumen lama menduga), dan prefiks `/monitoring` mengikuti
> modul pemiliknya persis seperti `/api/dashboard/*` (§14.1–14.3) dan `/api/performance/*`
> (§14.5–14.6). Menggantungkannya di bawah `/api/trips` akan menaruh endpoint milik reporting
> di dalam ruang URL milik modul trip, dan pembaca berikutnya akan mencari kodenya di
> `snack-trip`.

**Izinnya `trip:read`, sengaja BUKAN izin baru dan sengaja BUKAN `activity:read`.** Layar ini
tidak memperlihatkan satu pun hal yang belum boleh dilihat pemegang `trip:read`: rute,
kunjungan, dan dokumen trip semuanya sudah terbuka lewat halaman detail trip. Izin kedua atas
data yang sama hanya menghasilkan menu yang pasti ditolak, dan dua izin yang harus selalu
diberikan bersamaan cepat atau lambat diberikan sendiri-sendiri. Pembagiannya dengan UC-O-18
bagian (a) — daftar & detail KUNJUNGAN, yang dijaga `activity:read` — tetap berlaku dan
memang disengaja; lihat USE_CASE_MODEL §4.2 (UC-O-18). Nilai UANG di dalam layar digating `invoice:read`
lagi, terpisah, DI DALAM halaman.

**Aturan yang membentuk jawabannya:**

- **KETIGA status trip dilayani; tak satu pun dibalas 422.** `PLANNED` menjawab 200 dengan
  larik kosong dan `lastCheckIn` null — rutenya tetap perlu dilihat sebelum berangkat, dan
  422 pada halaman yang tautannya berdiri di daftar trip terbaca sebagai layar rusak.
  `CLOSED` menjawab potret terakhirnya; pertanyaannya sekadar berubah dari "di mana sales
  sekarang" jadi "apa yang terjadi kemarin", dan itu dijawab data yang sama. Yang menjadi
  **404 `RESOURCE_NOT_FOUND`** hanya trip yang memang tidak ada.
- **`serverTime` adalah acuan umur data, dan ia WAJIB.** Data lapangan SELALU berumur (sales
  bekerja tanpa sinyal), jadi layar harus mengatakan berapa umurnya — dan yang menghitungnya
  adalah jam SERVER, bukan jam browser owner. Jam klien bisa meleset berjam-jam, dan yang
  dilaporkannya bukan "jam saya salah" melainkan "sales baru saja check-in" pada trip yang
  diam sejak pagi. Aturan yang sama dipakai `daysOverdue` di §13.1a.
- **Satu amplop, bukan enam permintaan.** Layar ini disegarkan berulang selama sales di jalan;
  enam sumber yang tiba pada saat berbeda membuat peta, lini masa, dan kartu rekap
  menggambarkan tiga momen berlainan — dan selisihnya persis terbaca sebagai data yang salah.
  Semuanya dirakit dari satu `serverTime`.
- **`lastCheckIn` = check-in terakhir yang PUNYA KOORDINAT**, bukan kunjungan terakhir.
  Perangkat yang izin lokasinya ditolak tetap boleh check-in (§7.1), sehingga kunjungan paling
  baru kerap tak bertitik. Karena itu ia **boleh berbeda dari `summary.lastActivityAt`**
  (check-in terakhir apa pun, berkoordinat atau tidak), dan **selisih keduanya adalah
  satu-satunya cara layar bisa mengatakan "titik yang dipajang bukan posisi terakhir"** —
  layar WAJIB mengatakannya. `null` berarti belum ada satu pun check-in berkoordinat; sengaja
  bukan objek berisi nol, sebab `0,0` adalah titik SAH di tengah Samudra Atlantik dan peta
  yang menaruh sales di sana terlihat seperti data yang benar.
- **`outlets[]` adalah RENCANA, `activities[]` adalah KEJADIAN.** Yang pertama seluruh
  perhentian rute urut `sequenceOrder` menaik termasuk yang belum didatangi; yang kedua
  kunjungan yang benar-benar terjadi urut `checkInAt` menaik, termasuk yang di luar rute dan
  walk-in. Kunjungan yang DIBATALKAN (§7.4) tidak ikut. Urutan keduanya ditetapkan SERVER —
  peta dan lini masa di layar yang sama harus mustahil berselisih tentang mana yang terakhir.
- **`outlets[].latitude/longitude` adalah koordinat OUTLET (data master)**, bukan tempat sales
  berdiri; yang kedua ada di `activities[]` dan `lastCheckIn`. Menyamakannya membuat peta
  melaporkan sales pernah berdiri di titik yang diisi kantor. `activities[].latitude` tidak
  pernah diganti koordinat outlet: titik yang dikarang di peta tak bisa dibedakan dari titik
  yang benar-benar ada.
- **`outlets[].visitedAt` bisa terisi selagi `visited` masih `false`**, dan itu bukan
  kejanggalan melainkan keadaan yang paling dicari: sales masih BERADA di dalam toko — sudah
  check-in, belum menyelesaikan kunjungan. `visitedAt` adalah check-in PERTAMA, bukan yang
  terakhir; kunjungan susulan tidak memundurkan kedatangan yang sudah terjadi.
- **`summary.outletsVisited` adalah IRISAN** outlet-yang-dikunjungi dengan outlet-RUTE, bukan
  cacah seluruh outlet yang dikunjungi. Sales boleh membuka outlet baru di luar rute
  (UC-S-05), dan mencacahnya di sini membuat pecahan `outletsVisited/routeOutletCount`
  melebihi 1 — "9 dari 8" — pada sales yang justru bekerja paling banyak. Ia **satu-satunya
  pecahan** di layar ini.
- **`summary.offRouteVisits` dicacah TERPISAH dan TANPA penyebut.** Kunjungan luar-rute tak
  punya himpunan rencana untuk dibandingkan, dan `routeOutletCount` sebagai penyebutnya
  melahirkan "4 dari 30" yang tak pernah dihitung siapa pun. Walk-in **tidak** ikut di sini —
  ia tak menunjuk outlet mana pun sehingga "di luar rute" tidak berlaku baginya; ia tetap
  terlihat di `activities[]` lewat `kind`.
- **`documents[]` DIRATAKAN jadi satu larik ber-`type`**, urut `issuedAt` **MENURUN** (yang
  terbaru dulu — monitor dibuka untuk melihat yang barusan terjadi). Lima larik terpisah akan
  menyerahkan penggabungan & pengurutannya ke browser, dan urutan yang lahir di klien berbeda
  dari urutan yang dipakai layar lain atas data yang sama.
- **`documents[].amount` berbeda ARTI per `type`, dan larik ini TIDAK BOLEH dijumlahkan:**

  | `type` | Arti `amount` |
  |---|---|
  | `QUOTATION` | SUBTOTAL slip — nilai barang yang keluar dari van. Pada konsinyasi ini BELUM tentu tagihan. |
  | `INVOICE` | TOTAL tagihan yang terbit. Ia BAGIAN dari `QUOTATION` yang sudah menjadi tagihan, bukan uang kedua. |
  | `RECEIPT` | TOTAL uang diterima (tunai + transfer). Satu kuitansi boleh menutup beberapa tagihan, jadi ia tidak berpasangan satu-satu dengan dokumen mana pun di larik ini. |
  | `FOC` | Nilai INFORMASI barang gratis (§8.4b) — bukan pendapatan, bukan tagihan. Menjumlahkannya melaporkan omzet yang tak pernah ada. |
  | `SWAP` | Selalu `0`, dan itu FAKTA bukan nilai yang belum terisi: tukar barang tidak menggerakkan satu rupiah pun dan tidak menyentuh tagihan (§11.5). |

  Angka uang trip sudah punya tempatnya sendiri di `summary`, dihitung modul sumbernya
  masing-masing.
- **`documents[].docNo` `null` pada `SWAP`** — `sales.swaps` memang tidak punya kolom `doc_no`
  (DB_SCHEMA §3.12.4). Layar menyebutnya apa adanya ("tanpa nomor"), bukan menggantinya dengan
  id yang tak pernah dibacakan ke siapa pun.
- **Tagihan `VOID` dan kuitansi yang DIBATALKAN tidak ikut `documents[]`.** Record-nya tidak
  punya kolom keadaan, sehingga kuitansi batal akan berdiri tak terbedakan dari uang yang
  benar-benar masuk — sementara `summary.collectedAmount` memang sudah tidak menghitungnya,
  jadi layar akan memajang penerimaan yang tak pernah dijumlahkan ke totalnya sendiri. Tagihan
  yang sudah **LUNAS tetap ikut**: dokumen yang menghilang dari lini masa tepat saat dibayar
  menghapus kejadian yang paling ingin dilihat pembacanya. Lini masa ini potret "apa yang
  sedang terjadi", bukan ledger audit; riwayat pembatalan tetap terbaca di halaman detail
  kunjungan (UC-O-18a).
- **Dokumen BALANCE tidak ikut sama sekali**, meski ia ada di muatan sumber yang sama
  (`VisitDocumentSlice`): ia tak punya id maupun nomor dokumen — barisnya dikelompokkan per
  `(activityId, quotationId)` — dan isinya cacah barang, bukan uang. Memaksakannya ke bentuk
  ini berarti mengarang dua nilai sekaligus.
- **`summary` dihitung SERVER, tak satu pun diturunkan dengan menjumlahkan larik di respons
  yang sama** (alasan §13.1a: larik yang dijumlahkan di layar melaporkan apa yang KEBETULAN
  terkirim sebagai total, dan tak ada yang terlihat salah sebab angkanya cocok dengan yang
  terlihat). `invoicedAmount` adalah BAGIAN `quotationValue` yang sudah menjadi tagihan, dan
  `outstandingAmount` bagian `invoicedAmount` yang belum dibayar — dua angka bersebelahan yang
  saling memuat pasti dijumlahkan pembacanya bila layar diam, jadi layar wajib menyebut
  hubungannya. `outstandingAmount` sengaja BUKAN piutang seluruh outlet: yang dipantau adalah
  perjalanan ini.
- **`summary.vanRemainingQty` menjumlahkan SEMUA kondisi** (GOOD+OBBF+SPOILED) — definisi yang
  sama persis dengan guard "van harus nol" saat penutupan trip (§6.1), supaya angka yang
  dilihat owner adalah angka yang kelak menahan trip ini ditutup. `0` pada trip `PLANNED`
  berarti "belum ada van", bukan "van sudah kosong"; `status` di respons yang sama
  membedakannya.
- **`activities[].photoCount` DICACAH, tidak dirender** (UC-O-18 E2). Yang dijawab monitor
  adalah "kunjungan mana yang membawa bukti"; fotonya dibuka di halaman detail kunjungan,
  tempat ia memang dicari saat ada sanggahan. Mengirim URL-nya berarti setiap penyegaran
  mengangkut alamat berkas yang tak satu pun dilihat. `0` berarti tidak ada foto — bukan
  "belum diketahui".
- **`createdTz` menyertai setiap stempel waktu**, termasuk `summary.lastActivityTz` yang hidup
  dan mati bersama `lastActivityAt` (keduanya null bersamaan, tidak pernah terisi sendirian).
  Jam yang dipajang adalah jam TEMPAT kejadiannya, bukan jam browser owner — dua kunjungan
  dalam satu trip lintas pulau memang bisa dicatat di dua zona berbeda (§0 aturan waktu).
- **`salesName` / `routeName` boleh `null`** bila akun salesnya sudah tak terbaca atau rutenya
  dihapus setelah trip berjalan. Nomor dan jejak tripnya tetap sah, dan layar menyebutnya apa
  adanya alih-alih gagal muat.

**Response 200** (trip `IN_PROGRESS`; larik dipangkas):
```json
{
  "tripId": "...",
  "status": "IN_PROGRESS",
  "salesUserId": "...",
  "salesName": "Fajri Khairan Masti",
  "routeId": "...",
  "routeName": "Rute Aceh",
  "actualStartAt": "2026-09-02T01:00:00Z",
  "actualEndAt": null,
  "serverTime": "2026-09-02T07:42:11Z",
  "lastCheckIn": {
    "activityId": "...", "outletId": "...", "outletName": "Toko Sumber Rejeki",
    "latitude": 5.548290, "longitude": 95.323753,
    "checkInAt": "2026-09-02T07:30:00Z", "createdTz": "Asia/Jakarta"
  },
  "outlets": [
    { "outletId": "...", "name": "Toko Sumber Rejeki", "sequenceOrder": 1,
      "latitude": 5.548290, "longitude": 95.323753,
      "visited": true, "visitedAt": "2026-09-02T07:30:00Z" },
    { "outletId": "...", "name": "Toko Maju Jaya", "sequenceOrder": 2,
      "latitude": null, "longitude": null, "visited": false, "visitedAt": null }
  ],
  "activities": [
    { "id": "...", "outletId": "...", "outletName": "Toko Sumber Rejeki",
      "kind": "OUTLET_VISIT", "serviceType": "NORMAL", "status": "STARTED",
      "checkInAt": "2026-09-02T07:30:00Z", "completedAt": null,
      "latitude": 5.548290, "longitude": 95.323753,
      "createdTz": "Asia/Jakarta", "photoCount": 2 },
    { "id": "...", "outletId": null, "outletName": null,
      "kind": "WALK_IN", "serviceType": "NORMAL", "status": "COMPLETED",
      "checkInAt": "2026-09-02T04:05:00Z", "completedAt": "2026-09-02T04:20:00Z",
      "latitude": 5.561000, "longitude": 95.310400,
      "createdTz": "Asia/Jakarta", "photoCount": 0 }
  ],
  "documents": [
    { "type": "RECEIPT", "id": "...", "docNo": "OR-0926-900012", "activityId": "...",
      "outletId": "...", "outletName": "Toko Sumber Rejeki", "amount": 250000,
      "issuedAt": "2026-09-02T07:35:00Z", "createdTz": "Asia/Jakarta" },
    { "type": "SWAP", "id": "...", "docNo": null, "activityId": "...",
      "outletId": "...", "outletName": "Toko Sumber Rejeki", "amount": 0,
      "issuedAt": "2026-09-02T07:33:00Z", "createdTz": "Asia/Jakarta" },
    { "type": "QUOTATION", "id": "...", "docNo": "SI-0926-900031", "activityId": "...",
      "outletId": null, "outletName": null, "amount": 135000,
      "issuedAt": "2026-09-02T04:10:00Z", "createdTz": "Asia/Jakarta" }
  ],
  "summary": {
    "routeOutletCount": 8,
    "outletsVisited": 3,
    "offRouteVisits": 1,
    "activityCount": 5,
    "quotationValue": 863500,
    "invoicedAmount": 520000,
    "collectedAmount": 250000,
    "outstandingAmount": 270000,
    "expenseTotal": 150000,
    "vanRemainingQty": 412,
    "lastActivityAt": "2026-09-02T07:30:00Z",
    "lastActivityTz": "Asia/Jakarta"
  }
}
```

**Trip `PLANNED`** menjawab bentuk yang sama dengan `actualStartAt` null, `lastCheckIn` null,
`activities`/`documents` kosong, `outlets` terisi penuh (semuanya `visited: false`), dan
`summary` bernilai nol kecuali `routeOutletCount`.

**Tidak ada migrasi DB untuk endpoint ini.** `trip:read` sudah ada sejak V003 dan indeks
`idx_activities_trip_status` sudah ada sejak V011 — seluruh bacaannya lewat interface
`*-client` modul sumbernya, dan reporting tetap tidak memiliki satu pun tabel yang
dijumlahkan di sini (aturan §14.1).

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
| `priceCodeItems` | Isi price code yang **benar-benar dipakai** `outletsAssigned`, **ditambah price code walk-in** (lihat tiga pagar di bawah). |
| `walkInPriceCodeId` | **Ditambahkan 26 Agu 2026.** Id price code ber-`code` `Walk-In`; `null` bila owner memang tak punya satu (dihapus/dinonaktifkan). Perangkat meresolusi harga SENDIRI saat offline (`createPriceResolver`) dan bertanya memakai `priceCodeId` — penandanya di server adalah KODE, yang tidak ikut terkirim, jadi tanpa field ini perangkat memegang harganya tetapi tak tahu yang mana miliknya, lalu menjual di van seharga harga dasar persis ketika ia tak bisa bertanya. **WAJIB HADIR walau nilainya null**: field yang ABSEN berarti backend belum memasang bagiannya, dan itu jatuh diam-diam ke harga dasar. |
| `activeTrip` | `TripClient.findCurrentForSales` — **satu-satunya definisi "trip yang sedang dijalani"** di sistem ini (larangan eksplisit T-3). `outletsInRoute` terurut `sequenceOrder`. `null` bila sales sedang di antara dua trip: keadaan NORMAL, bukan 404. |
| `outstandingInvoices` | Invoice `UNPAID`/`PARTIAL` pada **seluruh** trip milik sales ini, sepanjang waktu — invoice yang terbit tiga trip lalu tetap tanggung jawabnya. `VOID` tidak pernah ikut; `PAID` juga tidak (sisanya nol). |
| `receivables` | Rekap piutang untuk `outletsAssigned`. Outlet lunas **tidak muncul** — daftar PEKERJAAN, bukan daftar entitas. |
| `visitDocuments` | **Ditambahkan 23 Agu 2026; `receipts` dan `foc` menyusul 24 Agu 2026.** Dokumen kunjungan trip BERJALAN: `quotations` (slip, **termasuk yang sudah diretur**; sejak 26 Agu 2026 tiap slip membawa **`invoiceId`** — tagihan yang lahir darinya, `null` pada konsinyasi yang belum di-balance, dan itulah satu-satunya cara memisahkan dua penjualan WALK-IN yang terbuka bersamaan sebab tagihan keduanya ber-`outletId` null), `balances` (dikelompokkan per `(activityId, quotationId)`), `receipts` (kuitansi lapangan, **termasuk yang sudah `VOID`** — perangkat harus bisa BERHENTI mengaku sebuah tagihan sudah dibayar begitu kantor membatalkan penerimaannya; `activityId`-nya null pada kuitansi yang lahir di luar kunjungan, dan `allocations` ikut dikirim agar perangkat tak membagi sendiri uangnya), `foc` (barang gratis §10.A — `outletId` null pada walk-in), dan **`swaps`** (tukar barang §11.5, **menyusul 29 Agu 2026** — tanpa `docNo` sebab swap tak masuk deret nomor mana pun, jadi `quotationDocNo` ikut supaya layar punya nama untuk dibacakan; tanpa field keadaan sebab swap tuntas pada saat ia dibuat). `quotations`, `balances`, `receipts`, `foc`, & `swaps` masing-masing membawa `photoUrls`/`evidenceUrls`. Objeknya selalu ada; trip yang belum menyerahkan apa pun membawa LIMA larik kosong. |

**Tiga pagar `priceCodeItems`** (menggantikan `outletProductPrices` yang sudah diratakan):
1. **Hanya price code yang dipakai** outlet yang ikut terkirim. Mengirim seluruhnya berarti
   membocorkan struktur harga golongan pelanggan yang tak satu pun outletnya dikunjungi sales ini.
   **Price code walk-in adalah pengecualian yang disengaja** (26 Agu 2026): ia ikut walau tak
   satu pun outlet memakainya, sebab ia bukan struktur harga golongan yang tak dikunjungi
   sales — ia harga yang akan dipakai sales SENDIRI, di depan vannya, kerap tanpa sinyal.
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
  "walkInPriceCodeId": "...",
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
| `ROUTE_OUTLET_HAS_ACTIVITY` | 422 | Outlet sudah dikunjungi pada trip berjalan, tidak bisa dikeluarkan dari rute |
| `OUTLET_HAS_OUTSTANDING_RECEIVABLE` | 422 | Outlet masih punya piutang berjalan. Lunasi seluruh tagihannya sebelum menghapus outlet ini (§4.5) |
| `OUTLET_HAS_ACTIVE_TRIP` | 422 | Outlet sedang jadi perhentian trip yang berjalan. Tunggu tripnya ditutup sebelum menghapus outlet ini (§4.5) |
| `TRIP_NOT_ACTIVE` | 422 | Trip tidak dalam status IN_PROGRESS |
| `QUOTATION_ALREADY_RETURNED` | 422 | Quotation sudah pernah di-balance |
| `OUTLET_HAS_OPEN_QUOTATION` | 422 | Outlet masih punya stock in slip yang belum di-balance (J10); pesannya menyebut `docNo` penghalangnya |
| `UNIT_PRICE_MISMATCH` | 422 | Harga kiriman klien tidak sama dengan harga efektif outlet (D4) |
| `RETURN_EXCEEDS_QUOTATION` | 422 | Retur melebihi isi slip; kelebihannya dicatat lewat menu Swap (J16) |
| `RETURN_ITEMS_INCOMPLETE` | 422 | Ada produk di slip yang belum dihitung sama sekali; isi 0 bila memang habis |
| `INVOICE_ALREADY_PAID` | 422 | Invoice sudah lunas, tidak bisa terima pembayaran lagi |
| `WALK_IN_PAYMENT_MISMATCH` | 400 | Kuitansi walk-in wajib melunasi sekaligus — tidak boleh dicicil (§8.5). Pembeli perorangan tak meninggalkan alamat untuk ditagih belakangan |
| `WALK_IN_REQUIRES_INVOICE` | 422 | Slip walk-in dikirim sebagai konsinyasi (§8.1, 26 Agu 2026). Barang tak bisa dititipkan kepada orang yang takkan dikunjungi lagi |
| `WALK_IN_NOT_SETTLED` | 422 | Penutupan walk-in ditahan: tagihannya belum lunas (§10.A.1, 26 Agu 2026); pesannya menyebut sisanya |
| `RECEIPT_EVIDENCE_REQUIRED` | 400 | Bukti transfer wajib di-upload untuk transferAmount > 0 |
| `FOC_PHOTO_REQUIRED` | 400 | FOC dengan items wajib upload minimal 1 foto bukti |
| `SWAP_PHOTO_REQUIRED` | 400 | Tukar barang wajib menyertakan minimal 1 foto bukti (§11.5). Kode SENDIRI, bukan menumpang `FOC_PHOTO_REQUIRED`: yang sampai ke sales adalah pesannya, dan pesan tentang FOC pada layar Tukar barang membuatnya mencari bagian barang gratis yang tidak ada di sana |
| `ACTIVITY_ALREADY_COMPLETED` | 422 | Activity sudah di-checkout sebelumnya, tidak bisa di-checkout lagi — dan tidak bisa dibatalkan lagi (§7.4 E2) |
| `ACTIVITY_CANCEL_STOCK_MOVED` | 422 | Pembatalan kunjungan tertahan: barangnya sudah dipakai kunjungan lain, jadi stoknya tak bisa dikembalikan (§7.4). Pesannya menyebut produk penghalangnya |
| `SETTING_NOT_EDITABLE` | 422 | Pengaturan dikunci sistem (`is_editable = false`) dan tidak bisa diubah (§18.4). Bukan 403: pemanggilnya PUNYA `settings:manage` — yang menolak barisnya, bukan haknya, dan "tidak punya akses" akan membuat owner mencari perbaikan pada izin |
| `ROLE_LOCKOUT_FORBIDDEN` | 422 | `user:manage` dicabut dari peran TERAKHIR yang memilikinya (§4.2, UC-O-14 E2). Bukan 403 dengan alasan yang sama seperti `SETTING_NOT_EDITABLE` di atas: pemanggilnya PUNYA izin itu — yang ditolak adalah AKIBAT permintaannya. Pagarnya pada "pemegang terakhir", bukan pada nama `OWNER`: izin itu bisa didelegasikan lewat data, dan sesudah pemegang terakhirnya hilang tak ada layar mana pun yang bisa mengembalikannya |
| `FILE_URL_INVALID` | 400 | URL berkas tidak dikenali sistem; unggah ulang fotonya. Yang ditolak bukan hanya URL di luar bucket, melainkan juga key yang polanya menyimpang dan key milik **trip lain** (§17.2) |
| `REPORT_EXPORT_PERIOD_TOO_LONG` | 400 | Rentang ekspor melebihi 366 hari (§19). Ditolak SEBELUM job lahir, jadi owner tahu seketika alih-alih menunggu berkas yang tak akan datang. Rentang TERBALIK sengaja bukan kode ini melainkan `VALIDATION_FAILED` ber-peta field — bentuk itu yang dibaca form |
| `REPORT_EXPORT_NOT_READY` | 409 | Unduhan diminta atas job yang masih dirakit. Bukan 404: jobnya ada dan permintaannya akan sah beberapa detik lagi |
| `REPORT_EXPORT_FILE_EXPIRED` | 410 | Berkas sudah disapu cleanup (7 hari); BARIS riwayatnya masih ada. Bukan 404 — ekspornya benar-benar pernah ada, dan owner yang membaca "tidak ditemukan" untuk baris yang jelas berdiri di riwayatnya akan menyimpulkan layarnya berbohong |
| `REPORT_EXPORT_TOO_LARGE` | 422 | Hasil query menyentuh 50.000 baris. Berkasnya TIDAK dipotong diam-diam: berkas terpotong tanpa keterangan adalah berkas yang totalnya salah |
| `REPORT_EXPORT_INTERRUPTED` | 500 | Job tertinggal `RUNNING` melewati 10 menit — hampir selalu berarti server dimulai ulang di tengah perakitan. Ditandai FAILED oleh poller, sengaja bukan diulang otomatis |
| `REPORT_EXPORT_FAILED` | 500 | Penampung terakhir perakitan berkas |
| `DOC_NO_GENERATION_FAILED` | 500 | Gagal generate doc_no, coba lagi |

> **`CHECKOUT_INVALID_CONTEXT` DIHAPUS 26 Agu 2026**, bersama field `context` pada
> `POST /checkout` (§10.A.1). Sejak walk-in menjadi kunjungan biasa yang dibedakan
> `activity.kind`, tidak ada lagi konteks yang bisa salah — dan kode itu pun tak pernah
> benar-benar dilempar: penolakan bentuk permintaan selalu lewat `VALIDATION_FAILED`.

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

**TERSEDIA (21 Agu 2026)** — melunasi TECH_DEBT T-13.

> **T-17 (foto struk biaya) BELUM ikut lunas**, walau jalur berkasnya sudah ada di sini:
> `CreateExpenseRequest` (§12.1) masih tanpa field `photoUrl`, sehingga apa pun yang dikirim
> klien dibuang server dan `trip_expenses.photo_url` tetap null. Yang tersisa tinggal satu
> field + satu tombol kamera; polanya sudah ada di §10.A.1 dan §11.5.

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
| `kind` | `ACTIVITY` · `FOC` · `RECEIPT` · `SWAP` · `EXPENSE` · `QUOTATION` · `BALANCE` · `BRANDING`. Menentukan **awalan key**, jadi ia bagian kontrak — bukan penamaan folder |
| `tripId` | **WAJIB untuk seluruh bukti lapangan**, ikut ke dalam key dan dicocokkan saat URL-nya dikirim balik (§17.2). **Wajib KOSONG untuk `BRANDING`** — logo UMKM tidak lahir dari perjalanan mana pun. Mengirimnya terbalik ditolak **400 `VALIDATION_FAILED`** ke dua arah: satu jenis dengan dua bentuk key akan menerbitkan berkas yang kemudian ditolak validasinya sendiri |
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
branding/{YYYY-MM-DD}/{uuid}.{jpg|png}          ← BRANDING, tanpa segmen trip
```

Server **menolak** URL bukti yang tidak lolos ketiganya sekaligus (**400 `FILE_URL_INVALID`**):

1. berada di bucket yang ia kelola;
2. bentuk key sesuai pola di atas;
3. **segmen `tripId` sama dengan trip dokumen yang mengirimnya** — bukti milik kunjungan
   tetangga tidak bisa ditempelkan ke dokumen ini.

Tanpa pemeriksaan itu, `photoUrls` hanyalah teks bebas: apa pun yang berbentuk URL akan tersimpan
permanen sebagai "bukti", termasuk tautan ke server lain yang isinya bisa berubah kapan saja.

> **`BRANDING` ditambahkan 3 Sep 2026** (logo UMKM, §18) — satu-satunya jenis yang BUKAN bukti
> lapangan, dan satu-satunya yang key-nya tanpa segmen trip. Pemeriksaan nomor 3 karena itu
> tidak berlaku padanya; yang tersisa adalah nomor 1 & 2, dan itu cukup: yang dijaga `tripId`
> adalah "bukti milik kunjungan tetangga", sedangkan logo bukan bukti atas apa pun. Awalan
> `branding/` yang berbeda itulah yang membuat sebuah logo tak pernah bisa ditempelkan sebagai
> bukti FOC, dan sebaliknya. Pemakainya (`umkm_logo_url`) memanggil `validateUrls` yang sama,
> bukan menulis pola sendiri — salinan kedua akan diam-diam berbeda begitu polanya berubah.
>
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

## 18. Pengaturan Sistem — **TERSEDIA (3 Sep 2026, UC-O-25)**

Kebijakan global UMKM (FR-SET-01..02) di `reporting.system_settings`: 12 baris ter-seed
V015, key-value dengan `value` **selalu TEXT** di kedua arah — `valueType` yang menentukan
cara membacanya. Skema tak pernah mengirim angka atau boolean sebagai tipe JSON-nya, dan
klien tak pernah mengonversi sebelum mengirim.

### 18.1 GET `/system-settings` (`settings:read`)

Query opsional `?category=UMKM_INFO|DEFAULT_VALUES|OPERATIONAL|GENERAL`.

Balasannya **List polos**, bukan `PageResponse` — 12 baris tanpa filter dan tanpa halaman,
bentuk yang sama dengan `/forecast/products`. **Urutannya ditetapkan SERVER** (UMKM_INFO →
DEFAULT_VALUES → OPERATIONAL → GENERAL, lalu `key`): urutan grup yang dirakit klien bisa
berbeda antar klien tanpa satu pun terlihat salah.

```json
{ "success": true, "data": [
  { "key": "umkm_name", "value": "Aneka Snack Minang", "valueType": "STRING",
    "enumOptions": [], "description": "Nama UMKM, dipakai header struk thermal & laporan PDF",
    "category": "UMKM_INFO", "editable": true, "updatedAt": "2026-09-03T15:53:30.114" },
  { "key": "printer_default_paper_size", "value": "58mm", "valueType": "ENUM",
    "enumOptions": ["58mm", "80mm-180dpi", "80mm-203dpi"], "description": "…",
    "category": "OPERATIONAL", "editable": true, "updatedAt": "2026-09-03T15:53:30.118" }
] }
```

`enumOptions` **dipecah server** dari kolom `enum_options` yang comma-separated, dan larik
KOSONG untuk tipe non-ENUM. Kalau tidak, web dan mobile masing-masing menulis parser koma
sendiri dan keduanya bisa berselisih soal spasi. `id` tidak diekspos: identitas publik
sebuah pengaturan adalah `key` — itu yang dipakai URL.

`GET /system-settings/{key}` **sengaja tidak dibuat**: layar memuat seluruh baris sekaligus,
dan endpoint tanpa pemanggil tetap menuntut dokumentasi, otorisasi, dan perawatan.

### 18.2 PUT `/system-settings/{key}` (`settings:manage`)

`{ "value": "Aneka Snack Minang Jaya" }` → balasan satu `SystemSetting`.

### 18.3 PUT `/system-settings` (`settings:manage`) — bulk

```json
{ "settings": [ { "key": "umkm_phone", "value": "+62 751 900001" },
                { "key": "default_invoice_due_days", "value": "21" } ] }
```

Daftar objek, **bukan** map `{"umkm_name": "…"}`: map mustahil divalidasi per elemen dan
pesan gagalnya kehilangan posisi. **All-or-nothing** — satu nilai yang ditolak membatalkan
seluruh permintaan. Layar Pengaturan punya SATU tombol Simpan, jadi simpanan separuh
menghasilkan keadaan yang tak pernah dilihat siapa pun, dan form yang dimuat ulang tak
menunjukkan mana yang gagal.

### 18.4 Validasi & aturan

Nilai selalu **di-trim** lalu dinormalkan sebelum disimpan (`"007"` → `"7"`, boolean →
huruf kecil).

| `valueType` | Aturan |
|---|---|
| `INTEGER` | bilangan bulat; rentang per kunci (tabel di bawah) |
| `BOOLEAN` | `true` / `false` (case-insensitive) |
| `ENUM` | persis salah satu pecahan `enumOptions` |
| `URL` | boleh **kosong** ("tak ada logo"); bila diisi wajib `http`/`https` valid, ≤500 |
| `STRING` | tidak blank, ≤255 |
| `JSON` | wajib mem-parse |

Rentang `INTEGER` **hardcode di kode** (`SettingValidator`), bukan kolom DB: ia aturan
PROGRAM, dan konsekuensinya ada di kode yang MEMBACA pengaturan itu, jadi keduanya harus
bisa berubah dalam satu commit. Kunci yang tak terdaftar divalidasi tipenya saja, sehingga
menambah baris seed baru tidak pernah membuat endpoint ini pecah.

| key | min | max |
|---|---|---|
| `default_low_stock_threshold` | 0 | 100 000 |
| `default_invoice_due_days` | 1 | 180 |
| `receivable_overdue_days` | 0 | 365 |
| `notification_polling_interval_sec` | 10 | 3600 |
| `audit_log_retention_months` | 1 | 60 |
| `default_foc_limit_per_activity` | 0 | 10 000 000 |

| Kondisi | Balasan |
|---|---|
| Nilai di luar aturan | **400 `VALIDATION_FAILED`**, pesan menyebut rentang/pilihannya. Pada bulk, SELURUH kunci bermasalah digabung dalam satu pesan dipisah `"; "` |
| Kunci tak dikenal | **404 `RESOURCE_NOT_FOUND`** |
| `is_editable = false` | **422 `SETTING_NOT_EDITABLE`** — bukan 403: pemanggilnya punya izinnya, yang menolak barisnya |
| Kunci dikirim dua kali dalam satu bulk | **400 `VALIDATION_FAILED`** |

**Efek samping.** Setiap kunci yang benar-benar BERUBAH melahirkan satu baris
`reporting.audit_logs` (`entityType = "system_settings"`, `action = UPDATE`,
`before/after` = `{"key":…,"value":…}`, `summary` = `"umkm_name 'A' → 'B'"`) — ini penulis
`audit_logs` pertama di sistem. Nilai yang dikirim SAMA dengan yang tersimpan tidak ditulis
dan **tidak** melahirkan baris audit; tanpa guard itu satu tekan Simpan atas seluruh form
menumpuk 12 baris yang tak menjelaskan apa pun. Cache pengaturan dikosongkan **setelah
commit** (TTL 60 detik sebagai jaring), sehingga `GET` sesudah `PUT` selalu yang baru.

### 18.5 Logo UMKM (FR-SET-10)

`umkm_logo_url` diisi lewat **presign yang sudah ada**, bukan endpoint multipart tersendiri:

1. `POST /files/presign` dengan `{"kind":"BRANDING","contentTypes":["image/png"]}` — **tanpa
   `tripId`** (§17.1).
2. Browser meng-`PUT` berkasnya LANGSUNG ke `uploadUrl`.
3. `publicUrl` dikirim sebagai nilai `umkm_logo_url` lewat §18.2/§18.3.

**Nilai `umkm_logo_url` divalidasi sebagai berkas milik kita sendiri.** URL di luar bucket,
atau di dalam bucket tapi berawalan selain `branding/`, ditolak **400 `VALIDATION_FAILED`**
dengan pesan yang menyebut CARA memperbaikinya ("harus berkas yang diunggah lewat tombol
Unggah logo di halaman ini") — owner yang menempelkan tautan dari internet tidak akan menebak
sendiri bahwa layarnya punya tombol unggah. Kosong tetap sah dan berarti "tak ada logo".

Alasan aturan ini hanya berlaku bagi `umkm_logo_url` dan bukan bagi seluruh tipe `URL`:
setelan berikutnya bisa saja sengaja menunjuk alamat di luar sistem (dasbor, dokumentasi).
Yang membedakan logo adalah ia **tercetak** di kepala struk dan laporan, sehingga alamat milik
server lain bisa mengubah isi dokumen yang sudah diserahkan ke pemilik toko.

Batas 1 MB (FR-SET-10) ditegakkan **klien**; batas penyimpanan tetap `S3_MAX_SIZE` (5 MB).
Catatan yang perlu disadari: `file:upload` sengaja dimiliki bersama tiga peran (§17), jadi
gudang & sales pun bisa menerbitkan izin `BRANDING` — tetapi **hanya `settings:manage` yang
bisa memasang nilainya**, sehingga yang bisa mereka hasilkan cuma objek yatim di bucket.

**Yang masih belum terpasang:** FR-SET-04..08 — pemakaian nilai setelan oleh modul lain.

---

## 19. Ekspor Laporan — TERSEDIA (5 Sep 2026, UC-O-26)

Menyerahkan laporan ke akuntan atau pemeriksa pajak dalam bentuk yang bisa mereka olah.
Seluruh endpoint dijaga **`report:export`** dan berlingkup **pemilik job**: identitas
diambil dari token, tidak pernah dari parameter.

**Dua penyimpangan dari §1 yang perlu disadari lebih dulu:**

1. **`POST` membalas JOB, bukan berkas.** Perakitannya berjalan di latar dan layar riwayat
   yang menunggunya — permintaan HTTP yang menahan sampai berkasnya jadi akan kehabisan
   waktu tepat pada periode terpanjang, yakni permintaan yang paling berharga.
2. **`GET /{id}/download` TIDAK berbalut `ApiResponse`** — satu-satunya endpoint di sistem
   ini yang begitu. Yang diunduh browser adalah BYTE berkas; membungkusnya dalam amplop
   berarti klien harus men-decode base64 sebesar berkasnya. **Kegagalannya tetap JSON**
   (dari `GlobalExceptionHandler`), dan itu yang harus diantisipasi klien: tautan
   `<a download>` yang menerima envelope akan menyimpannya sebagai `.xlsx` rusak.

### 19.1 `POST /report-exports` — antrekan job

```jsonc
{
  "reportType": "SALES",          // SALES | RECEIVABLE_AGING | STOCK | OPERATIONAL_ACTIVITY
                                  // | FOC | SALES_PERFORMANCE | TRIP_CLOSURE
  "format": "XLSX",               // XLSX | PDF
  "dateFrom": "2026-08-01",
  "dateTo": "2026-08-31",
  // Saringan opsional; mana yang DIBACA ditentukan jenis laporannya (lihat §19.5).
  "outletId": null,
  "salesUserId": null,
  "productId": null,
  "categoryId": null,
  "locationId": null,
  "movementType": null,           // IN | OUT | ADJUSTMENT | TRANSFER
  "focReason": null,              // SAMPLE | PROMO | BONUS | COMPLAINT_COMPENSATION | OTHER
  "invoiceStatuses": null         // null/kosong = SEMUA, termasuk VOID
}
```

Membalas `ReportExport` (§19.4) berstatus `PENDING`.

**`RECEIVABLE_AGING` mengabaikan `dateFrom`** dan menyeragamkannya menjadi `dateTo` di
server: aging adalah SALDO — ia punya POSISI, bukan rentang. Posisinya **boleh tanggal
lampau**: sisanya direkonstruksi dari `sales.receipt_invoice_allocations` (alokasi dari
kuitansi yang sudah diterima pada tanggal itu dan belum dibatalkan pada tanggal itu),
BUKAN dibaca dari `invoices.paid_amount` yang selalu berisi keadaan hari ini. Penyeragaman
`dateFrom` dilakukan di server, bukan diserahkan ke klien — klien yang lupa akan
menerbitkan job ber-rentang yang lalu dipajang riwayat sebagai periode yang tidak pernah
dipakai perakitnya.

**Pembatalan pun berlingkup waktu:** tagihan yang dibatalkan SESUDAH `dateTo` tetap
dihitung sebagai piutang pada tanggal itu (`invoices.voided_at > dateTo`), sebab saat itu
ia memang terutang. Aturan yang sama berlaku untuk kuitansi yang di-void.

**Sengaja TANPA `X-Idempotency-Key`:** dua permintaan yang sama menghasilkan dua berkas
identik dan tak menyentuh satu pun data — hanya satu baris riwayat berlebih. Alasan yang
sama dengan `POST /files/presign`.

### 19.2 `GET /report-exports?page=&size=` — riwayat

`PageResponse<ReportExport>`, terbaru dulu, `size` baku 10. Lingkupnya pemilik; tak ada
parameter pemilik. Responsnya **tidak pernah memuat byte berkas** — backend membacanya
lewat projection tersendiri, sebab layar ini menyegar dirinya tiap 10 detik selama masih
ada job berjalan.

### 19.3 `GET /report-exports/{id}` — satu job

Sama bentuknya dengan satu baris §19.2. **404 untuk job milik orang lain**, bukan 403.

### 19.4 `GET /report-exports/{id}/download` — unduh berkas

Balasan sukses: byte berkas, `Content-Type` menurut formatnya
(`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` atau
`application/pdf`), plus:

```
Content-Disposition: attachment; filename="laporan-penjualan-2026-08-01-2026-08-31.xlsx";
                     filename*=UTF-8''laporan-penjualan-2026-08-01-2026-08-31.xlsx
Cache-Control: no-store
```

Kegagalan (envelope JSON): 404 job tak ditemukan/bukan milik pemanggil · 409
`REPORT_EXPORT_NOT_READY` · 410 `REPORT_EXPORT_FILE_EXPIRED`.

### 19.5 Bentuk `ReportExport` & saringan per jenis

```jsonc
{
  "id": "…", "reportType": "SALES", "format": "XLSX",
  "status": "SUCCEEDED",          // PENDING | RUNNING | SUCCEEDED | FAILED
  "dateFrom": "2026-08-01", "dateTo": "2026-08-31",
  "filters": { "outletId": null, "invoiceStatuses": ["PAID"] },
  "rowCount": 214,                // null selagi belum selesai; 0 = periode kosong (SAH)
  "fileName": "laporan-penjualan-2026-08-01-2026-08-31.xlsx",
  "fileSizeBytes": 48213,
  "errorCode": null, "errorMessage": null,
  "downloadable": true,           // dihitung SERVER — lihat catatan di bawah
  "startedAt": "…", "finishedAt": "…", "expiresAt": "…", "createdAt": "…"
}
```

**`downloadable` dihitung server dan WAJIB dipakai klien.** Berkas yang sudah disapu
cleanup tetap berstatus `SUCCEEDED`, jadi layar yang menyimpulkannya sendiri dari `status`
akan menawarkan tombol unduh untuk berkas yang tidak ada lagi.

**`rowCount: 0` bukan kegagalan.** Periode kosong (E1) tetap menghasilkan berkas yang berisi
keterangan menyebut periodenya, dan job-nya tetap `SUCCEEDED`. Skema boundary yang memakai
`positiveInt` di sini akan menolak laporan yang benar.

| Jenis | Saringan yang DIBACA | Lingkup waktu |
|---|---|---|
| `SALES` | `outletId`, `invoiceStatuses` | periode |
| `RECEIVABLE_AGING` | `outletId` | **posisi pada `dateTo`**, boleh lampau (`dateFrom = dateTo`) |
| `STOCK` | `productId`, `locationId`, `movementType` | periode untuk mutasi; **saldo = potret saat ini** |
| `OPERATIONAL_ACTIVITY` | `salesUserId` (**wajib**) | periode |
| `FOC` | `outletId`, `focReason` | periode |
| `SALES_PERFORMANCE` | — | periode |
| `TRIP_CLOSURE` | `salesUserId` | periode, diukur terhadap **kapan trip DITUTUP** |

Saringan yang tak relevan bagi jenisnya diabaikan perakit; klien membuangnya sebelum kirim
supaya `filters` yang tersimpan tidak memajang parameter yang tak pernah dipakai.

**Retensi:** berkas 7 hari, baris riwayat 90 hari. Pemisahannya disengaja — riwayat yang
lenyap bersama berkasnya membuat owner mengira ekspornya tak pernah dibuat.

---

## 20. Audit Log — TERSEDIA (8 Sep 2026, UC-O-24)

Jejak perubahan data sensitif (FR-AUDIT-01..04). Kedua endpoint menuntut
**`audit_log:view`**, yang di seed V003 hanya dipegang OWNER. Tabelnya
`reporting.audit_logs` (V014) — **append-only**, tak pernah di-update.

### 20.1 `GET /api/audit-logs` — daftar

| Param | Tipe | Catatan |
|---|---|---|
| `entityType` | string | Nama TABEL (`outlets`, `price_codes`, `products`, `users`, `receipts`, `system_settings`, `role_permissions`). Sengaja bukan enum |
| `action` | enum | `CREATE` `UPDATE` `DELETE` `APPROVE` `REJECT` |
| `userId` | uuid | Pelaku |
| `dateFrom` / `dateTo` | `YYYY-MM-DD` | Keduanya **INKLUSIF** — `dateTo` mencakup seluruh harinya |
| `page` / `size` / `sort` | — | Bawaan `size=20`, `sort=createdAt,desc` |

```jsonc
{
  "content": [{
    "id": "3f1c8a92-…", "createdAt": "2026-09-06T04:12:33",
    "userId": "7a2b9c1d-…", "userName": "Uda Fajri",
    "action": "UPDATE", "entityType": "system_settings",
    "entityId": "b41e7d20-…",
    "summary": "umkm_name 'Aneka Snack' → 'Aneka Snack Minang'"
  }],
  "metadata": { "page": 0, "size": 20, "totalElements": 1, "totalPages": 1,
                "first": true, "last": true, "empty": false },
  "retention": { "retentionMonths": 12, "oldestRetainedAt": "2025-09-06T04:12:33" }
}
```

**Daftar TIDAK membawa `before`/`after`.** Keduanya JSONB tanpa batas panjang, dan satu
halaman berisi 20 baris akan menyeret 40 blok JSON yang hanya dibaca kalau ada yang
membuka salah satunya — pelajaran yang sama dengan kolom BYTEA di §19, hanya lebih ringan.

**`retention` ikut di SETIAP balasan**, bukan endpoint terpisah — inilah yang melayani
skenario gagal E1 UC-O-24. `retentionMonths` dibaca dari
`system_settings.audit_log_retention_months` dengan **fallback dan aturan yang PERSIS sama
dengan `fn_cleanup_audit_logs()`** (V016: cocok `^[0-9]+$`, selain itu 12); bila keduanya
berbeda, layar menyatakan batas yang tidak dipatuhi penyapunya. `oldestRetainedAt` adalah
**BATAS retensi, bukan baris tertua yang benar-benar ada** — penyapunya bulanan, jadi baris
di antara batas dan sapuan terakhir masih tersimpan, dan layar karenanya berkata
"mungkin sudah dihapus", bukan "tidak ada".

**`userName` `null` bersama `userId` `null`** berarti aksi SISTEM (job terjadwal), bukan
"tidak diketahui". Akun ter-soft-delete TETAP terlabeli — jejak yang kehilangan nama
pelakunya begitu orangnya keluar berhenti menjawab pertanyaan yang membuatnya ada.

### 20.2 `GET /api/audit-logs/{id}` — detail

Field §20.1 **plus** `ipAddress`, `userAgent`, dan sepasang potret:

```jsonc
{
  "before": { "basePrice": 12000, "sku": "KRP-001", "name": "Keripik Balado" },
  "after":  { "basePrice": 13000, "sku": "KRP-001", "name": "Keripik Balado" }
}
```

Keduanya **objek JSON, bukan String**: dialognya membandingkan kunci demi kunci, dan
mengirimkannya sebagai String memaksa klien mem-parse data yang belum lewat skema
boundary. `before` `null` untuk CREATE, `after` `null` untuk DELETE. **Keduanya null**
untuk reset password — yang berubah adalah satu-satunya field yang tak boleh muncul di
layar ini, dan sepasang objek kosong berdampingan terbaca sebagai "tidak ada yang
berubah". 404 `RESOURCE_NOT_FOUND` bila id tak ada.

### 20.3 Siapa yang menulis, dan dengan jaminan apa

| Entitas | Aksi | Modul |
|---|---|---|
| `system_settings` | UPDATE | `snack-reporting` — **sinkron**, di dalam transaksi |
| `outlets` | CREATE · UPDATE · DELETE | `snack-master` — lewat event |
| `price_codes` | CREATE · UPDATE · DELETE | `snack-master` — lewat event |
| `products` | UPDATE (**hanya `base_price`**) | `snack-master` — lewat event |
| `users` | CREATE · UPDATE · DELETE | `snack-auth` — lewat event |
| `receipts` | CREATE · **DELETE** (= VOID) | `snack-sales` — lewat event |

**Dua jalur dengan jaminan BERBEDA, dan itu disengaja.** Pengaturan sistem memanggil
`AuditLogRecorder` langsung — jejak dan perubahannya hidup-mati bersama. Empat entitas
lain berdiri di modul yang dilarang mengimpor kelas itu (ArchUnit), jadi mereka
memancarkan `AuditLogEvent` (`snack-common`) yang disimpan `AuditLogEventListener` dengan
`@TransactionalEventListener(AFTER_COMMIT)`. Konsekuensinya harus disadari: **baris audit
bisa hilang** bila penyimpanannya gagal sementara perubahannya sudah commit — harga yang
dibayar supaya jejak audit tak pernah membatalkan perubahan yang sah. Listener biasa akan
merusak arah yang berlawanan: mencatat perubahan yang ternyata di-rollback.

**VOID kuitansi dipetakan ke `DELETE`.** CHECK constraint V014 tak mengenal `VOID`, dan di
antara lima aksi yang ada, `DELETE` paling dekat maknanya bagi pembaca — dokumennya
berhenti berlaku.

**Produk hanya dicatat saat `base_price` BERUBAH** (no-op guard). Nama, kategori, dan
satuan tidak melahirkan baris: skenario alternatif UC-O-24 menolak mencatat segalanya,
sebab log yang penuh perubahan yang tak seorang pun cari berhenti bisa dibaca.

**Potret pengguna adalah ALLOWLIST, bukan salinan baris** — `passwordHash` tidak boleh
pernah sampai ke tabel yang justru dipajang di layar owner oleh fitur ini.

### 20.4 Retensi (FR-AUDIT-04)

`fn_cleanup_audit_logs()` (V016) dipicu **bulanan** oleh `AuditLogCleanupJob`
(`0 0 3 1 * *`, zona `Asia/Jakarta`) untuk instalasi Postgres polos; bila extension
`pg_cron` tersedia, V016 mendaftarkan jadwalnya sendiri. Menjalankan keduanya tidak
berbahaya — DELETE-nya idempoten. Aturan retensinya **tidak disalin ke Java**: dua
definisi yang berdampingan pasti menyimpang, dan yang menyimpang adalah batas hilangnya
data.

---

## Lampiran

- **DB Schema**: lihat [DB_SCHEMA.md](DB_SCHEMA.md) untuk DDL lengkap & relasi tabel.
- **PRD**: lihat [PRD.md](PRD.md) untuk konteks bisnis & FR mapping.
- **PDD**: lihat [PDD.md](PDD.md) untuk arsitektur, UML, dan UI/UX.
