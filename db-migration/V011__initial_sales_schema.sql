-- =====================================================================
-- V011__initial_sales_schema.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Skema `sales` — Penjualan lapangan: kunjungan, quotation, invoice, receipt, refund, FOC.
-- =====================================================================

-- cargo_titip_balances DIHAPUS (amandemen 19 Jul) → digantikan stock_titips(+items) generik (lihat bawah).

-- =====================================================================
-- §3.6 Activity
-- =====================================================================

CREATE TABLE sales.activities (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id         UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
    -- Nullable sejak 12 Agu 2026: WALK_IN tidak punya outlet (pembeli perorangan di
    -- depan van). Dipasangkan dengan `kind` lewat CHECK di bawah — pola yang sama
    -- dengan `is_walk_in`/`outlet_id` di quotations, invoices, dan foc_transactions.
    outlet_id       UUID /* -> master.outlets (FK lintas modul dilepas) */,
    -- Walk-in kini JUGA sebuah activity, supaya owner punya satu lini masa per trip
    -- alih-alih dua tempat terpisah. Efek sampingnya menyederhanakan pembatalan:
    -- cancel activity mengurus walk-in juga, jadi tak perlu endpoint void walk-in
    -- tersendiri (DB_SCHEMA §3.12.7.1 & §3.12.7.4a).
    kind            VARCHAR(20) NOT NULL DEFAULT 'OUTLET_VISIT'
                    CHECK (kind IN ('OUTLET_VISIT', 'WALK_IN')),
    -- HASIL kunjungan, dipilih sales saat check-in — ortogonal terhadap `kind`.
    -- Dulu "outlet tutup" direkam dengan check-in lalu cancel, dan itu keliru: outlet
    -- tutup adalah hasil kunjungan yang SAH dan benar-benar terjadi, sedangkan CANCELED
    -- bermakna "catatan ini keliru, tiadakan". Menyatukan keduanya membuat CANCELED
    -- memikul dua arti sekaligus, dan kunjungan yang sungguh dilakukan hilang dari
    -- analitik owner.
    --
    -- CLOSED → activity langsung COMPLETED (tak ada yang perlu di-checkout) dan TIDAK
    -- boleh punya transaksi apa pun.
    --
    -- Satu outlet BOLEH punya beberapa activity dalam satu trip: tutup saat jalan pergi
    -- lalu buka saat jalan pulang menghasilkan dua baris — CLOSED lalu NORMAL — dan
    -- itulah gambaran yang benar tentang hari itu (FR-ACT-04). Akibatnya, "berapa outlet
    -- dikunjungi" WAJIB dihitung sebagai COUNT(DISTINCT outlet_id) yang punya minimal
    -- satu activity NORMAL+COMPLETED, bukan COUNT(*) baris activity.
    service_type    VARCHAR(20) NOT NULL DEFAULT 'NORMAL'
                    CHECK (service_type IN ('NORMAL', 'CLOSED')),
    check_in_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    check_in_lat    DECIMAL(10, 7),
    check_in_lng    DECIMAL(10, 7),
    completed_at    TIMESTAMP,
    canceled_at     TIMESTAMP,
    cancel_reason   TEXT,
    status          VARCHAR(20) NOT NULL DEFAULT 'STARTED'
                    CHECK (status IN ('STARTED', 'COMPLETED', 'CANCELED')),  -- IN_PROGRESS dibuang (19 Jul)
    notes           TEXT,
    sales_user_id   UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona (id IANA, mis. 'Asia/Makassar') tempat baris ini DIBUAT — dikirim klien,
    -- bukan diturunkan dari provinsi outlet. Menurunkannya dari outlet MUSTAHIL di
    -- sini: walk-in tidak punya outlet sama sekali (CHECK di bawah).
    --
    -- Kolom waktu tetap UTC; ini semata cara menampilkan ulang momen yang sama
    -- memakai jam dinding yang dilihat sales, supaya `check_in_at` cocok dengan
    -- ingatan orangnya dan dengan struk yang dicetak perangkat yang sama. DEFAULT
    -- hanya untuk baris seed (seluruh rute saat ini Sumatra); klien yang lupa
    -- mengirim ditolak 400 VALIDATION_FAILED lewat @ValidTimeZone.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK ((kind = 'WALK_IN' AND outlet_id IS NULL)
        OR (kind = 'OUTLET_VISIT' AND outlet_id IS NOT NULL)),
    -- Pembeli perorangan di depan van tidak bisa "tutup".
    CHECK (kind = 'OUTLET_VISIT' OR service_type = 'NORMAL')
);

