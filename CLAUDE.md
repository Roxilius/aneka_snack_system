# CLAUDE.md — Aturan Arsitektur Frontend Aneka Snack (monorepo)

Panduan untuk AI coding agent & kontributor. Backend Spring Boot (`aneka-snack-system/`),
`db-migration/`, `docs/`, `snack-common/`, `spike/` **JANGAN diubah** dari sisi FE.

> Ringkasan ini sengaja padat. Versi lengkapnya: konvensi kode (BE+FE+DB+API) di
> [docs/conventions.md](docs/conventions.md), peta arsitektur & alasan keputusan di
> [docs/architecture.md](docs/architecture.md), alur kerja di [CONTRIBUTING.md](CONTRIBUTING.md).
> Utang teknis yang sudah terpasang di kode: [docs/TECH_DEBT.md](docs/TECH_DEBT.md) —
> **baca sebelum menganggap sebuah perilaku aneh sebagai bug baru**.

## Fase desain SUDAH DIMULAI (8 Agu 2026)
Sebelumnya blok ini berbunyi "UI/UX sengaja netral, layar = placeholder polos". Itu **tidak lagi
berlaku** untuk layar yang sudah digarap, dan membiarkannya membuat kontributor berikutnya membaca
aturan yang berlawanan dengan kode yang sudah rilis.

- **Dua acuan visual, beda peran.** `owner/dashboard` = layar RINGKASAN (KPI, grafik tren,
  pemilih periode; sumber token warna yang diikuti layar lain). `owner/products` = layar KERJA
  (daftar padat, pencarian/filter di URL, panel geser, dialog konsekuensi) — aturannya memang
  berbeda dari dashboard, jadi jangan menyalin komposisi dashboard ke layar CRUD.
  `owner/products` sekaligus acuan arsitektur: pola `params.ts` / `selectors.ts` / `form.ts` /
  `api/views.ts` / `api/capabilities.ts` di sana. Layar yang SUDAH digarap (bukan lagi
  placeholder): `owner/categories`, `owner/outlets` (+detail), `owner/pricing` (+detail),
  `owner/routes` (+detail), `owner/users`, `owner/forecast`, `owner/trips` (+detail),
  `owner/performance` (+rincian), `owner/settings`, `owner/reports`, `owner/audit-logs`,
  `owner/roles` (+detail), dan
  **SELURUH layar GUDANG (9/9, lengkap 13 Agu 2026)** — `warehouse/dashboard`,
  `warehouse/trips`, `warehouse/trips/[id]/van-loadings`, `warehouse/cargo`,
  `warehouse/topup-requests`, `warehouse/stock/movements`, `warehouse/stock/opnames`,
  `warehouse/stock/balances`, `warehouse/production-batches`. Gudang adalah peran
  PERTAMA yang tak punya satu pun placeholder. **Sejak 8 Sep 2026 tinggal SATU
  placeholder di seluruh web** — `owner/invoices` — dan ia menunggu BACKEND
  (TECH_DEBT T-4), bukan menunggu layar.
- **`owner/reports` = acuan layar PEKERJAAN LATAR** (5 Sep 2026, UC-O-26). Ia yang PERTAMA:
  sebelumnya tak ada satu pun fitur yang mengembalikan JOB alih-alih hasil. Tujuh hal yang
  layak ditiru pekerjaan-latar berikutnya. (a) **Tombolnya mengembalikan JOB, bukan berkas** —
  dan itu berlaku untuk SELURUH ekspor, bukan hanya yang panjang: dua jalur (sinkronus untuk
  yang pendek, latar untuk yang besar) berarti dua bentuk kegagalan yang harus ditangani
  layar, dan ambang pemisahnya tak pernah bisa ditebak dari periode saja. (b) **Mesinnya
  `@Scheduled` poller, BUKAN `@Async`** — job yang sedang dirakit saat server dimulai ulang
  akan menggantung `RUNNING` SELAMANYA pada model itu, dan layar owner memutar "sedang
  dirakit" tanpa akhir untuk pekerjaan yang tak ada lagi yang mengerjakan. Poller punya
  langkah pemulihan (`failStale`), dan job yang tertinggal ditandai **FAILED, bukan
  dikembalikan ke PENDING**: kegagalan yang sebabnya tak diketahui akan mengulang dirinya
  tanpa henti. (c) **Klaimnya bersyarat STATUS** (`update … where status = 'PENDING'`), bukan
  `save` — itu satu-satunya yang membuat dua putaran yang bertumpuk tidak merakit job yang
  sama dua kali. (d) **Kolom BYTEA tidak boleh ikut ter-`SELECT` daftar**: `@Basic(LAZY)` pada
  properti dasar tidak bekerja tanpa bytecode enhancement dan gagal DIAM-DIAM, jadi daftar
  memakai projection tanpa kolomnya dan unduhan memakai query yang HANYA memilih kolomnya.
  (e) **Pemberitahuannya daftar yang MENYEGAR DIRI**, bukan notifikasi — `AutoRefresh`
  ber-`enabled` yang MATI SENDIRI begitu tak ada job berjalan, dan menyebut sebabnya. (f)
  **Berkas yang tidak berisi data TETAP dibuat** dan mengatakan periodenya kosong; job-nya
  `SUCCEEDED` ber-`rowCount` 0, dan layar memajangnya "Siap · tidak ada data" — berkas kosong
  tanpa keterangan tak bisa dibedakan dari kegagalan. Aturannya hidup di WRITER, satu tempat
  untuk ketujuh laporan. (g) **Berkas dan riwayatnya punya tenggat BERBEDA** (7 vs 90 hari):
  riwayat yang lenyap bersama berkasnya membuat owner mengira ekspornya tak pernah terjadi,
  sementara memegang bytes selamanya membuat tabel job tumbuh sebesar seluruh laporan yang
  pernah diminta. Tiga hal lagi yang khas. **Builder menghasilkan DATA, writer menghasilkan
  BYTE** — itulah yang membuat 7 laporan × 2 format bukan 14 kelas, dan yang membuat laporan
  kedelapan cukup menambah satu builder. **Berkas keuangan TIDAK di MinIO**: bucketnya
  sengaja public-read dengan URL permanen (benar untuk foto bukti, salah untuk laporan
  piutang), jadi byte-nya tinggal di baris job dan diunduh lewat endpoint ber-`@PreAuthorize`
  + cek pemilik — yang membalas **404, bukan 403**, untuk job orang lain. Dan **unduhannya
  lewat Route Handler proxy** di `app/(owner)/owner/reports/exports/[id]/download/route.ts`,
  satu-satunya jalur BINER di `apps/web`: ia meneruskan body sebagai STREAM, meneruskan
  `Content-Disposition` dari backend apa adanya (dua tempat yang menyusun nama berkas pasti
  menyimpang, dan yang menyimpang adalah nama berkas yang diserahkan ke akuntan), dan
  mengubah kegagalan jadi redirect ber-pesan — sebab `<a download>` yang menerima envelope
  JSON akan menyimpannya sebagai `.xlsx` yang rusak, tanpa satu pun pesan. Satu hal yang
  mudah salah bila ditiru: **laporan berlingkup SALDO diberi POSISI, bukan rentang — dan
  posisinya wajib dihitung dari kolom yang menyimpan RIWAYAT, bukan dari kolom
  denormalisasi.** Umur piutang as-of merekonstruksi sisanya dari
  `receipt_invoice_allocations` (alokasi kuitansi sampai tanggal itu, yang belum dibatalkan
  pada tanggal itu); memakai `invoices.paid_amount` — kolom yang selalu berisi keadaan hari
  ini — akan menerbitkan laporan yang BERBOHONG dengan rapi: ember umurnya bergeser
  mengikuti tanggal, tapi sisa tagihannya tetap angka hari ini, konsisten dan salah.
  Formnya menampilkan satu tanggal dan berkasnya berbunyi "Posisi per …". **Pembatalan pun berlingkup
  waktu**: tagihan yang dibatalkan Oktober MEMANG piutang pada Agustus, jadi yang disaring
  adalah `voided_at`, bukan `status`. Kolom itu (beserta `quotations.voided_at`) lahir
  justru untuk laporan ini, dan **CHECK constraint membuat `VOID` tanpa `voided_at`
  mustahil** — kolom jejak waktu yang boleh kosong akan kosong tepat pada baris yang
  membuatnya dibutuhkan.
