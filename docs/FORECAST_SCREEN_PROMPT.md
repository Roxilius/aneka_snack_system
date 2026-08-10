# Brief: Layar Forecast Produk (`/owner/forecast`)

Untuk sesi implementasi berikutnya. Baca `CLAUDE.md` dan `docs/TECH_DEBT.md` dulu.
Acuan terdekat: **`owner/dashboard`** (pemilih periode di URL, kartu ringkasan) dan
**`owner/products`** (daftar padat + toolbar). Layar ini **BACA-SAJA** — tidak ada panel
geser, tidak ada dialog konsekuensi, tidak ada Server Action mutasi.

## Kenapa sekarang

Ini sisa layar owner dengan backend yang **sudah lengkap DAN mock-nya sudah ada** —
paling murah dari semua yang tersisa. `ForecastController` jadi, route mock
`src/app/api/forecast/products` jadi, tipe `ProductForecast` dan `productForecastSchema`
jadi, `mockProductForecasts` jadi. Praktis hanya layarnya yang belum ada.

Nilainya bagi owner: satu-satunya layar yang menjawab "apa yang harus saya produksi
minggu ini" — menggabungkan rata-rata penjualan dengan sisa stok.

## Yang sudah tersedia

**Endpoint** (`forecast:view`, diverifikasi hidup di backend nyata):

```
GET /api/forecast/products?period=30|60|90&productId=<opsional>
```

- Balasannya **`List` polos, BUKAN `PageResponse`** — mengikuti bentuk
  `/stock/balances/low-stock` untuk daftar seukuran katalog. Jangan paksakan paginasi.
- `period` di luar {30, 60, 90} **dijatuhkan ke 30**, bukan ditolak 400 — keputusan sadar
  di controller: ini layar ringkasan, dan gagal total karena satu angka di URL lebih
  merugikan daripada menampilkan jendela baku. **Layar harus menghormati itu**: jangan
  menambahkan validasi sendiri yang menolak, tapi pemilih periodenya cukup menawarkan
  tiga nilai yang didukung.

**Bentuk respons nyata** (disalin dari backend yang berjalan):

```jsonc
{ "productId": "…", "productName": "Keripik Sanjai Balado 100g",
  "movingAverage30": 0, "currentStock": 0, "estimatedDaysCover": 999,
  "reorderSuggestion": { "qty": 50, "urgency": "HIGH" } }
```

**Tipe & kontrak sudah ada**: `ProductForecast` di `@anekasnack/types`,
`productForecastSchema` di `packages/contracts` (sudah menguji `reorderSuggestion: null`
dan menolak `urgency` di luar LOW/MEDIUM/HIGH). **Nav sudah benar**: `/owner/forecast` →
`PERMISSIONS.FORECAST_VIEW`, sama dengan `@PreAuthorize` endpoint-nya.

## Jebakan yang WAJIB diperhatikan

1. **`estimatedDaysCover: 999` adalah sentinel, bukan angka.** Dengan seed sekarang
   SELURUH produk membalas `movingAverage30: 0`, `currentStock: 0`,
   `estimatedDaysCover: 999`, `urgency: "HIGH"` — karena belum ada penjualan yang tercatat.
   Menampilkan "999 hari" apa adanya berarti layar berbunyi "stok aman untuk 2,7 tahun"
   pada produk yang stoknya justru NOL. Terjemahkan: bila `movingAverage30 === 0`, yang
   benar adalah "belum ada penjualan — belum bisa dihitung", bukan angka hari.
   **Keadaan inilah yang akan dilihat siapa pun yang menjalankan proyek ini pertama kali**,
   jadi ia bukan kasus pinggiran.
2. **`reorderSuggestion` boleh `null`** (`.nullish()` di kontrak) — baris tanpa saran
   tetap harus tampil, jangan disaring diam-diam.
3. **Angka agregat SELALU dari BE.** Jangan menghitung ulang `estimatedDaysCover` atau
   menurunkan `urgency` sendiri di layar meski rumusnya kelihatan sepele — kalau BE
   mengubah rumusnya, layar akan diam-diam menyimpang.
4. **`period` bukan `days`.** Nama parameternya `period`; jangan tertukar dengan
   `?days=` milik `/invoices/summary`.

## Bagian 1 — Fitur `features/owner/forecast`

```
features/owner/forecast/
  index.ts                       permukaan publik (page HANYA impor dari sini)
  params.ts + params.test.ts     FORECAST_PERIODS, parseForecastQuery, buildForecastHref
  selectors.ts + selectors.test.ts   terjemahan sentinel + pengurutan + ringkasan
  types.ts                       ForecastRowView, ForecastSummary
  api/views.ts                   listProductForecastsView
  components/                    forecast-view, forecast-table, forecast-toolbar,
                                 forecast-summary, forecast-skeleton
```

