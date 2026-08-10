# Tech Debt

Daftar utang teknis yang **sudah diverifikasi ada di kode**, bukan ide perbaikan.
Setiap baris menyebut: di mana, apa gejalanya bagi pengguna, dan kenapa belum dikerjakan.

`DEV_TASKS.md` tetap tracker pekerjaan fitur; berkas ini khusus hal yang sudah terlanjur
terpasang dan diketahui belum benar. Kalau sebuah utang dilunasi, **hapus barisnya** —
jangan ditandai selesai, supaya daftar ini selalu sependek kenyataannya.

Terakhir ditinjau: 11 Agu 2026. Sepuluh Agustus: lima utang lama dilunasi (rute yang bisa
dihapus saat dipakai trip, nama rute tak unik, rute tak bisa dikosongkan, param wajib
hilang → 500, izin menu ≠ izin endpoint). Sebelas Agustus: **identitas akun tak bisa
dikoreksi** dilunasi bersama layar `/owner/users` — email kini bisa diubah
(`PUT /users/{id}`), dan password punya dua jalurnya sendiri
(`POST /users/{id}/reset-password`, `POST /auth/change-password`); API_CONTRACT §4.1
diperbarui. Barisnya **dihapus**, bukan ditandai selesai; penomoran dipakai ulang untuk
cacat yang baru ditemukan.

---

## Cacat yang menyentuh pengguna

### D-1 · Dashboard hidup di mock saja — gagal-muat di backend nyata
**Di mana:** tidak ada `DashboardController` di mana pun (`snack-reporting` hanya punya
`ForecastController`), padahal `apps/web/src/features/owner/dashboard/api/views.ts`
memanggil `GET /api/dashboard/owner?period=`.
**Gejala:** dengan `API_BASE_URL` terisi, `/owner/dashboard` menampilkan keadaan
gagal-muat ("Data tidak ditemukan" + "Coba lagi") — **diverifikasi langsung**: endpointnya
membalas **404**, dan layarnya benar-benar merender `LoadError`. Ini layar pertama yang
dilihat owner setelah login, sekaligus acuan visual seluruh layar lain.
Berlaku juga untuk `/warehouse/dashboard` (`GET /api/dashboard/warehouse` → 404), yang
bahkan belum punya route mock.
**Sudah ada separuh jalan:** DTO-nya lengkap di `snack-reporting/model` —
`OwnerDashboardResponse`, `WarehouseDashboardResponse`, `SalesDashboardResponse`; yang
belum ada hanya controller + service perakitnya.
**Kenapa belum:** angka dashboard menjumlahkan lintas modul (penjualan, stok, trip), dan
sisi TULIS penjualan belum ada (T-2) sehingga sebagian angkanya belum punya sumber jujur.
**Menyesatkan:** komentar di `views.ts` berbunyi "saat `API_BASE_URL` diisi → Spring
Boot", seolah jalur itu sudah ada. Perbaiki komentarnya bila controllernya belum digarap.

---

## Yang sengaja ditunda (bukan cacat, tapi jangan lupa)

