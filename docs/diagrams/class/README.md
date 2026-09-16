# Class Diagram (Entity) — draw.io

Class diagram model data: **57 entity JPA** di `aneka-snack-system`, lengkap dengan atribut
dan tipenya persis seperti di kode (dibaca otomatis dari kelas entity, 12 Sep 2026).

**Isi kompartemen operasi.** Entity di kode hanya menyimpan data (getter/setter dibangkitkan Lombok
`@Getter`/`@Setter`, tidak ditulis di diagram); perilakunya ada di Service. Karena itu operasi `+ …()`
tiap kelas adalah **method Service/Controller yang mengelola entity itu**, dengan nama persis seperti di
kode — mis. `User`: `login()`, `logout()`, `changePassword()`, `resetPassword()`; `Receipt`:
`createFieldReceipt()`, `voidReceipt()`. Service auth bernama `execute()`, jadi yang ditulis nama
operasi Controller-nya. Kelas yang tak punya operasi sendiri (`…Item`, `…Photo`, `RouteOutlet`, dll.)
kompartemennya kosong — ia hanya dibuat/dibaca bersama induknya.

## Cara membaca

| Unsur | Arti |
|---|---|
| Kotak kelas | Nama entity, atribut `- nama: Tipe`, lalu operasi `+ method(param)` |
| Garis penuh + panah terbuka | Asosiasi JPA (`@ManyToOne` / `@OneToOne`) — ada objek rujukannya di kode |
| Garis penuh + belah ketupat hitam | Komposisi: `…Item`, `…Photo`, `…Evidence` tidak berdiri tanpa induknya |
| `1`, `0..1`, `*` | Multiplisitas; `1` = wajib (`optional = false`), `0..1` = boleh kosong |
| Garis putus-putus berlabel | Rujukan lewat **UUID saja** (mis. `productId`), bukan relasi JPA. Arsitekturnya *modular monolith*: modul dilarang saling mengimpor entity, jadi rujukan lintas modul memang hanya berupa id |
| Kotak bergaris putus-putus «modul» | Kelas dari modul/halaman lain yang dirujuk halaman ini; rinciannya ada di halamannya sendiri |
| Paket (map) di ikhtisar | Satu modul backend; panah putus-putus «use» antar paket = modul itu merujuk id milik modul lain |

Rujukan **jejak audit** (`createdByUserId`, `updatedByUserId`, `voidedByUserId`, `closedByUserId`, dll.)
tampil sebagai atribut tetapi tidak digambar garisnya — hampir semua entity memilikinya, dan garisnya
akan menutupi relasi yang sebenarnya ingin dibaca.

Garis sudah dirutekan lewat lorong kosong di antara kolom kelas. Bila sebuah kotak digeser di draw.io,
garisnya ikut menyesuaikan tetapi titik beloknya tetap — seret titik belok itu, atau pilih garis lalu
*Arrange → Waypoints → Clear* agar draw.io menghitung ulang.

## Memasukkan ke Word

Setiap halaman dirancang potret dan muat di A4. Ekspor dari draw.io lewat *File → Export as → PNG*
dengan **Zoom 200 %** (atau SVG), lalu sisipkan dengan lebar 16 cm — teks tetap tajam saat dicetak.

## Berkas

| Berkas | Isi | Kelas |
|---|---|---|
| [00-ikhtisar.drawio](00-ikhtisar.drawio) | Ikhtisar seluruh modul (nama kelas + relasi) | 57 entity |
| [01-auth.drawio](01-auth.drawio) | Modul auth | Role, RolePermission, Permission, User, RefreshToken |
| [02-master.drawio](02-master.drawio) | Modul master | Category, Product, PriceCodeItem, PriceCode, Province, Outlet, RouteOutlet, Route |
| [03-stock.drawio](03-stock.drawio) | Modul stock | StockLocation, StockBalance, ProductionBatch, StockMovement, StockOpname, StockOpnameItem |
| [04-trip-perjalanan.drawio](04-trip-perjalanan.drawio) | Modul trip (1/2): perjalanan, muat van, biaya, top-up | TripVanLoading, Trip, TripClosure, TripVanLoadingItem, TripExpense, TopupRequest, TopupRequestItem |
| [05-trip-cargo-titip.drawio](05-trip-cargo-titip.drawio) | Modul trip (2/2): cargo & titip barang | CargoShipment, CargoPickup, StockTitip, CargoShipmentItem, CargoPickupItem, StockTitipItem |
| [06-sales-kunjungan.drawio](06-sales-kunjungan.drawio) | Modul sales (1/3): kunjungan, balance stock, FOC | ActivityPhoto, Activity, ActivityStockReturn, BalanceStockPhoto, FocItem, FocTransaction, FocPhoto |
| [07-sales-slip-swap.drawio](07-sales-slip-swap.drawio) | Modul sales (2/3): stock in slip & tukar barang | QuotationItem, Quotation, QuotationPhoto, SwapItem, Swap, SwapPhoto |
| [08-sales-tagihan.drawio](08-sales-tagihan.drawio) | Modul sales (3/3): tagihan & pembayaran | InvoiceItem, Invoice, ReceiptInvoiceAllocation, Receipt, ReceiptEvidence |
| [09-reporting.drawio](09-reporting.drawio) | Modul reporting | AuditLog, SystemSetting, ReportExport, BulkImport |
| [10-platform-notification.drawio](10-platform-notification.drawio) | Modul platform & notification | IdempotencyKey, DocumentSequence, Notification |