CREATE INDEX idx_activities_trip_status ON sales.activities(trip_id, status);
CREATE INDEX idx_activities_outlet ON sales.activities(outlet_id, check_in_at);

CREATE TABLE sales.activity_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id     UUID NOT NULL REFERENCES sales.activities(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_photos_activity ON sales.activity_photos(activity_id);

CREATE TABLE sales.activity_stock_returns (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id     UUID NOT NULL REFERENCES sales.activities(id) ON DELETE CASCADE,
    quotation_id    UUID,                                         -- referensi ke quotation yang di-balance
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty_good        INTEGER NOT NULL DEFAULT 0 CHECK (qty_good >= 0),
    qty_obbf        INTEGER NOT NULL DEFAULT 0 CHECK (qty_obbf >= 0),
    qty_spoiled     INTEGER NOT NULL DEFAULT 0 CHECK (qty_spoiled >= 0),
    notes           TEXT,
    -- Dibatalkan bersama kunjungannya (§7.4, 1 Sep 2026). Barisnya TIDAK dihapus: gerakan
    -- stok pembaliknya menunjuk kejadian yang harus tetap bisa dibaca kembali, dan riwayat
    -- yang barisnya lenyap membuat opname menemukan selisih tanpa dokumen yang menjelaskannya.
    canceled_at     TIMESTAMP,
    cancel_reason   TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    -- Keduanya terisi bersama atau tidak sama sekali — pola yang sama dengan `receipts`.
    CHECK ((canceled_at IS NULL) = (cancel_reason IS NULL))
    -- CHECK jumlah-harus-positif DICABUT 23 Agu 2026.
    --
    -- Service menulis SATU baris untuk setiap produk di slip, termasuk produk yang laku
    -- HABIS — barisnya 0/0/0. Constraint lama menolaknya, sehingga setiap balance yang punya
    -- minimal satu produk terjual habis gagal seluruhnya: kasus paling lazim di lapangan,
    -- dan kegagalannya muncul sebagai constraint violation yang tak menyebut sebabnya.
    --
    -- Baris nol memang HARUS ada. Ia PERNYATAAN bahwa produk itu sudah dihitung dan ternyata
    -- habis — berbeda dari produk yang tak pernah dihitung, dan pembedaan itulah yang
    -- menopang aturan "yang tak dihitung ditagihkan penuh". Tanpa barisnya, keduanya terbaca
    -- sama persis saat dokumennya dibaca kembali.
    --
    -- Yang TETAP dijaga: ketiga qty masing-masing >= 0 (di atas).
);

CREATE INDEX idx_activity_stock_returns_activity ON sales.activity_stock_returns(activity_id);
CREATE INDEX idx_activity_stock_returns_quotation ON sales.activity_stock_returns(quotation_id);

-- Foto bukti perhitungan sisa titipan (24 Agu 2026) — OPSIONAL.
--
-- Kuncinya BERPASANGAN (`activity_id`, `quotation_id`), bukan satu id dokumen, dan itu
-- konsekuensi langsung dari bentuk tabel di atasnya: balance stock tidak punya baris
-- dokumen sendiri. Satu balance adalah SEKUMPULAN baris `activity_stock_returns` yang
-- dikelompokkan per (kunjungan, slip) — lihat `BalanceStockDocumentRow`. Menggantungkan
-- foto pada salah satu baris produknya akan membuat foto rak menempel pada satu produk
-- yang kebetulan terdaftar pertama, dan foto itu ikut hilang bila produknya kelak
-- dikeluarkan dari perhitungan.
--
-- Tanpa FK ke `quotations`: kolom `quotation_id` di tabel induknya pun tanpa constraint
-- (baris balance boleh ada tanpa slip yang masih tercatat), dan foto tidak boleh punya
-- syarat yang lebih ketat daripada dokumen yang difotonya.
CREATE TABLE sales.balance_stock_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    activity_id     UUID NOT NULL REFERENCES sales.activities(id) ON DELETE CASCADE,
    quotation_id    UUID,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_balance_stock_photos_doc
    ON sales.balance_stock_photos(activity_id, quotation_id);

-- =====================================================================
-- §3.7 Sales: Quotation, Invoice, Receipt
-- =====================================================================

CREATE TABLE sales.quotations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- SI-MMyy-NNNNNN
    activity_id     UUID REFERENCES sales.activities(id),               -- nullable jika walk-in
    outlet_id       UUID /* -> master.outlets (FK lintas modul dilepas) */,                  -- nullable jika walk-in (anonim)
    trip_id         UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
    -- POTRET pembeli saat dokumen terbit — bukan hanya untuk walk-in (diperluas
    -- 22 Agu 2026). Dua peran yang berbeda tergantung `is_walk_in`:
    --   walk-in  : SATU-SATUNYA identitas yang dipunyai dokumen (outlet_id NULL).
    --   outlet   : salinan nama & nomor toko PADA SAAT transaksi. Ia sengaja beku —
    --              dokumen lama tetap menyebut toko yang benar-benar bertransaksi
    --              walau outletnya kelak berganti nama atau di-soft-delete. Yang
    --              BERLAKU SEKARANG tetap master.outlets; layar yang ingin nama
    --              terkini membacanya lewat OutletClient, bukan dari sini.
    --
    -- VARCHAR(200) menyamai master.outlets.name (diperlebar dari 120 pada tanggal
    -- yang sama): outlet bernama panjang akan membuat penyisipan GAGAL di database,
    -- yaitu 500 tanpa keterangan, bukan penolakan yang bisa dijelaskan.
    customer_name   VARCHAR(200),
    customer_phone  VARCHAR(20),
    is_walk_in      BOOLEAN NOT NULL DEFAULT FALSE,
    -- 'VOID' ditambahkan 21 Agu 2026 (J13). §7.4 sudah menjanjikannya sejak lama — cancel
    -- activity mem-void quotation yang menempel padanya — sementara CHECK ini hanya
    -- mengenal dua nilai, sehingga janji itu mustahil ditepati: pembatalannya akan gagal
    -- di DDL, bukan di service.
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'SUCCESS', 'VOID')),
    -- TRUE = sudah pernah di-balance. Satu outlet hanya boleh punya SATU quotation
    -- ber-FALSE pada satu waktu (J10, ditegakkan service): itulah yang membuat menu
    -- Balance stock punya jawaban tunggal dan bisa benar-benar hilang saat tak ada
    -- pekerjaan.
    is_returned     BOOLEAN NOT NULL DEFAULT FALSE,
    subtotal        BIGINT NOT NULL DEFAULT 0,
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di activities).
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    -- Kapan & oleh siapa dokumen ini di-VOID (ditambahkan 5 Sep 2026 bersama aging as-of,
    -- UC-O-26). Sebelumnya hanya `status` yang menandainya, sehingga KAPAN sebuah tagihan
    -- dibatalkan tak tersimpan di mana pun — `updated_at` bergerak untuk perubahan apa saja.
    -- Akibatnya laporan umur piutang PADA TANGGAL LAMPAU harus membuang seluruh dokumen yang
    -- kini VOID, termasuk yang saat itu masih terutang: piutang yang benar-benar ada pada
    -- Agustus lenyap dari laporan Agustus hanya karena dibatalkan Oktober.
    --
    -- Nama kolomnya mengikuti kosakata statusnya (VOID → `voided_*`), sejajar
    -- `sales.receipts`, bukan `canceled_*` seperti swaps/focs yang statusnya memang
    -- "canceled". CHECK di bawah membuat VOID tanpa jejak waktu MUSTAHIL — tanpa itu kolom
    -- ini akan kosong tepat pada baris yang membuatnya dibutuhkan.
    voided_at       TIMESTAMP,
    voided_by_user_id UUID /* -> auth.users (FK lintas modul dilepas) */,
    void_reason     TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT quotations_walk_in_or_outlet
        CHECK ((is_walk_in = TRUE AND outlet_id IS NULL) OR (is_walk_in = FALSE AND outlet_id IS NOT NULL)),
    CONSTRAINT quotations_void_is_dated
        CHECK (status <> 'VOID' OR (voided_at IS NOT NULL AND voided_by_user_id IS NOT NULL))
);