- **`owner/audit-logs` = acuan layar JEJAK LINTAS-MODUL** (8 Sep 2026, UC-O-24; API_CONTRACT
  §20). Ia yang PERTAMA memajang data yang ditulis EMPAT modul berbeda ke satu tabel, dan
  enam hal di sana layak ditiru. (a) **Daftar dan detail sengaja DUA endpoint** — `before`/
  `after` adalah kolom JSONB tanpa batas panjang, dan satu halaman 20 baris akan menyeret
  40 blok JSON yang hanya dibaca bila ada yang mengklik salah satunya; dialognya memuat
  lewat Server Action, BUKAN Route Handler (satu-satunya Route Handler di `apps/web` tetap
  jalur BINER unduhan ekspor, yang ada persis karena `<a download>` tak bisa lewat Server
  Action). (b) **Kebijakan retensi datang dari SERVER dan ikut di setiap balasan daftar**
  (`retention: { retentionMonths, oldestRetainedAt }`), dan aturan fallback-nya wajib PERSIS
  sama dengan `fn_cleanup_audit_logs()` di V016 — layar yang menghitung sendiri jadi sumber
  kebenaran kedua, dan yang menyimpang adalah batas hilangnya data. Yang dikirim itu **BATAS
  retensi, bukan baris tertua yang benar-benar ada**: penyapunya bulanan, jadi kalimat layar
  berbunyi "mungkin sudah dihapus", bukan "tidak ada" — menjanjikan ketiadaan atas data yang
  ternyata muncul membuat pembacanya berhenti mempercayai keterangan mana pun di sana. (c)
  **`entityType` TIDAK dikunci enum di skema boundary** meski katalognya ada di
  `packages/constants`: katalog itu untuk label dan dropdown, dan skema yang mengunci daftar
  tabelnya akan menjatuhkan SELURUH layar begitu penulis keenam lahir di backend — kegagalan
  yang muncul di produksi, bukan saat kompilasi. `action` justru boleh dikunci, sebab
  katalognya ditegakkan CHECK constraint. (d) **Sorotan "berubah" hanya bermakna bila KEDUA
  sisi ada**: pada CREATE dan DELETE seluruh baris berbeda menurut perbandingan apa pun, dan
  menyorot semuanya membuat sorotan berhenti menandakan apa-apa — yang membedakan dikatakan
  kepala kolomnya. (e) **Dialog MENGOSONGKAN datanya saat baris berganti**; tanpa itu membuka
  baris kedua memajang before/after milik baris pertama selama pemuatan, tanpa satu pun tanda
  bahwa yang terbaca milik baris lain. (f) **Dua keadaan kosong dipisah** — "belum ada
  perubahan tercatat" vs "tidak ada yang cocok dengan saringan": menyamakannya membuat
  saringan yang terlalu sempit terbaca sebagai "tak seorang pun pernah mengubah apa pun",
  persis kebalikan dari yang dicari orang saat membuka layar ini.
  **Di backend, tiga hal yang mudah salah bila ditiru.** Penulis di luar modul pemilik tabel
  memancarkan **event** (`AuditLogEvent` di `snack-common`, pola `NotificationEvent`) yang
  disimpan `@TransactionalEventListener(AFTER_COMMIT)` — sebab `AuditLogRecorder` terkunci di
  `snack-reporting` oleh ArchUnit. **Jaminannya lebih lemah** daripada jalur `system_settings`
  yang sinkron: baris audit bisa hilang bila penyimpanannya gagal sementara perubahannya sudah
  commit (TECH_DEBT T-22). Itu dipilih sadar — listener biasa merusak arah sebaliknya, yakni
  mencatat perubahan yang ternyata di-rollback. Kedua: **potret `before` WAJIB dirakit sebelum
  setter dipanggil** — entity JPA dirty-checked, dan memotretnya sesudah menghasilkan
  `before == after`, yaitu diff kosong tanpa satu pun gejala. Ketiga: **potret adalah ALLOWLIST
  field, bukan salinan baris** — menyerahkan entity `User` langsung akan menyalin
  `passwordHash` ke tabel yang justru DIPAJANG di layar owner oleh fitur ini; field baru tidak
  ikut dengan sendirinya, dan itu memang arah kegagalan yang diinginkan.
- **`owner/roles` = acuan layar yang MENGATUR AKSESNYA SENDIRI** (9 Sep 2026, UC-O-14;
  API_CONTRACT §4.2, melunasi TECH_DEBT T-8). Ia layar DRAF seperti `owner/pricing/[id]` —
  seluruh katalog ditampilkan, perubahan tertahan, dikirim SEKALI lewat endpoint
  replace-penuh — tapi lima hal di sini khas. (a) **Katalog kendali datang dari SERVER
  (`GET /permissions`), bukan dari `ALL_PERMISSIONS` di `packages/constants`**: paket itu
  cermin seed dan sengaja menyimpan izin yang endpoint-nya sudah DICABUT (lihat komentar
  `WALK_IN_SALE_CREATE` di sana), jadi merendernya berarti memajang kemampuan yang bisa
  dicentang untuk sesuatu yang tak ada — kendali yang berbohong, dan kebohongannya baru
  ketahuan sebagai 404 saat Simpan. Aturannya berlaku untuk layar mana pun yang merender
  kendali dari sebuah katalog: yang MENENTUKAN harus yang MENJALANKAN. (b) **Izin yang
  menjaga layar ini sendiri diperlakukan khusus, dan pagarnya digambar pada PEMEGANG
  TERAKHIR — bukan pada nama peran.** Nama peran adalah data yang bisa berubah dan
  `user:manage` bisa didelegasikan lewat `role_permissions`, jadi pagar yang menyebut
  `OWNER` menolak pencabutan yang sah sekaligus meloloskan yang mematikan. Yang benar-benar
  mengunci sistem adalah tidak tersisanya satu pun pemegang: sesudah itu tak ada layar mana
  pun yang bisa mengembalikannya, dan pemulihannya menuntut akses langsung ke database.
  Ditegakkan DUA kali — 422 `ROLE_LOCKOUT_FORBIDDEN` di server, centang TERKUNCI di layar
  bila itu peran pengguna yang sedang login. (c) **Kendali massal per grup TIDAK menembus
  baris yang terkunci**: "Kosongkan grup" yang diam-diam mencabut izin yang checkbox-nya
  sengaja dimatikan adalah pintu belakang untuk pagar yang baru dipasang sebaris di atasnya.
  (d) **Aksi yang endpointnya tak ada tidak ditawarkan** — tak ada Tambah/Hapus peran, sebab
  `POST /roles` & `DELETE /roles/{id}` memang tak ada di kontrak; peran lahir dari seed.
  (e) **Perannya dicari dari daftar, bukan lewat `GET /roles/{id}` yang diadakan**: isinya
  tiga baris, dan endpoint baru demi menghindari satu `.find()` bukan pertukaran sepadan.
  Di backend, dua hal yang mudah salah bila ditiru. **Potret `before` dirakit SEBELUM
  `deleteByRoleId`** — sesudahnya query yang sama mengembalikan daftar KOSONG, dan jejaknya
  melaporkan peran yang tak pernah punya izin apa pun sedang diberi izin: diff rapi yang
  sepenuhnya salah, arah kegagalan yang berbeda dari dirty-checking di `UserServiceImpl`
  tapi berakibat sama. Dan **daftar izin di dalam potret DIURUTKAN**: daftar yang urutannya
  berpindah membuat dialog UC-O-24 menyorot seluruh isinya sebagai "berubah" pada
  penyimpanan yang hanya menambah satu izin.
- **`owner/settings` = acuan layar SETELAN GLOBAL** (3 Sep 2026, UC-O-25). Ia layar DRAF
  seperti `owner/pricing/[id]`, tapi lima hal di sini khas dan layak ditiru layar setelan
  berikutnya. (a) **Bentuk isian ditentukan `valueType` dari SERVER, bukan daftar kunci di
  klien** — kunci baru bisa lahir kapan saja lewat seed, dan layar yang memetakan
  kunci→bentuk akan merender pengaturan yang belum dikenalnya sebagai kotak teks polos,
  termasuk yang bertipe pilihan, yang lalu menerima ketikan bebas dan baru ditolak server
  setelah Simpan. (b) **Nilainya STRING di kedua arah**, apa pun tipenya: itu yang disimpan
  DB dan yang dikirim/dibaca API, sehingga tak satu pun jalur perlu menebak tipe di wire —
  skema boundary yang "membetulkan" `"14"` jadi `z.number()` akan menolak separuh seed dan
  menjatuhkan SELURUH layar. (c) **Bulk-nya ALL-OR-NOTHING dengan satu pesan gabungan**
  yang menyebut setiap kunci bermasalah sekaligus; satu tombol Simpan yang menembakkan
  belasan permintaan bisa berhasil separuh, dan form yang dimuat ulang tak menunjukkan
  mana yang gagal. Payloadnya HANYA yang berubah — mengirim seluruh baris membuat satu
  isian yang ditolak menggagalkan penyimpanan atas nilai yang bahkan tak dibuka owner.
  (d) **Nilai yang sama tidak ditulis** (no-op guard di service): tanpa itu satu tekan
  Simpan atas seluruh form menumpuk 12 baris `audit_logs` yang tak menjelaskan apa pun,
  dan riwayat perubahan berhenti bisa menjawab apa yang benar-benar pernah berubah.
  (e) **Isian yang nilainya wajib lahir dari sistem sendiri TIDAK diberi kotak teks** — logo
  UMKM punya komponennya sendiri (`logo-field.tsx`) berisi pemilih berkas, sebab server
  menolak alamat selain berkas di bucket kita; kotak teks di sana hanya menawarkan
  satu-satunya cara yang pasti gagal. Unggahnya memakai presign yang SUDAH ada
  (`kind: "BRANDING"`, satu-satunya jenis tanpa `tripId`) — berkasnya tak pernah lewat
  Server Action, sebab itu berarti tiga salinan satu gambar demi jalur yang bisa dihindari
  seluruhnya. Dan **unggah hanya mengisi DRAF, bukan menyimpan**: satu isian yang menyimpan
  sendiri saat berkas dipilih akan berperilaku beda dari sebelas tetangganya, dan "Batalkan"
  lalu tak mengembalikan logo yang lama.
  (f) **Setelan yang belum dibaca siapa pun MENGAKUINYA di keterangan grup** — FR-SET-04..08
  belum terpasang, jadi grup "Nilai Bawaan" menyebut bahwa perubahannya belum mengubah
  perhitungan di layar lain; owner yang mengubah "jatuh tempo 14 hari" lalu melihat invoice
  berikutnya tetap sama akan menyimpulkan layarnya rusak. Keterangan itu **dihapus begitu
  konsumennya terpasang**, pola yang sama dengan keterangan T-2 di `owner/trips`.
  Di backend ia **penulis `audit_logs` PERTAMA** (`AuditLogRecorder`, panggilan eksplisit —
  bukan Envers/listener: `summary` yang berguna hanya bisa dirakit kode yang tahu arti
  perubahannya), dan cache-nya **in-memory ber-TTL 60 detik**, sengaja bukan salinan
  `MasterDataCache` — versioning namespace Redis memecahkan masalah yang tidak dimiliki
  12 baris tanpa filter dan tanpa halaman.