**`params.ts`** — URL-first: `?period=30|60|90` (baku 30) + `?urgency=` (opsional, filter
di klien; daftarnya seukuran katalog sehingga tak perlu ke server). Nilai `period` yang
tidak dikenal dinormalkan ke 30 di sini juga, supaya URL dan tampilan sepakat.

**`selectors.ts`** — MURNI, ini satu-satunya bagian yang wajib ber-test:
- `toRows(forecasts)` → menerjemahkan sentinel: `movingAverage30 === 0` →
  `coverLabel: "belum ada penjualan"`, selain itu `"N hari"`.
- Urutan tampilan: **paling mendesak di atas** (`HIGH` → `MEDIUM` → `LOW` → tanpa saran),
  lalu `estimatedDaysCover` menaik. Owner membuka layar ini untuk tahu apa yang harus
  diproduksi duluan; urutan abjad membuatnya harus memindai sendiri.
- `summarize(rows)` → berapa produk mendesak, berapa yang belum bisa dihitung. Ini isi
  kartu ringkasan di atas tabel.

## Bagian 2 — Layar

```
/owner/forecast   PRODUK · RATA-RATA <period> HARI · STOK KINI · CUKUP UNTUK · SARAN
```

- **Pemilih periode 30/60/90** di toolbar (URL-first, pola `owner/dashboard`), bukan
  dropdown yang menyimpan state sendiri — supaya tautannya bisa dikirim.
- **Kartu ringkasan** di atas tabel: "N produk perlu diproduksi", "M produk belum bisa
  dihitung". Angka-angkanya dari `summarize`, bukan dihitung ulang di JSX.
- Kolom "Cukup untuk" menampilkan hasil terjemahan sentinel, bukan `999`.
- `urgency` sebagai badge BERKATA ("Mendesak" / "Segera" / "Aman"), bukan hanya warna —
  warna saja tidak terbaca di cetakan hitam-putih maupun oleh sebagian pengguna.
- Keadaan kosong membedakan "belum ada produk" dari "tidak ada yang cocok dengan filter".
- Tabel penuh ≥1024px, kartu di bawahnya. `.tabular` untuk seluruh angka.

## Pekerjaan pendukung

- `apps/web/eslint.config.mjs`: tambah `"owner/forecast"` ke `FEATURES`.
- `packages/contracts`: `productForecastSchema` sudah ada dan sudah ber-fixture —
  periksa saja apakah masih cocok dengan respons nyata di atas; tambah kasus
  `movingAverage30: 0` + `estimatedDaysCover: 999` sebagai golden fixture bila belum ada,
  karena justru itu keadaan baku instalasi baru.
- Docs: `API_CONTRACT` (bila ada yang meleset dari perilaku nyata), `DEV_TASKS`,
  `FE-MOCK-CHECKLIST`.
- **Mock**: `src/app/api/forecast/products/route.ts` sudah ada — periksa apakah ia
  menghormati `?period=` dan `?productId=`; kalau belum, lengkapi supaya mode mock tidak
  menjanjikan filter yang backend nyata layani (atau sebaliknya).

## Aturan yang mengikat

- `pnpm lint && pnpm typecheck && pnpm test` dan `mvn -o test` hijau.
- `searchParams` adalah **Promise** — di-`await`.
- `features/*` tidak saling impor; halaman impor hanya lewat `index.ts`.
- Test hanya untuk modul MURNI (`params.ts`, `selectors.ts`) — bukan komponen.
- Responsif 390/768/1024/1440, terang & gelap; tabel tidak boleh digulir menyamping.
- Komentar bahasa Indonesia, menerangkan ALASAN, menyebut rujukan.

## Verifikasi

Mock: `pnpm --filter web dev`, login `owner@anekasnack.com` / `password123`.
Backend nyata: lihat prosedur lengkap di [USERS_SCREEN_PROMPT.md](USERS_SCREEN_PROMPT.md)
(termasuk `.env.local` tanpa BOM dan dua jebakan verifikasi yang sudah pernah memakan
korban: route mock tetap melayani port 3100 apa pun isi `API_BASE_URL`, dan jangan
menebak `Next-Action` id).

Buktikan di kedua mode:
1. mengganti periode 30 → 60 → 90 mengubah URL DAN angkanya, dan tautannya bisa dibuka
   langsung di tab baru dengan hasil yang sama;
2. `?period=45` (tak didukung) menampilkan data 30 hari tanpa error — sesuai perilaku
   controller, bukan halaman gagal;
3. dengan database seed apa adanya, layar TIDAK berbunyi "cukup untuk 999 hari" pada
   produk berstok nol;
4. produk tanpa `reorderSuggestion` tetap muncul di daftar;
5. tidak ada scroll horizontal di 390px.