CREATE INDEX idx_quotations_outlet_status ON sales.quotations(outlet_id, status);
CREATE INDEX idx_quotations_trip ON sales.quotations(trip_id);
CREATE INDEX idx_quotations_activity ON sales.quotations(activity_id);

CREATE TABLE sales.quotation_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id    UUID NOT NULL REFERENCES sales.quotations(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0),
    unit_price      BIGINT NOT NULL CHECK (unit_price >= 0),     -- snapshot
    subtotal        BIGINT GENERATED ALWAYS AS (qty * unit_price) STORED,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quotation_items_quotation ON sales.quotation_items(quotation_id);

-- Foto bukti barang yang diserahkan lewat slip (24 Agu 2026) — OPSIONAL.
--
-- OPSIONAL dengan sengaja, berbeda dari foto FOC yang wajib: slip adalah dokumen yang
-- SAH tanpa foto, dan menahannya berarti barang yang benar-benar diserahkan tidak
-- tercatat sama sekali hanya karena kamera perangkat bermasalah.
CREATE TABLE sales.quotation_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id    UUID NOT NULL REFERENCES sales.quotations(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quotation_photos_quotation ON sales.quotation_photos(quotation_id);

CREATE TABLE sales.invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- IN-MMyy-NNNNNN
    quotation_id    UUID NOT NULL UNIQUE REFERENCES sales.quotations(id),
    -- Kunjungan yang MENERBITKAN tagihan ini — belum tentu kunjungan pemilik slipnya.
    --
    -- Ditambahkan 1 Sep 2026 untuk §7.4 (UC-S-08). Slip konsinyasi terbit di kunjungan A lalu
    -- ditagih saat di-balance di kunjungan B, dan sesudah itu `quotations.status` kedua jenis
    -- slip sama-sama `SUCCESS` dengan `is_returned = true`. Fakta "siapa yang menerbitkan
    -- tagihan ini" karena itu HILANG, dan pembatalan kunjungan B tak punya cara membedakan
    -- tagihan yang lahir dari balance-nya sendiri (harus di-VOID) dari tagihan direct sale
    -- yang sudah berdiri sejak slipnya dibuat di kunjungan A (tak boleh disentuh). Menebaknya
    -- dari `issued_at` berarti menebak tagihan mana yang dibatalkan.
    --
    -- Nullable: tagihan boleh lahir di luar kunjungan mana pun.
    activity_id     UUID REFERENCES sales.activities(id),
    outlet_id       UUID /* -> master.outlets (FK lintas modul dilepas) */,                  -- nullable jika walk-in
    trip_id         UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
    total_amount    BIGINT NOT NULL CHECK (total_amount >= 0),
    paid_amount     BIGINT NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    status          VARCHAR(20) NOT NULL DEFAULT 'UNPAID'
                    CHECK (status IN ('UNPAID', 'PARTIAL', 'PAID', 'VOID')),
    issued_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    due_date        DATE,                                         -- jatuh tempo (NULL = cash/walk-in)
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di activities) — menerangkan `issued_at` juga,
    -- yang dipajang di layar owner dan tercetak di struk pelanggan.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    -- Kapan & oleh siapa dokumen ini di-VOID (ditambahkan 5 Sep 2026 bersama aging as-of,
    -- UC-O-26). Sebelumnya hanya `status` yang menandainya, sehingga KAPAN sebuah tagihan
    -- dibatalkan tak tersimpan di mana pun — `updated_at` bergerak untuk perubahan apa saja.
    -- Akibatnya laporan umur piutang PADA TANGGAL LAMPAU harus membuang seluruh dokumen yang
    -- kini VOID, termasuk yang saat itu masih terutang: piutang yang benar-benar ada pada
    -- Agustus lenyap dari laporan Agustus hanya karena dibatalkan Oktober.
    --
    -- Nama kolomnya mengikuti kosakata statusnya (VOID → `voided_*`), sejajar
    -- `sales.receipts`, bukan `canceled_*` seperti swaps/focs yang statusnya memang
    -- "canceled". CHECK di bawah membuat VOID tanpa jejak waktu MUSTAHIL — tanpa itu kolom
    -- ini akan kosong tepat pada baris yang membuatnya dibutuhkan.
    voided_at       TIMESTAMP,
    voided_by_user_id UUID /* -> auth.users (FK lintas modul dilepas) */,
    void_reason     TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK (paid_amount <= total_amount),
    CONSTRAINT invoices_void_is_dated
        CHECK (status <> 'VOID' OR (voided_at IS NOT NULL AND voided_by_user_id IS NOT NULL))
);

