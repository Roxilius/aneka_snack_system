# Owner Flow End-to-End
## Sistem Inventory & Penjualan Aneka Snack Minang

| Atribut | Nilai |
|---|---|
| **Versi** | 1.0 |
| **Tanggal** | 27 Mei 2026 |
| **Penulis** | Fajri Khairan Masti |
| **Status** | Final Draft — Fase Elaboration RUP |
| **Fokus** | Role **Owner** — user journey end-to-end & detail fitur |

### Revision History

| Versi | Tanggal | Catatan |
|---|---|---|
| 1.0 | 27 Mei 2026 | Initial draft — 22 fitur owner (15 eksisting + 7 baru) |
| 1.1 | 19 Juli 2026 | Penyesuaian mengikuti pendalaman alur bisnis — lihat [PRD.md](PRD.md), [DB_SCHEMA.md](DB_SCHEMA.md), [API_CONTRACT.md](API_CONTRACT.md) |

Beberapa catatan dari pendalaman alur bisnis (Juli 2026) yang menyangkut sisi owner. Saat trip ditutup, sisi stok (opname van, pengembalian barang, pencatatan barang rusak) dikerjakan gudang, sedangkan owner yang menutup trip dan mencocokkan setoran — angka yang seharusnya disetor dihitung sistem dari tunai penjualan dikurangi biaya, lalu dibandingkan dengan uang fisik. (Komponen refund dicabut 14 Agu 2026 bersama seluruh fiturnya.)

Refund **dicabut seluruhnya 14 Agu 2026** (PRD §10.15): retur diselesaikan lewat swap barang, dan penerimaan uang yang salah dicatat dibatalkan lewat void receipt. Keputusan produksi tetap di tangan owner berdasarkan peringatan stok menipis, dan gudang yang mengeksekusi. Persetujuan outlet jarang terjadi dan bisa didelegasikan lewat pengaturan hak akses.

Cakupan MVP juga bertambah: cargo, titip barang, biaya trip, dan setoran kini termasuk di dalamnya. Perlu dicatat bahwa "konsinyasi" berbeda dari "titip barang" (lihat PRD). Status `IN_PROGRESS` yang muncul di dokumen ini mengacu pada status trip, dan itu tetap berlaku.

---

## Daftar Isi