- **Tab `Beranda` mobile = acuan layar POTRET-KEADAAN** (15 Agu 2026, UC-S-04; §14.3,
  melunasi TECH_DEBT T-11; **dirombak 19 Agu 2026**). Ia tab PERTAMA (Beranda · Trip ·
  Sinkron · Profil). **`?period=` sempat ada lalu DICABUT**, dan sebabnya yang paling layak
  diwariskan: seluruh angkanya berlingkup TRIP, sementara kartu kunjungan memajang pecahan
  `outletsVisited/routeOutletCount` — pada periode `today` pembilangnya harian dan
  penyebutnya se-trip, sehingga "3 dari 30" pada sales yang sudah mendatangi 15 outlet bukan
  membingungkan melainkan SALAH. **Pecahan yang dua sisinya berbeda lingkup tidak bisa
  diselamatkan oleh label** — aturan itu berlaku untuk layar mana pun. Enam hal khas yang
  layak ditiru. (a) **Hanya boleh ada SATU pecahan**; angka lain yang berbeda lingkup
  ditulis polos tanpa penyebut (`outletsVisitedToday` = "3 hari ini"). (b) **Angka yang
  saling MEMUAT menyebut hubungannya** — `cashOnHand` bagian dari `totalCollected`,
  `newDebt` bagian dari `outstandingReceivablesOutlets`; dua angka bersebelahan yang saling
  memuat pasti dijumlahkan pembacanya bila layar diam. (c) **Responsnya DI-CACHE ke SQLite**
  lalu ditampilkan berlabel "belum tersinkron" saat offline: sales bekerja di daerah tanpa
  sinyal, dan dashboard yang kosong justru saat itu adalah dashboard yang hilang tepat
  ketika dibutuhkan. (d) **Keadaan kosong MENJELASKAN trip belum dimulai** alih-alih
  memajang deretan nol polos. (e) **Keterangan T-2 hilang SENDIRI begitu angkanya terisi**.
  (f) **Data lintas-fitur dirakit di lapisan `app`, bukan diimpor**: muatan van, cargo,
  top-up, dan titipan milik `features/trip`, jadi route `(tabs)/index.tsx` memanggil
  `useRingkasanLapangan()` lalu menyerahkannya sebagai prop — `features/*` dilarang saling
  impor, dan menyalin aturannya ke dashboard membuat kartu peringatan menyimpang dari layar
  Muatan van. Satu keputusan modularitas yang menyertainya: **muatan van TIDAK ikut di
  respons dashboard** melainkan dibaca langsung dari modul stok (`GET /stock/balances`),
  supaya `snack-reporting` tidak memikul dependensi baru ke `snack-stock` demi satu kartu
  (T-16) — dan supaya isinya tersimpan lokal untuk dibaca tanpa sinyal.
- **`owner/performance` = acuan layar PERINGKAT** (15 Agu 2026, UC-O-23; +rincian
  `[userId]`). Empat hal khas yang layak ditiru. (a) **Daftarnya TIDAK berpaginasi** —
  satu-satunya di repo: peringkat hanya bermakna bila seluruh barisnya terlihat sekaligus,
  dan begitu dipotong halaman arti "peringkat 1" bergantung pada halaman mana yang dibuka.
  Amplopnya tetap `{ content, summary }`, hanya tanpa `metadata`. (b) **Urutan ditetapkan
  SERVER** (`?sortBy=&order=` di URL, bukan state klien) karena grafik lima teratas dan
  lima baris teratas tabel harus mustahil berselisih — kalau tabel diurutkan ulang di
  browser, keduanya bisa berbeda dan tak ada yang terlihat salah. (c) **Satu kolom sengaja
  TIDAK ikut berubah saat periode diganti** (`outstandingReceivable` adalah SALDO, bukan
  angka periode) — dan kepala kolomnya MENGATAKAN itu, sebab kolom yang diam saat periode
  berganti terbaca persis seperti kolom yang rusak. (d) **Daftar ORANG, bukan daftar
  pekerjaan** — kebalikan `owner/receivables`: sales tanpa satu pun trip tetap jadi baris
  bernilai nol, sebab yang dicari owner saat menilai justru siapa yang tidak bergerak.
  Satu hal yang mudah salah bila ditiru: angka DISTINCT (`outletVisited`) **tidak boleh
  dilipat dari hasil per-trip** — outlet yang disinggahi dua trip akan tercacah dua kali,
  jadi backend menghitungnya per sales, bukan per trip lalu dijumlah.
- **`owner/receivables` = acuan layar LAPORAN ber-AGREGAT** (14 Agu 2026, UC-O-20; +detail
  `[outletId]`). Empat hal khas yang layak ditiru. (a) **Rekapnya datang dalam amplop yang
  SAMA dengan daftarnya** (`{ content, summary }`, pola §12.2/§10.A.2) dan dihitung backend
  atas SELURUH hasil filter — layar yang menjumlahkan `content` akan melaporkan 20 baris
  teratas sebagai total, dan tak ada yang terlihat salah sebab angkanya memang cocok dengan
  yang terlihat. (b) **Daftar PEKERJAAN, bukan daftar entitas**: outlet lunas tidak muncul,
  jadi keadaan kosong wajib berbunyi "tidak ada piutang", bukan dibiarkan terbaca sebagai
  gagal muat. (c) **Endpoint daftar dibuat TERPISAH dari `GET /receivables` yang sudah ada**
  alih-alih melonggarkan yang lama — daftar ini membuang baris nol, sedangkan kartu piutang
  di `owner/outlets/[id]` justru butuh baris nol itu. (d) **Angka berbasis waktu dihitung
  server** (`daysOverdue`, bucket umur): jam browser bisa berbeda dari jam server, dan yang
  memutuskan sebuah baris `OVERDUE` adalah server.
- **`warehouse/stock/{movements,opnames}` = acuan layar yang MENGUBAH SALDO** (13 Agu 2026;
  melunasi TECH_DEBT T-17 — sebelumnya van yang sudah dimuat tak bisa dikosongkan lewat UI
  mana pun, jadi trip buntu di langkah terakhirnya). Yang khas dan layak ditiru: (a) form
  mengikuti MAKSUD, bukan enum backend — pengguna memilih "Pindah lokasi / Barang masuk /
  Penyesuaian tambah…", lalu hanya isian lokasi yang relevan yang muncul, sehingga
  kombinasi bertentangan (`IN` dengan hanya lokasi asal) tak bisa diketik; (b) **isian
  kosong BUKAN nol** di opname — baris yang terlewat dihitung akan menghapus seluruh
  saldonya, jadi Simpan menolak selama masih ada baris kosong; (c) selisih dipajang lewat
  `@anekasnack/calc` (`computeOpnameDiscrepancies`), bukan dihitung ulang di layar; (d)
  `refType` dikunci `MANUAL` dan tidak ditanyakan — sepuluh nilai lain diterbitkan
  dokumennya sendiri ber-`refId`, sedangkan jalur ini selalu `refId` null, jadi memilihnya
  akan melahirkan baris riwayat yang mengaku berasal dari dokumen yang tak pernah ada.