-- Aging PADA TANGGAL LAMPAU menyaring `voided_at`, bukan `status`.
CREATE INDEX idx_invoices_voided_at ON sales.invoices(voided_at) WHERE voided_at IS NOT NULL;

CREATE INDEX idx_invoices_activity ON sales.invoices(activity_id);
CREATE INDEX idx_invoices_outlet_status ON sales.invoices(outlet_id, status);
CREATE INDEX idx_invoices_trip ON sales.invoices(trip_id);
CREATE INDEX idx_invoices_due_date ON sales.invoices(due_date) WHERE status IN ('UNPAID', 'PARTIAL');

CREATE TABLE sales.invoice_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id      UUID NOT NULL REFERENCES sales.invoices(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0),
    unit_price      BIGINT NOT NULL CHECK (unit_price >= 0),     -- snapshot
    subtotal        BIGINT GENERATED ALWAYS AS (qty * unit_price) STORED,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoice_items_invoice ON sales.invoice_items(invoice_id);

CREATE TABLE sales.receipts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- OR-MMyy-NNNNNN
    outlet_id       UUID /* -> master.outlets (FK lintas modul dilepas) */,                  -- nullable jika walk-in
    -- Kunjungan yang menaungi penerimaan ini (J12, 24 Agu 2026). NULLABLE, dan ketiga
    -- keadaannya sah: kuitansi yang dicatat DI DALAM kunjungan mengisinya; yang dicatat
    -- lewat menu pembayaran di luar kunjungan (sales menagih piutang lama tanpa singgah
    -- resmi) tidak; dan kuitansi KANTOR (`/receipts/office`) memang tak pernah punya trip,
    -- apalagi kunjungan.
    --
    -- Dipakai layar mobile untuk memajang kembali "apa yang terjadi di kunjungan itu" —
    -- pertanyaan yang tak bisa dijawab `trip_id` saja, sebab satu trip memuat belasan
    -- kunjungan. Sengaja BUKAN kolom wajib yang diisi tebakan: kuitansi tanpa kunjungan
    -- yang mengaku milik kunjungan terdekat akan menempelkan uang ke toko yang salah.
    activity_id     UUID REFERENCES sales.activities(id),
    -- NULLABLE sejak 15 Agu 2026: NULL berarti penerimaan ini TIDAK LAHIR DARI TRIP —
    -- outlet mentransfer ke rekening owner dan owner mencatatnya di kantor
    -- (`POST /receipts/office`, API_CONTRACT §8.5a). Kolomnya dulu NOT NULL karena satu-
    -- satunya jalur uang masuk yang terbayang adalah sales menagih di lapangan; selama
    -- ~2 bulan tanpa trip, pembayaran yang benar-benar terjadi tak punya baris yang sah
    -- untuk ditempati, dan invoice-nya tak pernah berpindah ke PARTIAL/PAID.
    --
    -- Rekonsiliasi setoran trip tetap benar TANPA perubahan apa pun: `sumByTrips`
    -- menyaring `r.tripId in :tripIds`, dan baris ber-NULL tak pernah cocok dengan IN
    -- mana pun. Yang justru perlu disesuaikan adalah KPI kas — lihat `sumCashAmount`.
    trip_id         UUID /* -> trip.trips (FK lintas modul dilepas) */,
    is_walk_in      BOOLEAN NOT NULL DEFAULT FALSE,
    total_amount    BIGINT NOT NULL CHECK (total_amount > 0),
    cash_amount     BIGINT NOT NULL DEFAULT 0 CHECK (cash_amount >= 0),
    transfer_amount BIGINT NOT NULL DEFAULT 0 CHECK (transfer_amount >= 0),
    transfer_ref    VARCHAR(100),                                 -- nomor ref transfer/QRIS
    notes           TEXT,
    received_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    received_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    -- Ditambahkan 12 Agu 2026. Sebelumnya receipt sama sekali tak punya status: sekali
    -- tertulis ia permanen, sehingga receipt yang SALAH INPUT tidak punya jalan koreksi
    -- mana pun. Memakai refund sebagai gantinya keliru — ia mengarang "pelanggan bayar
    -- lalu kami kembalikan" yang tak pernah terjadi, dan mencemari laporan refund.
    --
    -- VOID bersifat LUNAK: barisnya (dan alokasinya) tidak pernah dihapus. Ini uang;
    -- jejak bahwa sebuah penerimaan pernah dicatat lalu dibatalkan justru bagian yang
    -- harus bertahan. Void = wewenang OWNER (`receipt:void`), lihat DB_SCHEMA §3.12.7.1a.
    status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'VOID')),
    voided_at       TIMESTAMP,
    voided_by_user_id UUID /* -> auth.users (FK lintas modul dilepas) */,
    void_reason     TEXT,
    -- Zona pembuatan (lihat catatan di activities) — menerangkan `received_at`, jam
    -- yang tercetak di kuitansi yang dipegang pelanggan.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK (cash_amount + transfer_amount = total_amount),
    CHECK (transfer_amount = 0 OR transfer_ref IS NOT NULL),
    -- Void tanpa alasan & tanpa pelaku tidak bisa dipertanggungjawabkan; ditegakkan di
    -- DDL, bukan hanya di service, karena inilah satu-satunya cara membatalkan uang masuk.
    CHECK (status = 'ACTIVE' OR (voided_at IS NOT NULL AND voided_by_user_id IS NOT NULL
        AND void_reason IS NOT NULL))
);