1. [Pendahuluan](#1-pendahuluan)
2. [Persona Owner Recap](#2-persona-owner-recap)
3. [Daily Routine Owner — User Journey](#3-daily-routine-owner--user-journey-end-to-end)
4. [Daftar 22 Fitur Owner](#4-daftar-22-fitur-owner)
5. [Detail Fitur Per Modul](#5-detail-fitur-per-modul)
6. [Sequence Diagram untuk 3 Flow Owner Kritis](#6-sequence-diagram-untuk-3-flow-owner-kritis)
7. [Navigation Map Owner Web](#7-navigation-map-owner-web)
8. [RBAC: Permissions Owner](#8-rbac-permissions-owner)
9. [Lampiran](#9-lampiran)

---

## 1. Pendahuluan

### 1.1 Tujuan Dokumen

Dokumen ini melengkapi [PRD.md](PRD.md), [PDD.md](PDD.md), [DB_SCHEMA.md](DB_SCHEMA.md), dan [API_CONTRACT.md](API_CONTRACT.md) dengan **fokus khusus pada role Owner**. Tujuannya:
- Memberikan gambaran **holistik** kerja owner di sistem (bukan per-fitur terpisah).
- Mendokumentasikan **fitur tambahan** yang spesifik untuk owner: Audit Log, System Settings, Performance per Sales, Notifikasi In-App, Export Laporan, Bulk Import, dan Trip Monitoring Real-Time.
- Membantu **onboarding** developer & memberikan referensi user journey untuk pengujian (UAT).

### 1.2 Audience

| Pembaca | Bagian yang Relevan |
|---|---|
| Mahasiswa & Dosen Pembimbing | §3 user journey, §6 sequence diagram |
| Developer Backend | §5 detail fitur (endpoint), §8 RBAC |
| Developer Frontend (Next.js) | §3 user journey, §5 wireframe, §7 navigation map |
| Owner UMKM (untuk UAT) | §3 daily routine, §4 daftar fitur |

### 1.3 Referensi

- [PRD.md](PRD.md) — definisi requirement & user stories Owner (§9.1, §10).
- [PDD.md](PDD.md) — arsitektur, activity diagram, state diagram, design system.
- [DB_SCHEMA.md](DB_SCHEMA.md) — tabel `audit_logs`, `system_settings`, `notifications`, `bulk_imports`.
- [API_CONTRACT.md](API_CONTRACT.md) — endpoint `/audit-logs/*`, `/system-settings/*`, `/performance/*`, `/notifications/*`, `/reports/*/export`, `/bulk-imports/*`, `/trips/{id}/live-monitor`.

> **Koreksi 12 Agu 2026.** Peta rute di bawah ditulis sebelum layar dibuat, dan dua hal
> ternyata berbeda dari rancangannya. Pertama, **tak ada `/trips/create`**: membuat trip
> adalah PANEL di atas daftar (`?new=1`), sama seperti seluruh layar master data — halaman
> tersendiri memaksa owner kehilangan daftar yang sedang dilihatnya. Kedua, seluruh rute
> owner berawalan `/owner/*` (grup shell App Router), bukan telanjang seperti tertulis di
> sini.

---

## 2. Persona Owner Recap

| Atribut | Nilai |
|---|---|
| Nama (fiktif) | Bapak Hasan |
| Usia | ~50 tahun |
| Pendidikan | SMA |
| Peran | Pemilik UMKM Aneka Snack Minang sejak 2016 |
| Lokasi kerja | Kantor pusat Padang Panjang |
| Device | Laptop (Chrome/Edge) — akses web app |
| Tingkat literasi digital | Menengah — terbiasa dengan WhatsApp, mobile banking, sedikit Excel |
| Pain Point Utama | Terlambat tahu performa sales; sulit verifikasi setoran; pencatatan piutang manual; tidak ada tren penjualan |
| Tujuan dengan Sistem | Dashboard sederhana, real-time, dengan tombol-tombol jelas; tidak butuh training rumit |

---

## 3. Daily Routine Owner — User Journey End-to-End

**Gambar 3.1** Activity Diagram Hari Kerja Owner

```mermaid
flowchart TD
    Start([Pagi: Buka Browser]) --> Login[Login ke Web App]
    Login --> Dashboard[Dashboard Owner]
    Dashboard --> CheckNotif{Ada badge<br/>notifikasi?}

    CheckNotif -- Ada --> OpenNotif[Buka drawer notifikasi]
    OpenNotif --> NotifType{Tipe notif?}

    NotifType -- Outlet pending --> ApproveOutlet[Buka detail outlet baru]
    ApproveOutlet --> SetPrice{Set harga sekarang?}
    SetPrice -- Ya --> InputPrice[Set harga per produk]
    SetPrice -- Tidak --> ApproveOnly[Approve outlet]
    InputPrice --> ApproveOnly
    ApproveOnly --> AuditLog1[Log ke audit_logs]
    AuditLog1 --> Dashboard

    NotifType -- Low stock --> ViewLowStock[Lihat list low-stock items]
    ViewLowStock --> ContactWH[Koordinasi dengan Warehouse<br/>off-system]
    ContactWH --> Dashboard

    CheckNotif -- Tidak --> Dashboard

    Dashboard --> SiangPick{Aktivitas siang}

    SiangPick -- Monitor Trip --> TripList[List trip IN_PROGRESS]
    TripList --> TripDetail[Detail trip + live monitor]
    TripDetail --> SeeMap[Map GPS last check-in sales]
    SeeMap --> SeeFeed[Activity feed live + dokumen baru]
    SeeFeed --> AutoRefresh[Auto-refresh 30s polling]
    AutoRefresh --> Dashboard

    SiangPick -- Master Data --> MasterMenu{Mau apa?}
    MasterMenu -- Add Product --> AddProduct[Form product baru]
    MasterMenu -- Edit Pricing --> PriceMenu{Single atau bulk?}
    PriceMenu -- Single --> EditSinglePrice[Edit 1 outlet-product]
    PriceMenu -- Bulk --> BulkImport[Upload CSV outlet_product_prices]
    BulkImport --> PreviewImport[Preview validasi]
    PreviewImport --> ConfirmImport[Confirm commit]
    MasterMenu -- Add Outlet --> AddOutlet[Form outlet baru, status ACTIVE langsung]
    MasterMenu -- Add Route --> AddRoute[Form route + assign outlets + sales]
    MasterMenu -- Manage User --> ManageUser[CRUD user + assign role]
    AddProduct --> Dashboard
    EditSinglePrice --> Dashboard
    ConfirmImport --> Dashboard
    AddOutlet --> Dashboard
    AddRoute --> Dashboard
    ManageUser --> Dashboard

    SiangPick -- Sistem Settings --> SettingsPage[System Settings page]
    SettingsPage --> EditSetting[Edit nilai setting]
    EditSetting --> SaveSettings[Save + audit log]
    SaveSettings --> Dashboard

    Dashboard --> SorePick{Aktivitas sore}

    SorePick -- Performance Sales --> PerfPage[Performance per Sales ranking]
    PerfPage --> DrillDown[Drill-down 1 sales: detail KPI]
    DrillDown --> Dashboard

    SorePick -- Forecast --> ForecastPage[Forecasting view]
    ForecastPage --> ReorderSuggest[Lihat reorder suggestion]
    ReorderSuggest --> Dashboard

    SorePick -- Export Laporan --> ExportModal[Pilih jenis laporan + periode + format]
    ExportModal --> DownloadFile[Download PDF/Excel]
    DownloadFile --> Dashboard

    SorePick -- Audit Log --> AuditPage[Filter audit log: entity/user/date]
    AuditPage --> ViewDetail[Lihat before/after snapshot]
    ViewDetail --> Dashboard

    Dashboard --> Penutup{Selesai hari?}
    Penutup -- Ya --> Logout[Logout]
    Logout --> End([Selesai])
    Penutup -- Tidak --> Dashboard
```

### 3.1 Skenario Realistis Hari Kerja

| Waktu | Aktivitas | Fitur Terkait |
|---|---|---|
| 08:00 | Buka browser, login | F-01 |
| 08:05 | Lihat badge: "3 outlet pending, 5 low-stock, 2 top-up menunggu" | F-19 |
| 08:10 | Approve 2 outlet baru, sambil set harga produk untuk masing-masing | F-06, F-08 |
| 08:25 | Batalkan 1 receipt yang salah dicatat sales (alasan wajib) | F-11 |
| 08:40 | Buka dashboard, lihat sales kemarin (Rp 28.5jt), top product, low-stock list | F-02 |
| 09:00 | Buka monitor Trip Aceh (Uda Budi), lihat lokasi GPS, dokumen baru terbit | F-22 |
| 10:00 | Koordinasi dengan Warehouse via WA tentang low-stock karak kaliang | (off-system) |
| 11:00 | Bulk import CSV harga outlet baru (Sumut wilayah baru) | F-21 |
| 13:00 | Lihat ranking performance sales bulan ini | F-18 |
| 14:00 | Export laporan sales bulan Mei ke Excel untuk akuntan | F-20 |
| 15:00 | Lihat forecast & reorder suggestion → keputusan produksi karak kaliang | F-12 |
| 16:00 | Cek audit log untuk dispute setoran sales (Trip April) | F-16 |
| 17:00 | Update system setting `default_invoice_due_days` dari 14 ke 21 (kebijakan baru) | F-17 |
| 17:30 | Logout | F-01 |

---

## 4. Daftar 22 Fitur Owner

### 4.1 Fitur Eksisting (15)

| ID | Fitur | Akses Menu | FR PRD |
|---|---|---|---|
| F-01 | Login + Refresh + Logout | Sidebar Profile | FR-AUTH-* |
| F-02 | Dashboard Owner (KPI + chart) | Sidebar Dashboard | FR-DASH-01 |
| F-03 | Manage Users + Role-Permission | Sidebar User Management | FR-MD-06, FR-RBAC-03 |
| F-04 | CRUD Categories | Sidebar Master Data | FR-MD-01 |
| F-05 | CRUD Products (+ base price, threshold) | Sidebar Master Data | FR-MD-02 |
| F-06 | CRUD Outlets + Approve outlet baru | Sidebar Outlet | FR-MD-03, FR-MD-04 |
| F-07 | CRUD Routes + assign outlets + sales | Sidebar Route | FR-MD-05 |
| F-08 | Set Outlet-Product Pricing (per-pair) | Sidebar Pricing | FR-PRICE-01, FR-PRICE-03 |
| F-09 | Bulk update Pricing (CSV) | Sidebar Pricing | FR-PRICE-02 (elaborasi di F-21) |
| F-10 | Create Trip + assign sales | Sidebar Trip | FR-TRIP-01 |
| F-11 | Batalkan Receipt Salah Catat (`receipt:void`) | Detail Invoice / Receipt | FR-PAY-09 |
| F-12 | Forecast + Reorder Suggestion | Sidebar Forecast | FR-FCST-* |
| F-13 | Lihat Receivable & Outstanding Invoice | Sidebar Receivable | FR-AR-* |
| F-14 | Lihat FOC Report | Sidebar Laporan | FR-FOC-08 |
| F-15 | Lihat Trip Closure summary | Sidebar Trip → Detail | FR-TRIP-03 |

### 4.2 Fitur Baru (7) — Detail di §5

| ID | Fitur | Akses Menu | FR PRD Baru |
|---|---|---|---|
| F-16 | Audit Log Viewer | Sidebar Audit Log | FR-AUDIT-* |
| F-17 | System Settings | Sidebar Settings | FR-SET-* |
| F-18 | Performance per Sales | Sidebar Laporan → Performance | FR-PERF-* |
| F-19 | Notifikasi In-App | Topbar (bell icon) | FR-NOTIF-* |
| F-20 | Export Laporan (PDF & Excel) | Sidebar Laporan | FR-EXPORT-* |
| F-21 | Bulk Import Master Data | Sidebar Master Data → Import | FR-IMPORT-* |
| F-22 | Trip Monitoring Real-Time | Sidebar Trip → Detail Trip aktif | FR-TRIPMON-* |

---

## 5. Detail Fitur Per Modul

> **Catatan**: F-01 hingga F-15 sudah didokumentasikan di [PRD.md §10](PRD.md#10-persyaratan-fungsional). Section ini menjabarkan fitur **baru** (F-16 s/d F-22) secara detail.

### F-16 Audit Log Viewer

#### Deskripsi
Owner dapat melihat history modifikasi data sensitif (outlet, harga, user, receipt, system settings) dengan filter periode, user, dan tipe action. Setiap entry menampilkan snapshot **before** dan **after** dalam format JSON yang mudah dibaca.

#### Acceptance Criteria
- AC-1: Owner dapat akses halaman Audit Log dari sidebar.
- AC-2: Filter tersedia: tanggal range, user (siapa modify), entity type (outlet/receipt/dll), action (CREATE/UPDATE/DELETE/APPROVE).
- AC-3: Setiap row tampilkan: timestamp, user, action, entity_type + entity_id, ringkasan perubahan (1-line summary).
- AC-4: Click row → modal tampil before & after JSON side-by-side dengan highlight perbedaan.
- AC-5: Paginated 50 row per page; sort by timestamp DESC default.
- AC-6: Audit log retention 1 tahun; data lebih lama auto-cleanup via cron.

#### Activity Diagram

```mermaid
flowchart LR
    A([Owner buka sidebar Audit Log]) --> B[GET /audit-logs paginated default]
    B --> C[Tampil daftar audit]
    C --> D{Apply filter?}
    D -- Ya --> E[Set filter date/user/entity/action]
    E --> F[GET /audit-logs dengan query params]
    F --> G[Tampil hasil terfilter]
    D -- Tidak --> G
    G --> H{Click row?}
    H -- Ya --> I[GET /audit-logs/id detail]
    I --> J[Modal: before vs after JSON]
    J --> G
    H -- Tidak --> End([Selesai])
```

#### Wireframe

```
┌────────────────────────────────────────────────────────────────────────┐
│ [≡] Audit Log                                          [👤 Hasan ▼]   │
├──────┬─────────────────────────────────────────────────────────────────┤
│ 📊   │ Filter: [Date 01-31 May 2026] [User: All ▼] [Entity: All ▼]    │
│ ...  │         [Action: All ▼]  [Search...]               [🔄 Refresh] │
│      │                                                                 │
│ 📜   │ ─────────────────────────────────────────────────────────────  │
│ Audit│  TIMESTAMP         USER       ACTION    ENTITY        SUMMARY  │
│      │ ─────────────────────────────────────────────────────────────  │
│      │  2026-05-27 14:30  Hasan      VOID      receipt OR-0526-001    │
│      │                                          method CASH → APPROVED│
│      │  2026-05-27 11:15  Hasan      UPDATE    outlet OL-005          │
│      │                                          price KSB 12k → 13k   │
│      │  2026-05-27 09:45  Hasan      APPROVE   outlet OL-006          │
│      │                                          status PENDING→ACTIVE │
│      │  2026-05-27 09:00  System     CREATE    user sales@anka...    │
│      │                                                                │
│      │ ─────────────────────────────────────────────────────────────  │
│      │  [< Prev]  Page 1 of 18  [Next >]                              │
└──────┴─────────────────────────────────────────────────────────────────┘

[Modal: Audit Detail]
┌──────────────────────────────────────────────────────────┐
│ Audit #AL-2026-1542                                  [×] │
├──────────────────────────────────────────────────────────┤
│ Timestamp: 2026-05-27 11:15:23                           │
│ User: Bapak Hasan (owner@anekasnack.com)                 │
│ Action: UPDATE                                           │
│ Entity: outlet_product_prices (id: abc-123)              │
├─────────────────────────┬────────────────────────────────┤
│ BEFORE                  │ AFTER                          │
├─────────────────────────┼────────────────────────────────┤
│ {                       │ {                              │
│   "outletId": "OL-005", │   "outletId": "OL-005",        │
│   "productId": "...",   │   "productId": "...",          │
│   "price": 12000  ←     │   "price": 13000  ← berubah    │
│ }                       │ }                              │
└─────────────────────────┴────────────────────────────────┘
```

#### Endpoint API
- `GET /audit-logs?page=0&size=50&dateFrom=...&dateTo=...&userId=...&entityType=...&action=...`
- `GET /audit-logs/{id}` (detail dengan before/after)

---

### F-17 System Settings

#### Deskripsi
Konfigurasi global UMKM yang dipakai oleh sistem. Owner dapat ubah nilai-nilai berikut tanpa perlu deploy ulang backend.

#### Daftar Setting yang Dikelola

| Key | Tipe | Default | Penggunaan |
|---|---|---|---|
| `umkm_name` | string | "Aneka Snack Minang" | Header struk thermal, header laporan PDF |
| `umkm_address` | string | "Jl. Sudirman 10, Padang Panjang" | Header struk thermal |
| `umkm_phone` | string | "+62 752 12345" | Header struk thermal |
| `umkm_logo_url` | string (URL) | (kosong) | Header struk thermal |
| `default_low_stock_threshold` | integer | 30 | Threshold default produk baru (sebelum di-override per-product) |
| `default_invoice_due_days` | integer | 14 | Default jatuh tempo invoice setelah diterbitkan |
| `default_foc_limit_per_activity` | integer | 50000 | (informasi) limit nominal FOC per activity yang disarankan |
| `notification_polling_interval_sec` | integer | 30 | Interval polling notifikasi FE |
| `receivable_overdue_days` | integer | 30 | Threshold hari setelah due_date → status OVERDUE |
| `cargo_default_expedition` | string | "Indah Cargo" | Default pilihan ekspedisi |
| `printer_default_paper_size` | enum | "58mm" | Default profil kertas struk (58mm / 80mm-180dpi / 80mm-203dpi) |
| `audit_log_retention_months` | integer | 12 | Berapa bulan audit log disimpan |

#### Acceptance Criteria
- AC-1: Owner akses halaman System Settings dari sidebar.
- AC-2: Settings ditampilkan dalam grup (UMKM Info, Default Values, Operational).
- AC-3: Setiap setting bisa diedit inline, validasi tipe data (integer, string, enum).
- AC-4: Save → backend update + invalidate cache + log ke `audit_logs`.
- AC-5: Logo UMKM upload via file picker (max 1MB, PNG/JPG, recommended 200×200).

#### Wireframe

```
┌────────────────────────────────────────────────────────────────────┐
│ [≡] System Settings                                                │
├──────┬─────────────────────────────────────────────────────────────┤
│ ⚙    │ UMKM INFO                                                   │
│ Set  │ ┌────────────────────────────────────────────────────────┐  │
│      │ │ Logo:        [Upload] [logo-anekasnack.png ✓]          │  │
│      │ │ Nama UMKM:   [Aneka Snack Minang____________]          │  │
│      │ │ Alamat:      [Jl. Sudirman 10, Padang Panjang_____]    │  │
│      │ │ Telepon:     [+62 752 12345_______________]            │  │
│      │ └────────────────────────────────────────────────────────┘  │
│      │                                                             │
│      │ DEFAULT VALUES                                              │
│      │ ┌────────────────────────────────────────────────────────┐  │
│      │ │ Low Stock Threshold:   [30__]                          │  │
│      │ │ Invoice Due (hari):    [14__]                          │  │
│      │ │ Receivable Overdue:    [30__] hari                     │  │
│      │ │ FOC Limit/Activity:    [Rp 50.000_____]                │  │
│      │ └────────────────────────────────────────────────────────┘  │
│      │                                                             │
│      │ OPERATIONAL                                                 │
│      │ ┌────────────────────────────────────────────────────────┐  │
│      │ │ Default Ekspedisi:     [Indah Cargo ▼]                 │  │
│      │ │ Paper Size Default:    [58mm ▼]                        │  │
│      │ │ Notif Polling:         [30__] detik                    │  │
│      │ │ Audit Retention:       [12__] bulan                    │  │
│      │ └────────────────────────────────────────────────────────┘  │
│      │                                                             │
│      │ [Batal]   [SIMPAN PERUBAHAN]                                │
└──────┴─────────────────────────────────────────────────────────────┘
```

#### Endpoint API
- `GET /system-settings` — list semua setting (grouped)
- `GET /system-settings/{key}` — read 1 setting
- `PUT /system-settings/{key}` — update value (validasi tipe)
- `POST /system-settings/logo` — upload file logo (multipart)

---

### F-18 Performance per Sales

#### Deskripsi
Owner melihat ranking sales berdasarkan KPI tertentu untuk periode tertentu. Berguna untuk evaluasi periodik & insentif.

#### KPI yang Diukur

| KPI | Formula | Unit |
|---|---|---|
| Total Sales | Sum invoices.total_amount per sales (creator) per periode | Rupiah |
| Invoice Count | Count invoices per sales per periode | Integer |
| Outlet Visited | Distinct outlet_id dari activities COMPLETED per sales per periode | Integer |
| FOC Value | Sum foc_transactions.total_value per sales per periode | Rupiah |
| Expense Total | Sum trip_expenses.amount per trip yang sales-nya | Rupiah |
| Margin Trip | (Total Sales − Expense Total) per trip | Rupiah |
| Avg Activity Duration | Avg(complete_at − check_in_at) per sales | Menit |
| Outstanding Receivable | Sum receivable belum lunas dari invoice yang sales-nya | Rupiah |

#### Acceptance Criteria
- AC-1: Filter periode: hari ini, minggu ini, bulan ini, custom range.
- AC-2: Ranking table sortable per KPI (click header).
- AC-3: Click row sales → drill-down: detail trip-trip aktif & past per sales itu, dokumen yang dibuat, foto outlet, dll.
- AC-4: Chart top-5 sales by Total Sales (bar chart, Recharts).

#### Wireframe

```
┌────────────────────────────────────────────────────────────────────┐
│ [≡] Performance per Sales                                          │
├──────┬─────────────────────────────────────────────────────────────┤
│ 📈   │ Periode: [Bulan ini ▼] [01-31 May 2026]              [Export]│
│ Perf │                                                              │
│      │ TOP 5 BY TOTAL SALES                                         │
│      │ [Bar chart: Budi 28.5jt, Joko 22jt, Sari 18jt, ...]         │
│      │                                                              │
│      │ RANKING                                                      │
│      │ ─────────────────────────────────────────────────────────── │
│      │ # │ Sales      │ Total Sales │ Inv │ Outlet │ FOC   │ Margin│
│      │ ─────────────────────────────────────────────────────────── │
│      │ 1 │ Uda Budi   │ Rp 28.5 jt  │ 145 │  18    │ 850k  │ 27jt │
│      │ 2 │ Uda Joko   │ Rp 22.0 jt  │ 110 │  15    │ 600k  │ 20jt │
│      │ 3 │ Uni Sari   │ Rp 18.0 jt  │  98 │  12    │ 350k  │ 17jt │
│      │ ─────────────────────────────────────────────────────────── │
│      │ [klik baris untuk drill-down]                                │
└──────┴─────────────────────────────────────────────────────────────┘
```

#### Endpoint API
- `GET /performance/sales?period=today|week|month&dateFrom=...&dateTo=...&sortBy=totalSales&order=desc`
- `GET /performance/sales/{userId}?period=...&dateFrom=...&dateTo=...` — drill-down detail

#### Keadaan sebenarnya (15 Agu 2026) — **TERSEDIA**, dengan empat penyimpangan dari wireframe di atas

Kontrak lengkapnya di [API_CONTRACT §14.5–§14.6](API_CONTRACT.md#145-get-performancesales-performanceview--tersedia-15-agu-2026);
layarnya `/owner/performance` (+ `/owner/performance/{userId}`), bukan `/reports/performance`.

1. **Menu sendiri, bukan sub-menu Laporan.** Izinnya `performance:view`, sedangkan
   `/owner/reports` di-gate `report:export`. Menaruhnya di dalam Laporan berarti pemegang
   `performance:view` saja tidak punya satu pun cara sah mencapainya.
2. **Tidak ada tombol Export.** Ia milik F-20/UC-O-26 yang belum ada; tombol yang tidak
   melakukan apa-apa lebih buruk daripada tombol yang belum muncul.
3. **Drill-down tanpa foto outlet.** Tidak ada infrastruktur penyimpanan berkas sama sekali
   (TECH_DEBT T-13), jadi galerinya dijamin kosong — halaman menyebutkan itu alih-alih
   memajangnya.
4. **Preset periode `hari ini / minggu ini / bulan ini` + rentang sendiri** (AC-1 terpenuhi
   utuh). Perhatikan bahwa preset dashboard owner berbeda (`today|month|year`) — keduanya
   memang menjawab pertanyaan yang berbeda, dan menyatukannya akan memaksa salah satu
   layar memakai jendela yang tidak berguna baginya.

Satu KPI membaca berbeda dari yang lain dan itu disengaja: **Outstanding Receivable adalah
SALDO**, bukan angka periode — ia tidak berubah saat periode diganti. Kepala kolomnya
mengatakan itu.

---

### F-19 Notifikasi In-App

#### Deskripsi
Owner mendapat notifikasi badge di topbar (bell icon) untuk events: outlet pending approval, low stock alert, top-up pending, dan trip sync error. Notifikasi di-pull via polling REST tiap 30 detik (interval konfigurable di System Settings).

#### Tipe Notifikasi

| Type | Trigger | Body Example | Link |
|---|---|---|---|
| `OUTLET_PENDING` | Sales create outlet baru | "Outlet baru: Toko Maju Jaya, Medan" | `/outlets/{id}` |
| `LOW_STOCK` | qty good < threshold per produk | "Karak Kaliang 100g tinggal 12 (threshold 30)" | `/products/{id}` |
| `TRIP_SYNC_ERROR` | Sales pending sync >24 jam | "Trip Aceh: 3 transaksi gagal sync" | `/trips/{id}/live-monitor` |
| `OVERDUE_RECEIVABLE` | Receivable status berubah ke OVERDUE | "Toko ABC: piutang Rp 500k overdue 35 hari" | `/receivables?outletId=...` |

#### Acceptance Criteria
- AC-1: Bell icon di topbar dengan badge jumlah unread (e.g. "3").
- AC-2: Click bell → drawer slide-in dari kanan, list notifikasi unread di atas, read di bawah (faded).
- AC-3: Click notifikasi → navigasi ke link target + auto mark-as-read.
- AC-4: Mark all as read button.
- AC-5: Polling FE tiap N detik (default 30, dari `system_settings.notification_polling_interval_sec`).
- AC-6: Notifikasi retention 30 hari.

#### Wireframe

```
                                  ┌─[🔔3]─[👤 Hasan ▼]──────────┐
                                  │                              │
[Topbar example] ────────────────►│                              │

[Drawer Notification]
┌──────────────────────────────────┐
│ Notifikasi                  [×] │
│ ─────────────────────────────── │
│ [Mark all as read]              │
│                                 │
│ UNREAD (3)                      │
│ ┌─────────────────────────────┐ │
│ │ 🏪 Outlet baru pending      │ │
│ │ Toko Maju Jaya, Medan       │ │
│ │ 2 menit lalu                │ │
│ └─────────────────────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ 📦 Top-up menunggu          │ │
│ │ Trip Aceh — Uda Budi        │ │
│ │ 15 menit lalu               │ │
│ └─────────────────────────────┘ │
│ ┌─────────────────────────────┐ │
│ │ ⚠️ Low stock                 │ │
│ │ Karak Kal. tinggal 12       │ │
│ │ 1 jam lalu                  │ │
│ └─────────────────────────────┘ │
│                                 │
│ DIBACA                          │
│ ┌─────────────────────────────┐ │
│ │ 🏪 Outlet OL-005 di-approve │ │
│ │ kemarin                     │ │
│ └─────────────────────────────┘ │
└──────────────────────────────────┘
```

#### Endpoint API
- `GET /notifications?status=unread&page=0&size=20` — polling endpoint
- `PATCH /notifications/{id}/read` — mark single read
- `PATCH /notifications/read-all` — mark all as read

---

### F-20 Export Laporan

#### Deskripsi
Owner dapat export laporan ke PDF (untuk print/email) atau Excel (untuk analisa lebih lanjut). Backend pakai library iText (PDF) dan Apache POI (Excel).

#### Daftar Laporan

| Laporan | Filter | Kolom Utama |
|---|---|---|
| Sales Report | periode, outlet, sales | Doc no, tgl, outlet, sales, total, status |
| Trip Closure Report | periode, sales, route | Trip, sales, total sales, total expense, margin, opname |
| Receivable Report | periode, outlet | Outlet, outstanding, oldest due, status |
| FOC Report | periode, sales, outlet | Doc no, sales, outlet/walk-in, items, total value |
| Performance Sales | periode, sales | KPI lengkap (lihat F-18) |
| Stock Movement Report | periode, product, location | Doc no, tgl, product, qty, condition, ref |

#### Acceptance Criteria
- AC-1: Modal export dengan pilihan: jenis laporan, periode, filter spesifik, format (PDF/Excel).
- AC-2: Click "Export" → request async ke backend; loading indicator.
- AC-3: Backend generate file → response berupa file download dengan Content-Disposition.
- AC-4: PDF header pakai `umkm_name`, `umkm_address`, `umkm_logo_url` dari System Settings.
- AC-5: Excel pakai sheet pertama untuk data + sheet kedua untuk summary.

#### Wireframe (Export Modal)

```
┌─────────────────────────────────────────────────────┐
│ Export Laporan                                  [×] │
├─────────────────────────────────────────────────────┤
│ Jenis Laporan:    [Sales Report ▼]                  │
│ Periode:          [Bulan ini ▼]                     │
│                   [01-31 May 2026]                  │
│                                                     │
│ Filter Tambahan:                                    │
│ Outlet:           [Semua ▼]                         │
│ Sales:            [Semua ▼]                         │
│                                                     │
│ Format:           ◉ PDF   ○ Excel                   │
│                                                     │
│ [Batal]                            [EXPORT NOW]     │
└─────────────────────────────────────────────────────┘
```

#### Endpoint API
- `GET /reports/sales/export?format=pdf|xlsx&dateFrom=...&dateTo=...&outletId=...&salesUserId=...`
- `GET /reports/trip-closure/export?...`
- `GET /reports/receivable/export?...`
- `GET /reports/foc/export?...`
- `GET /reports/performance-sales/export?...`
- `GET /reports/stock-movement/export?...`

Response header: `Content-Disposition: attachment; filename="sales-report-2026-05.pdf"`.

---

### F-21 Bulk Import Master Data

#### Deskripsi
Owner upload CSV untuk batch insert/update master data. Mengurangi entry manual yang time-consuming.

#### Target Master Data

| Entity | Kolom CSV |
|---|---|
| `outlets` | code, name, address, city, province, contact_person, contact_phone, latitude, longitude |
| `products` | sku, name, category_name, base_price, unit, low_stock_threshold |
| `outlet_product_prices` | outlet_code, product_sku, price, effective_from |

#### Flow

```mermaid
flowchart LR
    A([Owner pilih entity]) --> B[Download template CSV]
    B --> C[Owner isi CSV di Excel]
    C --> D[Upload CSV]
    D --> E[Backend validasi per row]
    E --> F[Preview: total row, valid, error]
    F --> G{Confirm?}
    G -- Ya --> H[Commit partial: row valid disimpan, row error skipped]
    G -- Tidak --> A
    H --> I[Tampil laporan: x success, y failed with line errors]
```

#### Acceptance Criteria
- AC-1: Template CSV downloadable per entity, dengan header dan 1-2 contoh row.
- AC-2: Upload max 10MB, max 5000 row per file.
- AC-3: Validasi per row: format kolom, FK exists (mis. `outlet_code` harus exist saat upload `outlet_product_prices`), unique constraints.
- AC-4: Preview menampilkan: row total, row valid, row error dengan line number + alasan.
- AC-5: Confirm → partial commit: hanya row valid yang disimpan.
- AC-6: Laporan hasil download (CSV row error untuk diperbaiki).
- AC-7: History import tersimpan di `bulk_imports` dengan status DRAFT (uploaded, belum confirm) atau COMPLETED.

#### Wireframe

```
┌────────────────────────────────────────────────────────────────────┐
│ [≡] Bulk Import Master Data                                        │
├──────┬─────────────────────────────────────────────────────────────┤
│ 📥   │ TARGET: [Outlet Product Prices ▼]                           │
│ Imp  │                                                              │
│      │ Step 1: Download template                                    │
│      │   [⬇ DOWNLOAD TEMPLATE CSV]                                  │
│      │                                                              │
│      │ Step 2: Upload file CSV                                      │
│      │   [📁 Pilih File...]   harga-aceh-mei2026.csv (24KB) ✓     │
│      │                                                              │
│      │ Step 3: Preview validasi                                     │
│      │   [VALIDASI]                                                 │
│      │                                                              │
│      │ ─── Hasil Validasi ─────────────────────────────────────    │
│      │ Total row: 120                                               │
│      │ Valid: 115        Error: 5                                   │
│      │                                                              │
│      │ ERROR DETAILS:                                               │
│      │ Line 12: outlet_code "OL-999" not found                      │
│      │ Line 25: price negative                                      │
│      │ Line 47: product_sku "XYZ-9" not found                       │
│      │ ...                                                          │
│      │                                                              │
│      │ [Batal]              [⬇ DOWNLOAD ERROR LIST] [CONFIRM IMPORT]│
└──────┴─────────────────────────────────────────────────────────────┘
```

#### Endpoint API
- `GET /bulk-imports/{entity}/template` → CSV template download
- `POST /bulk-imports/{entity}/upload` (multipart) → return preview {totalRows, validRows, errorRows: [{line, reason}], importId}
- `POST /bulk-imports/{id}/confirm` → commit partial
- `GET /bulk-imports?entity=...&status=...` → history list

---

### F-22 Trip Monitoring Real-Time

#### Deskripsi
Owner buka detail trip yang sedang `IN_PROGRESS` untuk monitor lokasi sales (GPS dari last activity check-in), activity feed live, dan dokumen yang baru terbit. Auto-refresh polling tiap 30 detik.

#### Tampilan: Split-Pane

| Panel | Konten |
|---|---|
| Kiri (60%) | Map dengan marker outlet di route + marker GPS last check-in sales (animated pulsing) |
| Kanan (40%) | Activity feed: list activity hari ini dengan status, foto thumbnail, dokumen baru, expense tercatat |

#### Acceptance Criteria
- AC-1: Map render dengan marker outlet pre-loaded dari route + 1 marker sales (warna khas).
- AC-2: Activity feed sort by timestamp DESC, auto-update setiap 30 detik.
- AC-3: Click activity di feed → detail panel slide-in (foto outlet, quotation/invoice baru, expense).
- AC-4: Indikator "Last sync: 30 detik lalu" / "Sync error" / "Online".
- AC-5: Bila trip status berubah ke `CLOSED`, halaman switch ke summary mode (trip closure).

#### Wireframe

```
┌────────────────────────────────────────────────────────────────────┐
│ [←] Trip Aceh — Uda Budi    Day 3/14    🟢 Online                 │
├─────────────────────────────────┬──────────────────────────────────┤
│                                 │ ACTIVITY FEED (live)             │
│   [MAP VIEW]                    │ ─────────────────────────────   │
│                                 │ ✓ 14:30 Toko Sumber Rejeki      │
│   📍 Outlet 1 (Banda Aceh)      │   IN-0526-145 Rp 340k            │
│   📍 Outlet 2 (Sigli)           │   OR-0526-200 Rp 250k (Cash)     │
│   📍 Outlet 3 (Lhokseumawe)     │   [📷 lihat foto]                │
│   🚐 Last sales position        │                                  │
│      (Banda Aceh, 14:30)        │ ✓ 12:15 Toko Maju Jaya          │
│                                 │   SI-0526-148 PENDING (konsign)  │
│   [zoom controls]               │   FC-0526-005 FOC SAMPLE 2 KSB   │
│                                 │   [📷 lihat foto]                │
│                                 │                                  │
│                                 │ ↻ 08:00 Toko Anugerah           │
│                                 │   CANCELED (rest hour)           │
│                                 │                                  │
│                                 │ EXPENSE HARI INI                 │
│                                 │ • FUEL Rp 250k (07:30)           │
│                                 │ • FOOD Rp 50k (12:00)            │
│                                 │                                  │
│                                 │ ─────────────────────────────   │
│                                 │ Last refresh: 14:30:45 (auto 30s)│
└─────────────────────────────────┴──────────────────────────────────┘
```

#### Endpoint API
- `GET /trips/{id}/live-monitor`
  - Response: `{ trip, route, outlets, lastSalesLocation: {lat, lng, at}, activitiesToday: [...], expensesToday: [...], documentsToday: [...] }`
- Polling tiap 30s dari FE.

---

## 6. Sequence Diagram untuk 3 Flow Owner Kritis

### 6.1 Owner Approve Outlet Baru

```mermaid
sequenceDiagram
    actor Owner
    participant Web as Next.js Web
    participant API as Spring Boot API
    participant OutletSvc as OutletService
    participant Audit as AuditService
    participant Notif as NotificationService
    participant DB as PostgreSQL

    Note over Notif: Saat sales create outlet
    Notif->>DB: INSERT notification (recipient=owner, type=OUTLET_PENDING)
    Web->>API: GET /notifications (polling 30s)
    API-->>Web: Unread notifications
    Web-->>Owner: Bell badge tampil "1"

    Owner->>Web: Click bell → drawer notif
    Web->>Web: Render list notif unread
    Owner->>Web: Click "Outlet baru pending"
    Web->>API: PATCH /notifications/{id}/read
    Web->>API: GET /outlets/{id}
    API-->>Web: Outlet detail (PENDING_APPROVAL)
    Web-->>Owner: Tampil halaman outlet detail

    Owner->>Web: Click "Approve"
    Web->>API: POST /outlets/{id}/approve
    API->>OutletSvc: approve(outletId, ownerUserId)
    OutletSvc->>DB: UPDATE outlets SET status='ACTIVE', approved_at=NOW(), approved_by_user_id=:owner
    OutletSvc->>Audit: log(entityType='outlets', action='APPROVE', before, after)
    Audit->>DB: INSERT audit_logs
    OutletSvc-->>API: OutletDto (status ACTIVE)
    API-->>Web: 200 success
    Web-->>Owner: Snackbar "Outlet disetujui" + redirect ke list
```

### 6.2 ~~Owner Approve Refund~~ — **DICABUT (14 Agu 2026)**

Diagram urutannya dihapus, bukan disimpan sebagai rencana. Refund dicabut seluruhnya —
tabel, izin, endpoint, dan notifikasinya (PRD §10.15). Use case-nya pun sudah dihapus dari
katalog USE_CASES, bukan disimpan sebagai baris bertanda cabut. Owner tidak punya alur
persetujuan pengembalian uang sama sekali.

Alur owner yang menyentuh uang kini **tiga**: **menutup trip & mencocokkan setoran**
(§6.4), **mencatat pembayaran yang masuk rekening owner** (UC-O-29, `receipt:create_office`
— lahir dari ~2 bulan tanpa trip sementara outlet tetap melunasi lewat transfer), dan
**membatalkan receipt yang salah dicatat** (UC-O-28, `receipt:void`). Retur barang
diselesaikan sales di lapangan lewat **swap** — nol uang, jadi tak ada yang perlu
disetujui owner.

### 6.3 Owner Monitor Trip Aktif

```mermaid
sequenceDiagram
    actor Owner
    participant Web
    participant API
    participant TripSvc as TripMonitorService
    participant DB

    Owner->>Web: Buka Trip Aktif → Live Monitor
    Web->>API: GET /trips/{id}/live-monitor
    API->>TripSvc: getMonitorData(tripId)
    TripSvc->>DB: SELECT trip + route + outlets + activities today + expenses today + docs today
    TripSvc->>DB: SELECT activities WHERE trip_id=:id AND created_at >= today<br/>ORDER BY check_in_at DESC
    TripSvc->>DB: SELECT lastActivity for GPS
    DB-->>TripSvc: data bundled
    TripSvc-->>API: LiveMonitorDto
    API-->>Web: response (lokasi GPS + feed + docs)
    Web-->>Owner: Render map + feed
    
    loop Tiap 30 detik
        Web->>API: GET /trips/{id}/live-monitor (re-poll)
        API-->>Web: Updated data
        Web->>Web: Diff & animate update marker / feed
    end

    Owner->>Web: Click 1 activity di feed
    Web->>API: GET /activities/{id}
    API-->>Web: Activity detail + foto + dokumen terkait
    Web-->>Owner: Modal/drawer detail
```

---

## 7. Navigation Map Owner Web

```
[/login] → Login Page
[/dashboard] → Owner Dashboard (default after login)

Sidebar Menu:
├── 📊 Dashboard                              → /dashboard
├── 🏪 Outlets                                → /outlets
│    ├── List + filter status                 → /outlets
│    ├── Pending Approval                     → /outlets?status=PENDING_APPROVAL
│    └── Detail + Edit + Approve              → /outlets/{id}
├── 💰 Pricing (Outlet-Product)               → /pricing
│    ├── Single edit                          → /pricing/{outletId}/{productId}
│    └── Bulk Import (→ F-21)                 → /bulk-import/outlet-product-prices
├── 📦 Products & Categories                  → /products, /categories
│    ├── List + CRUD                          → /products
│    └── Bulk Import (→ F-21)                 → /bulk-import/products
├── 🛣 Routes                                  → /routes
│    └── Detail + assign outlets & sales      → /routes/{id}
├── 🚐 Trips                                  → /owner/trips
│    ├── List (planned/in-progress/closed)    → /owner/trips
│    ├── Create Trip (PANEL, bukan halaman)   → /owner/trips?new=1
│    ├── Detail + ringkasan & tutup trip      → /owner/trips/{id}
│    └── Live Monitor (→ F-22, ⏳ T-12)       → /owner/trips/{id}/live-monitor
├── 💸 Receivables                            → /receivables
├── 📈 Reports & Performance                  → /reports
│    ├── Sales Report                         → /reports/sales
│    ├── Trip Closure Report                  → /reports/trip-closure
│    ├── Receivable Report                    → /reports/receivable
│    ├── FOC Report                           → /reports/foc
│    ├── Stock Movement Report                → /reports/stock-movement
│    └── Export (→ F-20)                      → modal di tiap report
├── 📈 Performance per Sales (→ F-18) ✅      → /owner/performance
│    └── Rincian per sales                    → /owner/performance/{userId}
├── 🔮 Forecast                               → /forecast
├── 👥 Users & Roles                          → /users
│    ├── List + CRUD                          → /users
│    ├── Detail + assign role                 → /users/{id}
│    └── Role-Permission matrix               → /roles
├── 📥 Bulk Import (→ F-21)                   → /bulk-import
│    └── History                              → /bulk-import/history
├── 📜 Audit Log (→ F-16)                     → /audit-logs
├── ⚙ System Settings (→ F-17)                → /settings
└── 👤 Profile / Logout                       → /profile, /logout (action)

Topbar:
├── 🔔 Notifications (→ F-19)                 → drawer slide-in
└── 👤 Profile menu                           → dropdown
```

---

## 8. RBAC: Permissions Owner

### 8.1 Tabel Permission Owner (Lengkap)

| Resource | Action | Penjelasan |
|---|---|---|
| outlet | create, read, update, delete, approve | Full akses outlet |
| product | create, read, update, delete | Full akses produk |
| category | create, read, update, delete | Full akses kategori |
| route | create, read, update, delete | Full akses rute |
| user | create, read, update, delete, manage | Full akses user + role management |
| price | read, update | Set harga outlet-product |
| stock | read | Lihat balance (tidak movement) |
| production | read | Lihat batch production |
| trip | create, read, monitor, close | Buat trip, monitor live, lihat closure |
| activity | read | Lihat activity sales |
| quotation | read | Lihat quotation |
| invoice | read | Lihat invoice |
| receipt | read | Lihat receipt |
| receipt | void | Batalkan receipt yang salah dicatat |
| expense | read | Lihat expense trip |
| receivable | read | Lihat piutang |
| foc | read | Lihat laporan FOC |
| forecast | view | Lihat forecast & reorder |
| dashboard | view_owner | Akses dashboard owner |
| **audit_log** | **view** | **Akses audit log (F-16)** |
| **settings** | **read, manage** | **Read & update system settings (F-17)** |
| **performance** | **view** | **Performance per Sales (F-18)** |
| **notification** | **read, manage** | **Notifikasi in-app (F-19)** |
| **report** | **export** | **Export laporan (F-20)** |
| **import** | **manage** | **Bulk import (F-21)** |

> **Catatan**: Permission baru (highlighted bold) perlu di-seed di migration `V003__seed_initial_auth_data.sql` (DB_SCHEMA §9). Pastikan map ke role OWNER saja (tidak ke WAREHOUSE_STAFF atau SALES_STAFF) kecuali subset minimal yang relevan.

### 8.2 Permission Subset untuk Role Lain (Konteks)

| Role | Permission Relevan dari Fitur Owner |
|---|---|
| WAREHOUSE_STAFF | `notification:read` (untuk low-stock alert versi warehouse), `report:export` (untuk stock movement report) — opsional, default tidak |
| SALES_STAFF | `notification:read` (untuk own sync error) — opsional |

---

## 9. Lampiran

### A. Cross-Document Reference Summary

> Berkas ini menelusuri **perjalanan** Owner (urutan hari kerja, layar demi layar).
> Spesifikasi per use case — pre-condition, alur alternatif, exception — ada di
> [USE_CASES.md](USE_CASES.md) §6 (UC-O-xx), yang juga memuat Warehouse dan Sales
> yang tidak punya berkas alur tersendiri.

| Topik | PRD | PDD | DB_SCHEMA | API_CONTRACT | OWNER_FLOW (file ini) |
|---|---|---|---|---|---|
| Audit Log | FR-AUDIT-* (§10.21) | Activity §4.1 expanded | tabel `audit_logs` | `/audit-logs/*` | §F-16 |
| System Settings | FR-SET-* (§10.22) | — | tabel `system_settings` + seed | `/system-settings/*` | §F-17 |
| Performance Sales | FR-PERF-* (§10.23) | — | (computed query) | `/performance/sales` | §F-18 |
| Notifications | FR-NOTIF-* (§10.24) | — | tabel `notifications` | `/notifications/*` | §F-19 |
| Export Reports | FR-EXPORT-* (§10.25) | — | — | `/reports/*/export` | §F-20 |
| Bulk Import | FR-IMPORT-* (§10.26) | — | tabel `bulk_imports` | `/bulk-imports/*` | §F-21 |
| Trip Monitor | FR-TRIPMON-* (§10.27) | — | (read existing data) | `/trips/{id}/live-monitor` | §F-22 |

### B. Catatan Implementasi

1. **Audit Log Implementation Pattern (backend)**: pakai Spring Data Envers atau custom `AuditingEntityListener` untuk auto-capture before/after. Alternatif sederhana: explicit call `AuditService.log()` di service layer setiap mutasi entity sensitif.
2. **System Settings Caching**: backend simpan cache (Caffeine atau Redis future) untuk hindari query setiap akses. Invalidate cache saat `PUT /system-settings/{key}`.
3. **Bulk Import Memory Management**: untuk file 5000+ row, gunakan streaming CSV parser (Apache Commons CSV) supaya tidak load semua ke memory.
4. **Map Library Next.js**: rekomendasi `react-leaflet` (open-source, OpenStreetMap, free) — perlu ditambahkan di `package.json` saat Construction. Komponen map harus di-render client-side (`next/dynamic` dengan `ssr: false`) karena Leaflet mengakses objek `window`.
5. **PDF/Excel Backend Library**: iText 7 (community edition, AGPL) + Apache POI. Untuk skripsi non-komersial, iText community edition OK; untuk produksi komersial, perlu lisensi atau alternatif (OpenPDF — fork iText pra-lisensi AGPL).
6. **Polling Notifikasi**: untuk hemat bandwidth, response `/notifications` bisa pakai ETag + If-None-Match → return 304 bila tidak ada perubahan.

### C. Roadmap Implementasi Owner Features

| Fase | Fitur |
|---|---|
| **Construction — Iterasi 1** (Must-Have MVP) | F-01 s/d F-15, F-19 (Notifikasi), F-22 (Trip Monitor basic tanpa map) |
| **Construction — Iterasi 2** (Should-Have) | F-16 (Audit Log), F-17 (Settings), F-18 (Performance), F-20 (Export PDF/Excel), F-21 (Bulk Import) |
| **Transition / Future** | F-22 (Trip Monitor dengan full map), WebSocket untuk push notification, mobile app khusus owner |

### D. UAT Checklist untuk Owner

Sebelum sistem go-live, owner UAT minimal:
- [ ] Bisa login dengan kredensial sendiri
- [ ] Dashboard tampil data dengan benar
- [ ] Approve 1 outlet baru → outlet menjadi ACTIVE, audit log tercatat
- [ ] Void 1 receipt salah catat → alokasinya dibalik, status invoice dihitung ulang
- [ ] Set harga outlet-product → harga ter-update untuk sales mobile
- [ ] Bulk import CSV outlets (10 row) → 8 valid + 2 error, terlihat di preview
- [ ] Export sales report PDF → file ter-download dengan benar
- [ ] Lihat performance ranking, drill-down 1 sales
- [ ] Buka trip live monitor → map & feed tampil
- [ ] Update system setting `umkm_address` → struk thermal baru pakai alamat baru
- [ ] Lihat audit log → entry update outlet tercatat dengan benar
- [ ] Notifikasi badge muncul saat outlet baru / top-up pending
- [ ] Logout → session berakhir