- **`warehouse/cargo` (+detail `[id]`) & tab Ambil cargo mobile = acuan layar ber-SELISIH**
  (21 Agu 2026). Sebelumnya jumlah yang benar-benar DITERIMA sales tidak tersimpan di mana
  pun — bukan hanya tak ada di perangkat, `trip.cargo_pickup_items` memang tidak ada, dan
  `pickup()` memakai `receivedItems` untuk memindahkan stok lalu membuangnya. Enam hal yang
  layak ditiru layar ber-selisih berikutnya. (a) **Pecahan hanya dipajang bila KEDUA sisinya
  ada** — "50 dari 60 pcs diterima"; kiriman yang tak punya data terima MENGAKU tidak tahu
  alih-alih menyamakan jumlah kirim dengan jumlah terima, dan kiriman yang packing list-nya
  tak tersalin menulis "50 pcs diterima" polos sebab "50 dari 0" akan melaporkan seluruh
  kiriman sebagai kelebihan yang tak pernah ada. (b) **Kurang dan lebih TIDAK pernah
  dijumlahkan jadi satu angka bersih** — +10 pada satu produk dan −10 pada produk lain
  menghasilkan 0, dan kartu berbunyi "0" pada kiriman yang punya DUA kesalahan hitung
  menyembunyikan tepat apa yang dicari. (c) **Empat keadaan dipisah, bukan tiga**: belum
  diambil · terima TAK TERCATAT · terima cocok · N selisih. Yang kedua dan ketiga sama-sama
  berarti "tak ada selisih yang terlihat", tapi yang satu karena sudah dihitung dan yang satu
  karena tak pernah dihitung — dan gudang yang mencari barang hilang butuh persis pembedaan
  itu. (d) **Selisih di layar DRAF dihitung per BARIS**, sedangkan di riwayat per (produk,
  kondisi): `computeCargoVariances` sengaja menggabungkan dua kardus produk sama menjadi satu
  baris (packing list bukan ledger), dan selisih gabungan yang dicetak di bawah KEDUA isian
  akan terbaca dua kali lipat. (e) **Isian kosong BUKAN nol** — baris yang belum disentuh
  tidak memunculkan peringatan selisih palsu. (f) **Catatan sales dan catatan gudang WAJIB
  berlabel berbeda** ("Catatan Anda saat mengambil" vs "Catatan gudang"; di web "Catatan
  sales" vs "Catatan gudang") — dua kalimat bebas bertumpuk tanpa keterangan membuat catatan
  sales terbaca sebagai jawaban gudang. Karena itu DTO-nya menamainya `pickupNotes`, bukan
  `notes` kedua.
- **Selisih fisik-vs-surat-jalan diposting sebagai PENYESUAIAN, bukan transfer yang
  dibesarkan** (21 Agu 2026, `CargoServiceImpl.pickup`). Lokasi transit cargo hanya SATU
  untuk seluruh sistem dan saldonya menumpuk lintas-kiriman **tanpa sekat per pengiriman**,
  jadi memindahkan lebih banyak daripada yang dikirim memakan jatah kiriman lain yang masih
  di jalan — dan bila tak ada kiriman lain, gerakannya gagal `STOCK_INSUFFICIENT` sehingga
  sales tidak bisa mencatat apa yang benar-benar diterimanya. Per (produk, kondisi):
  `TRANSFER` transit→van sebesar `min(dikirim, diterima)`, lalu `ADJUSTMENT` ber-`refType`
  `CARGO_PICKUP` untuk selisihnya — kelebihan MASUK ke van, kekurangan KELUAR dari transit,
  keduanya saat pickup juga. Akibatnya saldo transit tak pernah menyimpan barang hantu, dan
  selisihnya muncul di riwayat mutasi, tempat yang memang dibaca gudang saat opname.
  **`variance` kolom GENERATED di DB**, bukan diisi service: dua sumber untuk satu angka
  pasti menyimpang suatu hari, dan yang menyimpang diam-diam adalah angka selisih.
- **Tab `Sinkron` mobile = acuan layar ANTREAN yang bisa DIBATALKAN** (21 Agu 2026).
  Bentuknya **batal-lalu-catat-ulang, BUKAN pengeditan payload** — entri yang sudah mengantre
  tetap tak bisa diubah isinya. Empat hal yang layak ditiru. (a) **Ringkasan entri memakai
  bahasa orang yang mencatatnya**, bukan endpoint: "2 kemasan · 11 pcs di Loket Sentral
  Bireuen". Label entitas saja tidak cukup begitu ada dua penitipan dalam satu hari — keduanya
  berbunyi "Penitipan barang", dan yang salah cuma satu. (b) **Nama produk dicari lewat
  katalog, dilanggan SEKALI di layar lalu dioperkan sebagai prop** — tak satu pun payload
  membawa `productName` (server memang tak membutuhkannya), dan melanggannya di dalam baris
  berarti satu `useLiveQuery` atas seluruh katalog per entri antrean. (c) **`idempotencyKey`
  TIDAK diganti saat "Coba lagi"** — kunci yang sama itulah yang membuat percobaan ulang aman,
  dan cache idempotency backend hanya menyimpan respons 2xx sehingga percobaan yang gagal tak
  meninggalkan jejak yang menelan kiriman berikutnya. (d) **"Coba lagi" hanya pada entri
  MACET**, tidak pada yang menunggu: entri menunggu memang akan dicoba sendiri, dan tombol
  yang menjanjikan sesuatu yang toh terjadi membuat sales mengira antreannya macet. Peringkas
  payload **tidak pernah melempar** — entri yang payload-nya rusak justru yang paling mungkin
  dibatalkan, dan peringkas yang ikut melempar menjatuhkan daftar tepat pada entri yang jadi
  alasan daftar itu dibuka.
- **Isian tanggal = `shared/ui/date-picker.tsx`** (shadcn `calendar` + `popover`), bukan
  `<input type="date">`: tampilan bawaan browser ditentukan OS dan tak mengikuti token
  tema. Nilainya STRING `YYYY-MM-DD` — bentuk yang dipakai URL dan diterima backend —
  dan konversinya LOKAL, bukan lewat `toISOString()` yang di WIB bisa memundurkan tanggal
  sehari.
- **Tombol Simpan hidup hanya bila ada perubahan.** Form react-hook-form memakai
  `formState.isDirty`; form terkendali menandainya sendiri. **Konsekuensi yang mudah
  terlewat:** setiap `setValue` WAJIB `{ shouldDirty: true }` — tanpa itu mengganti nilai
  lewat `Select`/`Combobox` tidak menandai form kotor, dan Simpan tetap mati pada
  satu-satunya perubahan yang dibuat pengguna.
- **`warehouse/dashboard` = acuan layar RINGKASAN yang juga MENDATANGKAN pekerjaan**
  (13 Agu 2026). Tiga hal yang khas dan layak ditiru: (a) **banner antrean** di atas
  ringkasan, dirakit di lapisan `app` dari fitur LAIN (top-up + trip) karena `features/*`
  dilarang saling impor — angkanya memang bukan bagian endpoint dashboard; (b) **tiga
  keadaan per baris antrean** — tak berhak → baris hilang, gagal muat → baris tetap tampil
  dan MENGAKU tidak tahu, nol → tidak dirender; banner yang diam saat gagal berbunyi persis
  seperti banner yang diam karena tak ada pekerjaan; (c) **kartu menjelaskan sebab angkanya
  mudah salah dibaca** — "Mutasi Hari Ini" mencacah KEJADIAN dan tidak menghitung
  `TRANSFER`, jadi gudang yang sibuk memuat van tidak membaca "0 · 0 · 0" sebagai kartu
  rusak. Ia juga layar pertama yang dibangun **tanpa route mock**.
- **`owner/outlets` = acuan layar DETAIL ber-agregat** (`/owner/outlets/[id]`, 10 Agu 2026).
  Ia dulu juga acuan layar ber-ALUR (persetujuan), dan **alurnya DICABUT 2 Sep 2026**
  bersama UC-O-06/07 — banner antrean, tab "Menunggu", dan dialog Setujui dibongkar
  seluruhnya. Yang masih berlaku dari sana: field yang ditentukan server tidak dipajang
  sebagai isian (status outlet). Di halaman detailnya: enam sumber dirakit dalam Suspense
  terpisah, kartu yang **gagal dimuat** tetap dirender dengan "—" sedangkan kartu yang
  **tak boleh dilihat** dihilangkan sama sekali (kartu permanen kosong terbaca rusak
  sekaligus mengiklankan angka yang bukan hak pengguna itu), dan "Ubah data" menuju
  PANEL di halaman daftar — satu form untuk dua tempat.
- **`mobile: Trip → Outlet baru` = acuan layar yang MENDAFTARKAN entitas induk** (2 Sep
  2026, UC-S-05). Empat hal yang layak ditiru. (a) **Id-nya datang dari KLIEN** (pola J8),
  dan itu bukan kerapian melainkan seluruh alasan fiturnya bisa dipakai: tanpa id yang sudah
  ada di perangkat, sales harus MENUNGGU sinyal sebelum bisa check-in ke kedai yang baru
  saja didaftarkannya — dokumen kunjungan menunjuk sebuah id, dan id yang lahir di server
  belum ada di sana. (b) **Entitas barunya menempel ke rencana kerja yang sedang berjalan**:
  outlet disisipkan ke rute trip `IN_PROGRESS`, di server maupun di baris trip lokal, sebab
  jawaban server baru sampai pada sinkron berikutnya dan di daerah tanpa sinyal itu berarti
  berjam-jam. (c) **Keadaan "tak ada trip berjalan" DIKATAKAN, bukan didiamkan** — outletnya
  tetap tercatat, hanya belum masuk rencana kunjungan mana pun, dan layar yang diam soal itu
  terbaca sebagai pendaftaran yang gagal. (d) **Isian yang salahnya tak bergejala diberi
  label yang menyebut akibatnya**: golongan harga berbunyi "berlaku SEGERA", sebab sejak
  persetujuan dicabut tak ada lagi mata kedua yang melihatnya dan harga yang keliru baru
  terlihat setelah dibacakan ke pemilik toko. Satu hal yang mudah salah bila ditiru: baris
  optimistic-nya **tak perlu ditautkan lewat `clientId`** justru karena id-nya dari klien —
  ia berbagi id dengan versi servernya, jadi `/sync/pull` menimpanya sendiri.
- **`owner/users` = acuan layar yang menyentuh AKUN ORANG** (11 Agu 2026). Yang khas dan
  layak ditiru: aksi berkonsekuensi-beda tidak digabung ke form (ganti password memutus
  sesi, jadi ia punya dialognya sendiri alih-alih menumpang panel Ubah); baris milik
  pengguna yang sedang login diberi penanda "Anda" dan aksinya BERBEDA, bukan sekadar
  hilang (Hapus tak ditawarkan, sakelar Aktif mati, Reset password diganti "Ganti password
  saya"); dan password diketik dua kali karena nilainya akan DIBACAKAN ke orang lain —
  salah ketik yang tak ketahuan mengunci staf itu keluar. Satu hal di sana yang JANGAN
  ditiru: penjelasan sebab 409 email ditulis di form, padahal itu wewenang backend —
  lihat TECH_DEBT T-10.
- **`owner/trips` = acuan layar ber-AKIBAT** (12 Agu 2026). Statusnya berpindah karena
  hal LAIN terjadi, bukan karena ada yang menekan tombol — jadi tak ada "Mulai trip"
  (`IN_PROGRESS` = akibat muat van) dan tak ada "Ubah trip" (`PUT /trips/{id}` memang tak
  ada). Yang layak ditiru: **dialog konsekuensi menyebut SELISIH sebelum dikirim**
  (`depositVariance` dari `@anekasnack/calc`, bukan hitungan sendiri) dan memuat
  ringkasannya SAAT dibuka alih-alih N+1 per baris; dan **kartu KPI menjelaskan sebab
  Rp 0** — angkanya nol karena pencatatan penjualan belum ada (T-2), bukan karena tripnya
  tidak menjual, dan keterangan itu hilang SENDIRI begitu salah satu angka terisi.
- **`owner/trips/[id]/live-monitor` = acuan layar yang MENYEGAR DIRINYA SENDIRI** (2 Sep
  2026, UC-O-18b; melunasi TECH_DEBT T-12). Ia yang PERTAMA: sebelum
  `shared/ui/auto-refresh.tsx` tak ada satu pun `setInterval`, SWR, TanStack Query, maupun
  EventSource di `apps/web` — seluruh layar memuat sekali lalu diam. Karena itu mekanismenya
  ditulis di `shared/` SEJAK AWAL, bukan di dalam layar ini lalu dipindahkan kelak: menyalin
  polling adalah cara termudah melahirkan versi yang lupa berhenti saat tab tersembunyi, dan
  yang lupa itu tidak terlihat di layar mana pun — ia hanya terlihat sebagai beban di backend.
  Konstantanya berdiri di `shared/lib/auto-refresh.ts` yang MURNI (tanpa `"use client"`),
  alasan yang sama dengan `COMBOBOX_PAGE_SIZE`. Lima hal yang layak ditiru layar data-hidup
  berikutnya. (a) **`enabled` dimiliki PEMANGGIL** — penyegaran mati pada trip `CLOSED` dan
  `PLANNED`, dan MENYEBUT sebabnya: layar yang terus menjanjikan pembaruan pada data yang tak
  akan berubah lagi membuat pengamat menunggu angka bergerak sampai ia menyimpulkan layarnya
  rusak. (b) **Umur data dihitung terhadap `serverTime` SERVER**, bukan jam browser — jam
  klien yang meleset tidak melaporkan "jam saya salah" melainkan "sales baru saja check-in"
  pada trip yang diam sejak pagi; dan label umurnya tidak dirender di server sama sekali,
  sebab "12 detik lalu" adalah hydration mismatch yang pasti. (c) **Titik yang bukan posisi
  terbaru WAJIB berlabel**: `lastCheckIn` hanya menghitung kunjungan BERKOORDINAT sedangkan
  `summary.lastActivityAt` menghitung semua, dan selisih keduanya adalah satu-satunya cara
  layar bisa berkata "titik ini mungkin bukan yang terakhir" — peta yang diam tentang itu
  berbohong dengan rapi. (d) **SATU sumber, SATU Suspense** — kebalikan halaman detail trip
  yang merakit enam slot: enam sumber yang disegarkan sendiri-sendiri memajang peta, rekap,
  dan lini masa dari tiga potret waktu berbeda, dan `serverTime` lalu hanya berlaku untuk
  salah satunya. (e) **Keadaan menyegarkan ditampilkan HALUS** (ikon berputar, teks meredup);
  layar yang berkedip tiap 30 detik lebih mengganggu daripada data yang terlambat 30 detik.
- **`warehouse/trips/[id]/van-loadings` = acuan layar DRAF ber-BARIS** (12 Agu 2026):
  baris ditambah/dihapus di klien, dikirim SEKALI, bar aksi lengket menyebut berapa
  kemasan & pcs belum tersimpan. Beda dari `owner/pricing/[id]` yang draf-nya per-produk:
  di sini **beberapa baris untuk produk yang SAMA adalah bentuk yang benar** (dua kardus),
  dan penggabungannya urusan backend — menggabungkan di layar menghapus label kardus yang
  justru jadi alasan packing list ada.
- **Kontrak URL yang dipakai DUA layar turun ke `shared/lib`**, bukan disalin: aturan tab
  status trip hidup di `shared/lib/trip-params.ts` karena `owner/trips` dan
  `warehouse/trips` menyaring himpunan yang sama. `features/*` memang dilarang saling
  impor, jadi `shared/` adalah satu-satunya jalan yang tidak menduplikasi aturan.
- **`owner/pricing` = acuan layar DRAF** (`/owner/pricing/[id]`): seluruh produk
  ditampilkan, isian kosong berarti "pakai harga dasar", perubahan tertahan sebagai draf
  lalu dikirim sekali lewat endpoint replace-penuh, dan bar aksi lengket menyebut BERAPA
  perubahan.
- **Dropdown = satu mekanisme, cari DI SERVER** (`shared/ui/combobox.tsx` +
  `shared/lib/combobox.ts`): 6 baris terlihat, sisanya lewat `?search`. Berlaku untuk
  daftar sekecil provinsi (38) maupun sebesar outlet, supaya tidak ada dua jenis dropdown
  yang tampak sama tapi bekerja beda. **Konstanta kontraknya WAJIB di `shared/lib`** —
  nilai yang diekspor dari modul `"use client"` tidak sampai utuh ke Server Action.
- **Primitif = shadcn sungguhan** (`apps/web/components.json`), bukan tiruan tangan. Tambah
  komponen dengan `pnpm dlx shadcn@latest add <nama>`, jangan menulis ulang. Dua penyesuaian
  wajib pada berkas hasil generate: ganti `bg-black/50` → `bg-foreground/40` dan `text-white` →
  token — sisanya biarkan sedekat mungkin dengan aslinya agar `--overwrite` berikutnya aman.
- **Token tetap satu sumber**: `packages/theme` → disalin ke `globals.css`. Nama khas shadcn
  (`popover`, `accent`, `secondary`, `destructive`) ada di sana sebagai **alias** yang menunjuk
  token brand — bukan warna baru. JANGAN jalankan `shadcn init`: ia menimpa `globals.css`.
- Yang masih berlaku: jangan mengunci komposisi layar yang belum digarap, dan jangan hardcode hex.

## Struktur
```
apps/web        Next.js App Router (BFF) — Owner + Warehouse
apps/mobile     Expo RN offline-first — Sales
packages/*      pure TS: types constants contracts format calc mock theme (+ tsconfig eslint-config)
```

## Keputusan terkunci (JANGAN menyimpang)
1. Monorepo pnpm + Turborepo; `nodeLinker: hoisted` (WAJIB Expo/Metro).
2. Web = App Router pola **BFF** (cookie-session `asnack_sid`, platform `WEB`).
3. Mobile = Expo Router, offline-first (Drizzle + expo-sqlite + outbox), Bearer + refresh rotation.
4. ~~Data **mock-first, env-switchable**~~ — **DICABUT untuk pekerjaan BARU (13 Agu 2026)**,
   lihat "Fitur baru: langsung ke backend nyata" di bawah. Mock yang SUDAH ada tetap hidup dan
   tetap layer permanen di `server-client.ts`; yang berhenti adalah menambah klaster mock baru.
5. Auth: field `platform` di **body** login (`WEB`/`MOBILE`), bukan header.
6. Idempotency: header **`X-Idempotency-Key`** (UUID v4) untuk mutasi create/payment mobile.
7. Sync pull mobile = **agregat `GET /api/sync/pull`** (bukan per-resource). Push = per-endpoint (§15.3).
8. Uang = **integer Rupiah**; waktu UTC disimpan, konversi tampilan **hanya** di
   `@anekasnack/format`. Dokumen membawa `createdTz` (id IANA) dan ditampilkan memakai
   zona itu — `formatDateTime(iso, doc.createdTz)`, berlabel WIB/WITA/WIT. Tanpa argumen
   kedua perilakunya WIB tanpa label, dan itulah yang dipakai waktu NON-dokumen
   (master data, notifikasi). Klien mengirim `createdTz` di **body** (bukan header:
   outbox mobile di-push belakangan, jadi header akan merekam zona waktu sinkron).
9. Wire JSON **camelCase** — TANPA konversi snake↔camel.

## Fitur baru: langsung ke backend nyata, tanpa mock, tanpa test (13 Agu 2026)

Keputusan owner proyek. Berlaku untuk pekerjaan yang DIMULAI setelah tanggal ini; yang sudah
rilis tidak dibongkar. **Berlaku FE dan BE.**

- **JANGAN menambah mock baru di mana pun** — web maupun mobile:
  - Web: tidak ada route baru di `src/app/api/**`, tidak menambah fixture `packages/mock`.
  - Mobile: tidak menambah `if (env.useMock)` baru, tidak menambah seed di `bootstrap/seed.ts`,
    tidak menambah `*.mock.ts`. Fitur baru memakai jalur HTTP-nya langsung.
  Konsekuensi yang diterima sadar: **fitur baru hanya jalan bila env-nya terisi dan backend
  menyala** — `API_BASE_URL` (web) / `EXPO_PUBLIC_API_BASE_URL` (mobile). Dengan env kosong
  layar web baru akan 404 (`server-client` mengarah ke `src/app/api/**` yang tak punya
  route-nya) dan layar mobile baru tak punya data. Itu bukan kerusakan, itu bentuk yang
  dipilih: **mau mencoba atau menjalankan, isi env dulu.**
- **Tidak menulis test baru — web, mobile, maupun backend.**
  - Web: tidak ada unit test untuk fitur/layar baru.
  - Mobile: tidak ada test baru untuk fitur baru — termasuk usecase `src/core/`, mapper
    `db/mappers/*`, dan adapter. Aturan "satu-satunya yang di-test" di bagian Mobile di
    bawah menggambarkan test yang SUDAH ada, bukan kewajiban bagi yang berikutnya.
  - BE: tidak ada unit test service, tidak ada slice `@WebMvcTest`, dan tidak ada
    integration test ke Postgres asli. Urutan pengerjaan modul backend di
    [docs/DEV_TASKS.md](docs/DEV_TASKS.md) karena itu berhenti di controller.
  **Yang TETAP wajib:** `packages/calc` dan `packages/contracts` (TDD + golden fixtures) —
  keduanya matematika uang dan kontrak boundary, yang salahnya tidak muncul di layar mana pun.
- **Alasannya deadline, bukan penilaian bahwa test tidak berguna.** Ditulis di sini supaya
  kontributor berikutnya tidak membatalkannya karena mengira ini kelalaian, dan supaya
  jelas apa yang hilang: perubahan berikutnya tidak lagi punya jaring, jadi verifikasi
  pindah ke pemakaian langsung — jalankan layarnya terhadap backend yang menyala.
- **`mvn test` TIDAK dijalankan lagi** (13 Agu 2026) — suite backend memakai Testcontainers
  dan menghabiskan menit-menit yang tidak ada menjelang deadline. Build backend memakai
  **`mvn install -DskipTests`**. Test-nya tetap ada di repo dan tetap jalan di CI
  (`backend-ci.yml`); yang berhenti adalah menjalankannya di gate lokal.
- **`pnpm test` TETAP dijalankan** — ia hitungan detik, dan di dalamnya ada
  `route-permissions.test.ts` yang menggagalkan build saat ada entri menu tanpa `page.tsx`.
- Konsekuensi yang diterima sadar: regresi backend tidak lagi tertangkap sebelum commit.
  Gantinya **verifikasi lewat pemakaian** — jalankan endpoint/layarnya terhadap backend
  yang menyala. Bila sebuah perubahan backend menyentuh `SchemaValidationIT`,
  `SchemaBoundaryIT`, atau `ArchitectureTest`, jalankan KELAS ITU saja
  (`mvn test -Dtest=ArchitectureTest`), bukan seluruh suite.
- **Yang TIDAK berubah:** `server-client.ts`, `views.ts`, `actions.ts`, guard/session tetap
  layer permanen; skema zod boundary tetap ditulis di `packages/contracts` untuk SETIAP
  respons baru — ia memvalidasi backend nyata, bukan mock, jadi ia justru makin dibutuhkan
  ketika tidak ada lagi fixture yang bentuknya bisa dipercaya.
- Klaster mock yang sudah ada tetap didaftar di [docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md);
  daftarnya kini **beku** — tidak bertambah, hanya menyusut saat mock lama dihapus.

## Arah dependensi (ditegakkan kedua app)
```
app → features → (services · db · shared)      features TIDAK impor features lain
db · services → shared                          shared = terbawah, tak impor ke atas
packages: types/theme leaf ; contracts ← types,constants ; app → semua   (acyclic)
```
- `packages/*` DILARANG impor React / next/* / react-native / DOM / I/O (fetch/fs/AsyncStorage).
  **Ditegakkan** `@anekasnack/eslint-config/library` — tiap paket punya `eslint.config.mjs` + script `lint`.
- `packages/types` = **BASE** (ikut DTO backend). App mem-`Pick`/proyeksi + tambah view/form; JANGAN
  re-deklarasi entity. Angka agregat SELALU dari BE (kecuali matematika uang via `@anekasnack/calc`).

## Web (apps/web)
- BFF `src/server/server-client.ts` (PERMANEN): `API_BASE_URL` kosong → route mock `src/app/api/**`;
  terisi → strip prefix `/api` → forward Spring Boot. Cookie `asnack_sid` diteruskan apa adanya.
  `serverApiGet` mengembalikan **`ApiResult<T>`** (`{ok:true,data}` | `{ok:false,code,message,status}`),
  BUKAN `T | null` — jangan ratakan 401/500/jaringan/kontrak jadi satu nilai. Layar gagal-muat
  memakai `shared/ui/load-error`; pesan dipetakan `messageForCode` (katalog §16.2).
  `serverApiSend` (mutasi) tetap mengembalikan envelope penuh — jalur form butuh peta
  field→pesan; backend mati dibungkus jadi envelope `success:false`, TIDAK dilempar.
  **`errors.code` selalu kode error; peta field ada di `errors.fields`** — dulu keduanya
  berbagi ruang dan itu pecah pada entitas yang punya field bernama `code` (outlet).
- Auth via **Server Action**; `getSessionUser()` (React `cache`) memvalidasi `/auth/me` dengan
  `userSchema` — payload ini sumber seluruh gating RBAC, wajib divalidasi. Guard
  `requirePermissionPage` (RBAC granular, bukan nama role) → **`/403`**, bukan `/login`
  (sesi sah, hanya kurang izin). Gating menu/tombol dari `user.role.permissions`.
- Permission halaman **diturunkan dari `nav-config`**: `requirePermissionPage(permissionForRoute("/owner/users"))`,
  jangan sebut `PERMISSIONS.*` literal di page (dua sumber kebenaran → menu & akses bisa
  menyimpang diam-diam). Rute non-menu didaftarkan di `UNLISTED_ROUTE_PERMISSIONS`.
  Gate ini **UX, bukan keamanan** — otorisasi tetap di backend. Rute yang fiturnya belum ada
  memakai `shared/ui/under-construction`; `route-permissions.test.ts` menggagalkan build bila
  ada entri menu tanpa `page.tsx`.
- State: **URL-first** (`searchParams`/`params` = **Promise**, di-`await`) + props RSC + Server Action.
- Route: `(auth)`, `(owner)/owner/*`, `(warehouse)/warehouse/*` (grup `()` = shell; segmen nyata = URL).
- Dilarang import lintas-feature; `features/*/types.ts` hanya `*FormValues/*Stats/*View`.
- `shared/` · `components/` · `server/` = lapisan TERBAWAH, dilarang impor `features/*` → terima
  sebagai **prop/slot** dan rakit di `src/app` (lihat `AppShell` `logoutSlot`); pakai tipe BASE
  `@anekasnack/types`, bukan alias milik feature. Ditegakkan `apps/web/eslint.config.mjs`.

## Mobile (apps/mobile) — feature-sliced + inti ports/adapters (HYBRID)
- `app/` = route tipis (re-export screen); logic di `src/`. **JANGAN** buat `src/app/`.
- **`src/core/`** = usecase + port + container, BEBAS framework. Ia **satu-satunya lapisan yang
  PUNYA test** (`vitest`, `environment: node`) — tapi sejak 13 Agu 2026 fitur baru tidak
  menambahnya lagi; yang ada tetap harus hijau. Usecase dilarang impor
  `db`/`services`/`adapters`/`sync`/`features`; implementasi konkret dirakit HANYA di
  `core/container.ts`. Batas impor itu tetap ditegakkan lint, jadi ia tidak ikut longgar
  bersama test-nya.
- Naikkan logic ke usecase hanya bila **uang/integritas + tidak reversibel + sulit diuji lewat UI**
  (kriteria di docs/conventions.md §4.6). Katalog/auth cukup screen → hook → dao.
- Switch mock di lapisan TEPAT: push outbox via **adapter** (`mockTransport | httpTransport` dipilih
  di container); `pullDelta` short-circuit saat `env.useMock`; `auth` di `features/auth/api/index.ts`.
- Driver SQLite diisolasi di `src/db/client.ts` + `reactive.ts` (swappable ke op-sqlite);
  `expo-camera` diisolasi di `src/services/camera` — keduanya ditegakkan lint.
- Kegagalan yang mustahil membaik (mis. payload outbox rusak) dilempar sebagai
  **`PermanentDispatchError`** (`core/errors.ts`) → langsung `needs_review`, tidak menghabiskan
  5× retry yang pasti gagal. Penolakan server 4xx BUKAN kategori ini.
- **`features/trip` = acuan layar mobile ber-OUTBOX** (13 Agu 2026; §6 + §12). Empat hal khas
  di sana yang layak ditiru fitur lapangan berikutnya: (a) **mutasi ditolak SEBELUM mengantre**
  (payload divalidasi lewat skema `@anekasnack/contracts`, status trip dicek lebih dulu) —
  begitu entri tersimpan, satu-satunya yang menemukan cacatnya adalah server, 5× percobaan
  kemudian, jauh dari layar yang bisa memperbaikinya; (b) **baris optimistic `synced=false`**
  langsung tampil bertanda "menunggu terkirim" — sales berdiri di depan bon yang baru dibayarnya,
  dan daftar kosong sampai ada sinyal membuatnya mencatat dua kali; (c) dokumen yang LAHIR
  offline ditautkan ke `clientId` entri outbox lewat kolom `client_id` + `prunePending`, sebab
  `POST`-nya **di jalur INI** tidak menerima id dari klien sehingga barisnya takkan pernah
  tertimpa versi server — **dan itu BUKAN aturan umum**: sejak J8 (21 Agu 2026) dokumen rantai
  kunjungan justru MENYUPLAI UUID-nya sendiri dan berbagi id dengan versi servernya, sehingga
  tak ada yang perlu ditautkan (lihat "Id dokumen datang dari KLIEN" di bawah);
  (d) **aksi yang pasti ditolak server tidak ditawarkan** — keempat pintu ditutup selama trip
  masih `PLANNED`, dan layarnya MENJELASKAN sebabnya.
- **Id dokumen rantai kunjungan datang dari KLIEN** (J8, 21 Agu 2026; §3.1a). Activity,
  quotation, invoice, receipt, dan FOC membawa UUID v4 buatan perangkat; server memakainya
  sebagai PK dan membalas 409 `DUPLICATE_RESOURCE` bila bentrok. Tanpa itu dokumen anak
  mustahil diantrekan offline — semuanya menunjuk induk yang id-nya baru lahir di server.
  **Nomor dokumen (`docNo`) TETAP milik server**: ia deret berurut tanpa lompatan, dan dua
  perangkat yang offline bersamaan akan mencetak nomor yang sama. Baris optimistic karena itu
  lahir ber-`docNo` KOSONG, dan layar wajib mengatakannya — bukan mengarangnya.
  Konsekuensi di backend yang mudah terlewat: id yang ditetapkan membuat Spring Data memanggil
  `merge()`, jadi **hasil `save()` yang dipakai**, bukan objek yang tadi dirakit — baris anak
  yang menunjuk objek asli ditolak `TransientPropertyValueException`, 500 tanpa keterangan, dan
  hanya pada dokumen yang punya baris anak.
- **`features/checkout` = acuan langkah TERAKHIR** (24 Agu 2026, §10.A.1). Empat hal khas.
  (a) **Tak punya pasangan RINGKASAN**, sendirian di antara langkah kunjungan: ringkasan ada
  supaya isian bisa diperiksa lalu dibuka lagi *sesudahnya*, dan di sini tak ada sesudahnya —
  begitu terkirim kunjungannya tertutup dan sales kembali ke hub. Pemeriksaan terakhirnya
  cukup `ConfirmDialog` yang MENYEBUT isi FOC-nya. (b) **Bentuk yang paling LAZIM adalah yang
  kosong** — kebanyakan kunjungan berakhir tanpa barang gratis, jadi tombol utamanya berbunyi
  "Tutup kunjungan" apa adanya dan bagian FOC berdiri sebagai isian opsional di bawahnya,
  bukan form yang harus dilewati. (c) **Angka yang ditetapkan SERVER tidak dipajang klien**:
  harga FOC datang dari `products.base_price`, jadi layar ini tak memuat satu pun rupiah —
  angka yang dipajang klien tapi ditetapkan server hanya bisa berselisih, dan yang berselisih
  di sini dibacakan ke pemilik toko. (d) **Foto TANPA barang ditolak**, bukan diabaikan: ia
  bukti atas sesuatu yang tak pernah diberikan, dan menerimanya diam-diam meninggalkan berkas
  yang tak bisa ditelusuri ke dokumen mana pun.
- **`features/swap` = acuan dokumen yang TUNTAS SEKETIKA** (29 Agu 2026, UC-S-12; langkah ke-3
  rantai kunjungan sejak 30 Agu 2026 — ia **mendahului Stock in slip**, sebab balance & swap
  membereskan barang LAMA di rak sementara slip menyerahkan barang BARU, dan pengganti swap
  keluar dari van sebagai `GOOD` sehingga slip yang lebih dulu bisa menguras saldo yang
  dibutuhkannya lalu menolaknya `STOCK_INSUFFICIENT`; melunasi sisa terbesar T-2). Ia menukar barang yang **sudah TERTAGIH** —
  retur direct-sale, dan kelebihan retur konsinyasi yang sengaja ditolak balance stock (J16) —
  **nol uang, tagihan tak disentuh**. Lima hal yang layak ditiru.
  (a) **Dokumen yang tuntas seketika TIDAK punya kolom keadaan.** `settled_at` sempat
  direncanakan (J18: swap menggantung sampai balance berikutnya) lalu **DICABUT**: barangnya
  sudah dibayar, jadi begitu ditukar penggantinya milik outlet. Kolom yang selalu bernilai sama
  bukan sekadar mubazir — ia menjanjikan keadaan "belum tuntas" yang tak pernah ada, dan
  pembaca berikutnya akan menulis penyaring untuknya.
  (b) **Barang yang sudah tertagih keluar-masuk ledger lewat `IN`/`OUT`, bukan lewat lokasi
  outlet** (mencabut J19). Saldo akhirnya IDENTIK pada kedua bentuk — toko tetap memegang
  jumlah yang sama, sebab yang keluar dan yang masuk sama banyak — jadi yang dibeli oleh
  bentuk yang lewat lokasi outlet hanyalah sebaris jejak, dengan harga sepasang gerakan yang
  saling meniadakan DAN satu jalur gagal: pada sumber swap yang kedua saldo lokasi outletnya
  nol, dan `TRANSFER` dari sana ditolak `STOCK_INSUFFICIENT` pada dokumen yang paling berhak
  dicatat. **Bila dua bentuk menghasilkan saldo yang sama, yang dipilih adalah yang tak punya
  jalur gagal.**
  (c) **Pagar server berhenti di tempat yang bisa ia buktikan.** Produk yang ditukar wajib ada
  di slip yang ditunjuk; QTY-nya **tidak dibatasi** — berapa banyak barang tertagih yang masih
  berdiri di rak hanya diketahui orang yang berdiri di depannya, dan server tak punya satu pun
  sumber untuk membandingkannya. Pagar yang menebak akan menolak kiriman yang benar.
  (d) **Fotonya WAJIB**, satu-satunya di rantai kunjungan selain FOC berisi barang (400
  `SWAP_PHOTO_REQUIRED`, kode SENDIRI — pesan tentang FOC di layar Tukar barang membuat sales
  mencari bagian yang tak ada di sana). Sebabnya: swap tak menggerakkan uang sama sekali, jadi
  tak ada satu pun angka yang bisa membantahnya kelak.
  (e) **Ia menunjuk SLIP, bukan tagihan** (`quotation_id`, mencabut `invoice_id`): yang ditukar
  adalah BARANG, dan quotation adalah dokumen barangnya — menunjuk invoice membuat swap atas
  slip konsinyasi yang belum menagih mustahil dicatat. Slip yang SUDAH ditutup diterima, dan
  itu bentuk yang paling lazim.
- **Pembatalan kunjungan = acuan aksi yang MEMBALIK dokumen** (1 Sep 2026, UC-S-08, §7.4;
  melunasi TECH_DEBT T-2 seluruhnya — sisi tulis `snack-sales` tak punya endpoint tertinggal
  lagi). Enam hal yang layak ditiru pembalikan berikutnya. (a) **Dibalik dalam urutan MUNDUR
  menurut waktu kejadian** — FOC, slip, swap, lalu balance. Bukan selera: slip MENGISI rak
  outlet sedangkan balance MENARIK barang dari rak ke van, jadi membalik slip lebih dulu
  menagih saldo rak yang justru baru akan dikembalikan pembalikan balance sesudahnya.
  (b) **Dokumennya DITANDAI batal, tidak dihapus** (`canceled_at` + `cancel_reason` di FOC,
  swap, dan baris balance; `VOID` di slip & tagihan). Gerakan stok pembaliknya menunjuk
  kejadian yang harus tetap bisa dibaca, dan riwayat yang barisnya lenyap membuat opname
  menemukan selisih tanpa dokumen yang menjelaskannya — nomor dokumennya pun tetap terpakai,
  sebab mendaur ulang nomor yang pernah dibacakan ke pemilik toko lebih buruk daripada satu
  nomor yang berakhir sebagai dokumen batal. (c) **Gerakan pembalik punya `refType` SENDIRI**
  (`ACTIVITY_CANCEL`, `refId` = id KUNJUNGAN), bukan meminjam ref dokumen asalnya dengan arah
  dibalik: sepasang `QUOTATION` yang berlawanan arah terlihat persis seperti dua pengiriman
  biasa di layar Mutasi, dan gudang harus memeriksa waktunya satu per satu untuk menyadari
  yang kedua adalah pembatalan. (d) **Yang MENOLAK dipilih atas yang MEMAKSA** — pembalikan
  yang menabrak saldo yang sudah ditarik gerakan lain dibalas 422 `ACTIVITY_CANCEL_STOCK_MOVED`
  dan seluruh transaksi batal, sengaja BUKAN diposting `ADJUSTMENT` seperti `CargoServiceImpl.
  pickup`. Bedanya menentukan: di cargo, menolak berarti sales tak bisa mencatat apa yang
  benar-benar terjadi; di sini memaksa berarti mencatat barang yang fisiknya TIDAK kembali ke
  rak outlet — dan yang menghitung rak itu sales pada balance berikutnya, yang lalu
  menyimpulkan tokonya kehilangan barang. Pesannya menyebut NAMA produk penghalangnya, sebab
  `STOCK_INSUFFICIENT` apa adanya terbaca terbalik pada aksi yang mengembalikan barang; karena
  itu pembalikannya memakai `stockClient.move` satu per satu, satu-satunya jalur sales yang
  menyimpang dari `moveAll` — atomisitasnya sudah dijamin `@Transactional`, dan yang dibutuhkan
  justru mengetahui perintah MANA yang ditolak. (e) **Fakta yang akan dibutuhkan pembalikan
  disimpan SEBELUM ia hilang**: `invoices.activity_id` lahir bersama fitur ini karena sesudah
  balance, slip konsinyasi dan slip direct sale sama-sama `SUCCESS` ber-`is_returned` — "siapa
  yang menerbitkan tagihan ini" lenyap, dan tanpa kolomnya pembatalan hanya bisa MENEBAK
  tagihan mana yang di-`VOID`. (f) **Dokumen batal berhenti ikut `/sync/pull`, kunjungannya
  tidak**: muatan sinkron adalah potret PENUH trip berjalan sehingga dokumennya hilang sendiri
  dari perangkat, sementara kunjungan tetap dikirim ber-`CANCELED` — sales harus melihat
  kunjungan yang batal, bukan kunjungan yang dokumennya raib tanpa keterangan.
  Di mobile ia **ONLINE-ONLY** (boleh-tidaknya bergantung pada keadaan server, jadi pembatalan
  yang diantrekan bisa ditolak berjam-jam setelah sales menyangka kunjungannya batal),
  berdiri di **hub outlet** (yang dibatalkan kunjungannya, bukan langkah tempat sales berhenti),
  dan **DITAHAN selama kunjungan itu masih punya entri antrean** — entri yang menyusul akan
  menempel pada kunjungan `CANCELED` lalu ditolak, dan berdiri di tab Sinkron sebagai entri
  macet yang sales tak bisa jelaskan.
- **Penjualan WALK-IN = rantai yang SAMA, bukan rantai kedua** (26 Agu 2026, UC-S-15). Ia
  KUNJUNGAN ber-`kind = WALK_IN` yang kebetulan tak beroutlet, dan `POST /walk-in-sales` yang
  dijanjikan §10.1 **DICABUT** — beserta izin `walk_in_sale:create` dan field `context` pada
  `POST /checkout`. **Alasannya yang paling layak diwariskan: rantai kedua yang MIRIP akan
  menyimpang dari yang pertama tepat pada aturan yang paling jarang disentuh** — alokasi FIFO,
  pewarisan `createdTz`, penolakan harga, id dari klien — dan yang menyimpang di sana adalah
  UANG. Yang hilang cuma satu ketukan. Lima hal yang layak ditiru bentuk-kedua berikutnya.
  (a) **Pembedanya field EKSPLISIT (`kind`), disilang-validasi dengan `outletId`** — bukan
  disimpulkan dari "`outletId` kosong": parameter URL yang tertinggal adalah kegagalan yang
  memang terjadi, dan yang disimpulkan darinya adalah dokumen SAH untuk kejadian yang salah,
  lenyap dari `COUNT(DISTINCT outlet_id)` tanpa satu pun layar terlihat rusak. (b) **Yang
  menentukan bentuk dokumen adalah KUNJUNGANNYA, bukan klaim di body** — server membaca
  `activity.kind`, sehingga slip/kuitansi/checkout tak bisa mengaku jenis yang berbeda dari
  induknya. (c) **Langkah yang tak punya pekerjaan HILANG dari rantai, bukan dipajang mati**:
  Balance stock & Swap absen di walk-in sebab tak ada rak siapa pun untuk dihitung. (d)
  **Aturan uang ditegakkan DUA kali di titik yang berbeda** — "wajib lunas" dijaga pada
  KUITANSI (tak boleh mencicil) dan pada PENUTUPAN (tak boleh ditutup selagi bersisa); yang
  pertama saja meloloskan penjualan yang tak pernah dibayar sama sekali. (e) **Dokumen yang
  tak beroutlet dicari lewat RANTAI, bukan lewat "yang outletnya kosong"**: tagihan walk-in
  ditemukan `activity → slip → tagihan` (`quotations.invoice_id`), sebab menyaring "tagihan
  tanpa outlet" akan menggabungkan dua penjualan van yang terbuka bersamaan — dan uang yang
  diterima untuk satu penjualan menutup penjualan yang lain.
- **Foto bukti punya SALINAN LOKAL, dan alamatnya lewat `shared/lib/photo-source.ts`**
  (24 Agu 2026, §17.3). Bukti tersimpan di server sebagai URL, dan tanpa jaringan `<Image>`
  yang menunjuknya gagal DIAM-DIAM — kotak kosong tanpa keterangan, justru pada sales yang
  sedang offline menjawab sanggahan pemilik toko. Karena itu: berkas yang sudah terunggah
  **dipertahankan** (bukan dibuang), yang belum punya salinan **diunduh di LATAR sesudah
  sinkron** (sinkron tak menunggunya), dan salinan yang tak lagi ditunjuk dokumen mana pun
  **disapu** — muatan `/sync/pull` adalah potret PENUH trip berjalan, jadi foto trip lama
  hilang sendiri tanpa ambang umur maupun ukuran. Nama berkas salinannya **diturunkan dari
  URL** (`{uuid}.{ext}` di ujung key §17.2), bukan disimpan sebagai peta di database: peta itu
  akan jadi sumber kebenaran KEDUA yang bisa menyimpang dari isi direktori. Layar yang
  menampilkan foto WAJIB memakai `photoSource()`; yang belum tersalin diberi penanda, sebab
  kotak kosong yang diam terbaca sebagai bukti yang HILANG.
- **Layar draf ber-BARIS mobile (`features/titip`) — empat aturan tambahan** (21 Agu 2026).
  (a) **Baris draf baru MEWARISI setelan baris terakhir**, bukan selalu lahir `GOOD`: campuran
  memang sah, tapi penitipan yang lazim seragam, dan baku `GOOD` menuntut satu ketukan
  tambahan per kardus untuk memilih hal yang persis sama dengan kardus sebelumnya. Pewarisan
  itu **DIKATAKAN di keterangan draf** — perilaku yang tak disebut hanya bisa disimpulkan, dan
  simpulan termudah dari kemasan kedua yang lahir "Rusak" adalah bahwa pilihannya tidak
  tersimpan per baris, persis kebalikan dari yang terjadi. (b) **Kendali massal muncul hanya
  sejak baris KEDUA** — di atas satu baris ia cuma mengulang pemilih yang berdiri tepat di
  bawahnya. (c) **Aksi yang membuang ketikan lewat `ConfirmDialog`; yang hanya menimpa setelan
  tidak** — "Kosongkan draf" membuang jumlah dan label yang sudah diketik, sedangkan menyetel
  kondisi semua baris bisa dikembalikan satu ketukan. (d) **Daftar riwayat DIBATASI** (5 kartu
  terbaru) dan judul bagiannya menyebut **berapa yang disembunyikan** — daftar yang terpotong
  diam-diam terbaca sebagai riwayat yang hilang. Blok baris yang sudah habis di kartu aktif
  dilipat dan TERTUTUP secara baku: yang dicari sales adalah yang masih bisa diambil.
- **Pesan penolakan skema WAJIB lewat `core/validation.ts`** (21 Agu 2026). Sebelumnya kelima
  usecase melempar `parsed.error.issues[0]?.message` apa adanya, sehingga layar Titipan
  memajang **"Too small: expected string to have >=1 characters"** kepada sales — `issue.path`
  (`["titipPlace","name"]`) tersedia tapi dibuang. `pesanValidasi(issues, label, fallback)`
  menerjemahkannya jadi "Nama tempat belum diisi." Tiga hal yang membuatnya benar: ia
  **tidak mengimpor zod** (bentuk issue-nya struktural, jadi `core/` tak terkunci ke versi
  zod); **indeks larik dibuang dari kunci peta** dan tidak disebut di kalimat hasil, sebab
  payload sudah disaring layar (baris nol tak ikut terkirim) sehingga indeks payload BUKAN
  indeks yang dilihat pengguna; dan ia mencari **issue pertama yang path-nya DIKENALI**, bukan
  `issues[0]`, sebab satu payload cacat kerap melahirkan beberapa issue dan menyerah ke
  fallback hanya karena yang teratas kebetulan field internal (`tripId`, `createdTz`) membuang
  keterangan yang sudah dipegang.
  **Layar tetap memasang pagarnya sendiri lebih dulu** — skema adalah jaring terakhir, bukan
  yang pertama; pola "tombol tetap hidup, sebabnya dikatakan" (bukan tombol mati tanpa sebab)
  sudah dipakai layar Titipan untuk nama tempat dan baris berjumlah nol.
- **`createdTz` diambil dari `ClockPort.timeZone()`**, bukan `Intl` di dalam layar: ia zona
  PERANGKAT saat mutasi dicatat, dan usecase yang membacanya harus bisa diuji tanpa bergantung
  pada zona mesin yang menjalankan test (CI berjalan UTC).
- **Cache SQLite: edit `db/migrations/0000_init.sql` LANGSUNG**, jangan menumpuk `0001_*` —
  aturan yang sama dengan V003 di backend. Perangkat pengembangan direset lewat
  `EXPO_PUBLIC_RESET_DB=1`. `drizzle-kit generate` menghasilkan CREATE penuh (tak ada snapshot
  0000 saat berkas itu ditulis), jadi keluarannya tidak bisa dipakai apa adanya.
- `services/http` tak impor `features` — auth mendaftarkan callback via `setAuthCallbacks()`.
- Screen tak akses DB/HTTP langsung → lewat hooks → dao (baca) / services (mutasi online) / sync outbox.
- **Tipe tabel (`ProductRow` dkk) DILARANG keluar dari `db/`.** Terjemahan di
  `db/mappers/*.mapper.ts` (murni; mapper BARU tak perlu ber-test) untuk SETIAP entity —
  yang wajib adalah keberadaan mapper-nya, bukan test-nya. Bukan inline di DAO; DAO
  mengembalikan tipe domain `@anekasnack/types` (outbox: `OutboxEntry` dari `core/types`).
  `*Query()` (untuk `useLiveQuery`) satu-satunya yang berbentuk row → hook WAJIB `toDomain()` dan
  **menganotasi return type eksplisit** (inferensi bisa membocorkan bentuk tabel tanpa impor terlarang).
  Impor DAO WAJIB lewat barrel `@/src/db/dao` (deep-import ke `*.dao` diblokir lint — jalur itulah
  yang dulu dipakai `export type { InvoiceRow }` untuk menembus larangan `db/schema`).
- DAO punya 3 bentuk: `*Query()` (row, belum dieksekusi) · `toDomain()` · `list*()` (domain).
- **Port core diisi ADAPTER, bukan DAO mentah** (`adapters/outbox.ts`) — kecocokan bentuk yang
  kebetulan bukan kontrak. Aturan adapter-nya TETAP; test-nya tidak lagi wajib untuk adapter
  baru (`adapters/sync-cache.test.ts` adalah contoh yang sudah ada, bukan syarat).
- Semua di atas **ditegakkan `apps/mobile/eslint.config.js`** (`import/no-restricted-paths` +
  `no-restricted-imports`) — bukan sekadar konvensi.

## Klaster MOCK — checklist HAPUS saat BE siap (isi env)
Daftarnya **BEKU** sejak 13 Agu 2026 — tidak bertambah (fitur baru langsung ke backend),
hanya menyusut. Lihat [docs/FE-MOCK-CHECKLIST.md](docs/FE-MOCK-CHECKLIST.md). Ringkas:
- Web: `src/app/api/**`, `src/server/mock-store.ts` (satu-satunya state mock, hardcode password seed di sini).
- Mobile: `features/auth/api/auth.mock.ts`, `bootstrap/seed.ts`, blok `if (env.useMock)` di
  `sync/engine.ts` **dan** di setiap fungsi `features/trip/api/index.ts`.
- LAYER PERMANEN (tetap): `server-client.ts`, `views.ts`, `actions.ts`, guard/session, `services/http`,
  `sync/engine.ts` (mesinnya), dao, `packages/*`.

## Gate kualitas (sebelum selesai)
**FE:** `pnpm lint && pnpm typecheck && pnpm test` hijau (hitungan detik).
**BE:** `mvn install -DskipTests` — **`mvn test` TIDAK dijalankan** sejak 13 Agu 2026
(Testcontainers terlalu lambat menjelang deadline; CI tetap menjalankannya).
TDD wajib `packages/calc` & `packages/contracts` (golden fixtures) — **hanya kedua paket itu**;
fitur baru FE dan BE tidak menulis test. Lihat "Fitur baru: langsung ke backend nyata, tanpa
mock, tanpa test". Format Rupiah/tanggal WIB hanya via `@anekasnack/format`.

## Catatan Windows/pnpm
`verifyDepsBeforeRun: false` (pnpm-workspace.yaml) mematikan auto-install sebelum `pnpm <script>` —
menghindari EPERM rename lockfile (file-watcher/AV). Jalankan task: `pnpm <task>` atau
`./node_modules/.bin/turbo run <task>`.