CREATE INDEX idx_receipts_outlet ON sales.receipts(outlet_id, received_at);
CREATE INDEX idx_receipts_trip ON sales.receipts(trip_id);
CREATE INDEX idx_receipts_activity ON sales.receipts(activity_id);

CREATE TABLE sales.receipt_invoice_allocations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id      UUID NOT NULL REFERENCES sales.receipts(id) ON DELETE CASCADE,
    invoice_id      UUID NOT NULL REFERENCES sales.invoices(id),
    allocated_amount BIGINT NOT NULL CHECK (allocated_amount > 0),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (receipt_id, invoice_id)
);

CREATE INDEX idx_receipt_alloc_invoice ON sales.receipt_invoice_allocations(invoice_id);

CREATE TABLE sales.receipt_evidences (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id      UUID NOT NULL REFERENCES sales.receipts(id) ON DELETE CASCADE,
    evidence_url    VARCHAR(500) NOT NULL,                       -- foto bukti transfer/QRIS
    evidence_type   VARCHAR(30) NOT NULL DEFAULT 'TRANSFER_PROOF',
    uploaded_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_receipt_evidences_receipt ON sales.receipt_evidences(receipt_id);

-- =====================================================================
-- §3.8 FOC (Free of Charge)
-- =====================================================================

CREATE TABLE sales.foc_transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- FC-MMyy-NNNNNN
    activity_id     UUID REFERENCES sales.activities(id),               -- nullable jika walk-in
    outlet_id       UUID /* -> master.outlets (FK lintas modul dilepas) */,                  -- nullable jika walk-in (anonim)
    trip_id         UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
    is_walk_in      BOOLEAN NOT NULL DEFAULT FALSE,
    recipient_name  VARCHAR(120),                                 -- untuk walk-in (opsional)
    recipient_phone VARCHAR(20),                                  -- untuk walk-in (opsional)
    reason          VARCHAR(40) NOT NULL DEFAULT 'OTHER'
                    CHECK (reason IN ('SAMPLE', 'PROMO', 'BONUS', 'COMPLAINT_COMPENSATION', 'OTHER')),
    total_value     BIGINT NOT NULL DEFAULT 0,                    -- nilai informasi (qty × unit_price), bukan revenue
    notes           TEXT,
    given_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    given_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    -- Zona pembuatan (lihat catatan di activities) — menerangkan `given_at` juga.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    -- Dibatalkan bersama kunjungannya (§7.4, 1 Sep 2026) — "barangnya diberikan dalam rangka
    -- transaksi yang ternyata tidak jadi". Nomor dokumennya TETAP terpakai: `doc_no` adalah
    -- deret berurut tanpa lompatan, dan mendaur ulang nomor yang pernah dibacakan ke pemilik
    -- toko lebih buruk daripada satu nomor yang berakhir sebagai dokumen batal.
    canceled_at     TIMESTAMP,
    cancel_reason   TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK ((canceled_at IS NULL) = (cancel_reason IS NULL)),
    CONSTRAINT foc_walk_in_or_outlet
        CHECK ((is_walk_in = TRUE AND outlet_id IS NULL) OR (is_walk_in = FALSE AND outlet_id IS NOT NULL))
);