| # | Hal | Catatan |
|---|---|---|
| T-1 | `POST /outlets/{id}/reject` | Layar sengaja tidak menampilkan tombolnya selama endpointnya belum ada. Bila dibuat: status → `INACTIVE`, `notes` WAJIB, non-`PENDING_APPROVAL` → 422. |
| T-2 | Sisi TULIS modul penjualan | Quotation → invoice → receipt, check-in/checkout kunjungan. Sesi 10 Agu hanya membuka sisi BACA. Ini yang memblokir aplikasi mobile sales. |
| T-3 | `GET /sync/pull` | DTO-nya sudah ada (`snack-platform/.../SyncPullResponse`), perakitnya belum. Mobile tidak bisa sinkron tanpa ini. |
| T-4 | **Tidak ada daftar penjualan se-perusahaan** | `GET /invoices` & `/receivables` MEWAJIBKAN `outletId` (400 bila absen) — yang ada baru "invoice milik satu outlet", belum "seluruh invoice". Akibatnya layar `/owner/invoices` dan `/owner/receivables` belum bisa digarap jujur meski mock-nya sudah ada: di mode mock ia bisa dibuat menampilkan semuanya, di backend nyata tidak ada endpoint yang melayaninya. Yang dibutuhkan: `outletId` jadi opsional + filter `?status=`, `?tripId=`, `?dueBefore=` (dan `/activities`: `?tripId=`, `?status=`). Sengaja menunggu layar yang memakainya — tapi jangan mulai layarnya sebelum ini ada. |
| T-5 | Impor CSV harga (FR-PRICE-02) | Endpoint bulk lama dibuang bersama model harga per-outlet. Bila digarap, targetnya `price_code_items`. |
| T-6 | Penjadwalan & riwayat harga | `price_code_items` sengaja tanpa dimensi waktu — invoice lama sudah menyimpan harganya sendiri. Jangan tambahkan `effective_from` "sekalian". |
| T-7 | Nomor dokumen seed mulai `900001` | Akal-akalan agar `platform.document_sequences` tidak perlu di-seed (DB_SCHEMA §8.4 + `DocumentNumberServiceIT` menjaga barisnya lahir dari service). Bukan masalah sampai ada 900.000 dokumen. |
| T-8 | Matriks izin per peran (`PUT /roles/{id}/permissions`) | Endpoint + `GET /permissions` sudah lengkap & ber-test, mock-nya pun ada — yang belum layarnya. Sengaja BUKAN bagian `/owner/users`: 40+ izin × 3 peran, dan pola drafnya lebih dekat ke `owner/pricing/[id]` (tahan perubahan lalu kirim sekali) daripada ke daftar pengguna. Bila digarap, buat `/owner/roles` terpisah. |
| T-10 | **Sebab 409 email dijelaskan FE, seharusnya BE** | `PUT/POST /users` membalas `DUPLICATE_RESOURCE` + `"User dengan email 'x' sudah ada"`. Itu tidak menyebut sebab yang sebenarnya — email milik akun yang sudah DIHAPUS pun tetap terpakai (`users.email` UNIQUE global menembus soft-delete). Sekarang penjelasannya ditulis di `user-form.tsx`, padahal **datanya wewenang backend**: hanya BE yang tahu email itu milik akun aktif atau akun terhapus, dan FE menebak dengan menyamaratakan keduanya. Bila digarap: bedakan di `UserServiceImpl` (dua kode, mis. `DUPLICATE_RESOURCE` vs `EMAIL_RESERVED_BY_DELETED`) lalu petakan masing-masing di katalog §16.2 + `ERROR_MESSAGES`, dan hapus kalimat buatan tangan di form. Catatan: `messageForCode` sengaja mengabaikan `message` server untuk code yang dikenal, jadi menambah KODE — bukan memperbaiki kalimat backend — yang menyelesaikannya. |
| T-9 | Sesi web yang dibuat SEBELUM `web:user-sessions` ada tidak ter-index | Konsekuensinya: reset/ganti password tidak mencabutnya secara eksplisit. Bukan kebocoran permanen — refresh token-nya ikut di-revoke, jadi sesi itu mati saat access token-nya habis (≤1 jam) dan TTL-nya sendiri (30 hari) menghapus sisanya. Hilang sendiri setelah semua orang login ulang sekali. |

---

## Layar yang masih placeholder

10 layar jadi, **15 placeholder** (`shared/ui/under-construction`). Yang backend-nya sudah
siap dan tinggal layarnya:

- **Peran GUDANG — 7 layar, NOL yang jadi.** `snack-stock` lengkap & ber-test (saldo,
  mutasi, opname, batch produksi); mock web sudah ada untuk saldo/mutasi/batch, belum untuk
  opname. Satu peran penuh yang login lalu tidak menemukan apa pun.
- `/owner/forecast` — `ForecastController` lengkap.

Sisanya (`invoices`, `receivables`, `refunds`, `reports`, `trips`, `audit-logs`,
`settings`) menunggu modul backendnya.