CREATE INDEX idx_foc_transactions_activity ON sales.foc_transactions(activity_id);
CREATE INDEX idx_foc_transactions_outlet ON sales.foc_transactions(outlet_id);
CREATE INDEX idx_foc_transactions_trip ON sales.foc_transactions(trip_id, given_at);

CREATE TABLE sales.foc_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    foc_transaction_id UUID NOT NULL REFERENCES sales.foc_transactions(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0),
    unit_price      BIGINT NOT NULL CHECK (unit_price >= 0),     -- snapshot harga (untuk track nilai FOC)
    subtotal        BIGINT GENERATED ALWAYS AS (qty * unit_price) STORED,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_foc_items_foc ON sales.foc_items(foc_transaction_id);

CREATE TABLE sales.foc_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    foc_transaction_id UUID NOT NULL REFERENCES sales.foc_transactions(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL,
    caption         VARCHAR(200),
    captured_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_foc_photos_foc ON sales.foc_photos(foc_transaction_id);

-- =====================================================================
-- §3.9 Refund & Saldo Kredit Outlet — DIHAPUS 14 Agu 2026
-- =====================================================================
--
-- Empat tabel dibuang di sini: `refunds`, `refund_items`, `refund_approvals`, dan
-- `customer_credit_balances`. Alasannya satu rangkaian, bukan empat keputusan terpisah:
--
--   1. Refund DIKELUARKAN dari cakupan 12 Agu 2026 — retur penjualan langsung
--      diselesaikan lewat SWAP (tukar barang), yang tidak menyentuh uang sama sekali.
--   2. Sistem ini tidak mengenal deposit/penitipan uang dari outlet.
--   3. Satu-satunya penulis `customer_credit_balances` adalah approve refund ber-metode
--      CREDIT (FR-REFUND-02). Dengan (1) dan (2) benar, saldo kredit tak punya jalan
--      lahir — ia selamanya nol.
--
-- Dulu tabel-tabel ini dibiarkan berdiri sebagai kerangka. Yang membuatnya harus dibuang
-- bukan kebersihan melainkan ANGKA YANG SALAH: `ReceivableRepository` mengurangkan saldo
-- kredit dari piutang, sehingga sebaris data yang mustahil ada tetap sanggup memperkecil
-- piutang di layar. Skema yang menyimpan keadaan tak tercapai bukan kerangka — ia
-- undangan bagi data yang tak bisa dijelaskan.
--
-- Bila refund kelak kembali: hidupkan lagi blok ini beserta `refund:create`/`refund:approve`
-- di V003, `RefundStatus`/`RefundMethod`/`RefundDecision`, dan `ReceivableResponse`
-- (`creditBalance`, `netReceivable`).

-- =====================================================================
-- §3.10 Receivable
-- (dihitung langsung dari `sales.invoices` di ReceivableRepository — tidak ada view
--  agregat di sistem ini sejak 10 Agu 2026)
-- =====================================================================

-- Swap (tukar barang) atas barang yang SUDAH TERTAGIH — 1:1, nol uang, foto wajib.
--
-- Dua sumbernya (29 Agu 2026): retur penjualan langsung, dan KELEBIHAN retur konsinyasi —
-- barang yang di kunjungan lalu tak terlihat di rak lalu terlanjur dihitung laku, dan karena
-- itu ditolak `RETURN_EXCEEDS_QUOTATION` oleh balance stock (J16). Keduanya barang yang
-- uangnya sudah masuk, jadi jalan keluarnya menukar barang, bukan mengurangi tagihan.
--
-- `quotation_id`, BUKAN `invoice_id` (J20). Yang ditukar selalu barang dari sebuah slip, dan
-- quotation adalah dokumen BARANGNYA; invoice hanya dokumen uangnya. Menunjuk invoice akan
-- membuat swap atas slip konsinyasi yang belum menerbitkan tagihan mustahil dicatat.
--
-- Slip yang ditunjuk BOLEH yang sudah `is_returned` — swap tidak menuntut slip terbuka, dan
-- tidak menuntut balance mendahuluinya. Justru slip yang sudah ditutup yang paling lazim:
-- barang yang tertagih adalah barang yang perhitungannya sudah selesai.
CREATE TABLE sales.swaps (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quotation_id       UUID NOT NULL REFERENCES sales.quotations(id),       -- slip asal barangnya
    outlet_id          UUID NOT NULL /* -> master.outlets (FK lintas modul dilepas) */,
    trip_id            UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
    activity_id        UUID REFERENCES sales.activities(id),
    notes              TEXT,
    -- Ditambahkan 29 Agu 2026: sebelumnya swaps satu-satunya dokumen sales tanpa zona, padahal
    -- movement yang lahir darinya harus MEWARISI zona dokumennya (server berjalan UTC).
    created_tz         VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Dibatalkan bersama kunjungannya (§7.4, 1 Sep 2026).
    --
    -- Ini TIDAK membatalkan keputusan 29 Agu bahwa swap tuntas seketika dan karena itu tak
    -- punya kolom keadaan: `settled_at` dicabut karena ia menjanjikan keadaan "belum tuntas"
    -- yang tak pernah ada. Kolom ini beda jenisnya — ia tidak menerangkan kemajuan swap,
    -- melainkan mencatat bahwa KUNJUNGAN yang melahirkannya dinyatakan keliru, dan itu
    -- keadaan yang memang bisa terjadi pada dokumen apa pun.
    canceled_at        TIMESTAMP,
    cancel_reason      TEXT,
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK ((canceled_at IS NULL) = (cancel_reason IS NULL))
);

-- Keempatnya mengikuti penyaring `GET /swaps` (§11.5); tanpa indeksnya, riwayat swap sebuah
-- outlet menyisir seluruh tabel.
CREATE INDEX idx_swaps_quotation ON sales.swaps(quotation_id);
CREATE INDEX idx_swaps_outlet    ON sales.swaps(outlet_id);
CREATE INDEX idx_swaps_trip      ON sales.swaps(trip_id);
CREATE INDEX idx_swaps_activity  ON sales.swaps(activity_id);

CREATE TABLE sales.swap_items (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    swap_id            UUID NOT NULL REFERENCES sales.swaps(id) ON DELETE CASCADE,
    product_id         UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty                INTEGER NOT NULL CHECK (qty > 0),              -- 1:1 (masuk rusak = keluar GOOD)
    returned_condition VARCHAR(20) NOT NULL
                       CHECK (returned_condition IN ('GOOD', 'OBBF', 'SPOILED'))  -- kondisi barang masuk
);

CREATE TABLE sales.swap_photos (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    swap_id         UUID NOT NULL REFERENCES sales.swaps(id) ON DELETE CASCADE,
    photo_url       VARCHAR(500) NOT NULL,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── Trigger updated_at ─────────────────────────────────────────────
-- Fungsinya dibuat sekali di V001; di sini hanya pemasangannya, supaya
-- trigger sebuah tabel bisa ditemukan di berkas yang sama dengan tabelnya.

-- Activity & sales
CREATE TRIGGER set_updated_at BEFORE UPDATE ON sales.activities
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON sales.quotations
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON sales.invoices
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON sales.foc_transactions
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
