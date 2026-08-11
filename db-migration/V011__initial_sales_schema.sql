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
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK (qty_good + qty_obbf + qty_spoiled > 0)
);

CREATE INDEX idx_activity_stock_returns_activity ON sales.activity_stock_returns(activity_id);
CREATE INDEX idx_activity_stock_returns_quotation ON sales.activity_stock_returns(quotation_id);

-- =====================================================================
-- §3.7 Sales: Quotation, Invoice, Receipt
-- =====================================================================

CREATE TABLE sales.quotations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- SI-MMyy-NNNNNN
    activity_id     UUID REFERENCES sales.activities(id),               -- nullable jika walk-in
    outlet_id       UUID /* -> master.outlets (FK lintas modul dilepas) */,                  -- nullable jika walk-in (anonim)
    trip_id         UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
    customer_name   VARCHAR(120),                                 -- untuk walk-in (opsional)
    customer_phone  VARCHAR(20),                                  -- untuk walk-in (opsional)
    is_walk_in      BOOLEAN NOT NULL DEFAULT FALSE,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'SUCCESS')),
    is_returned     BOOLEAN NOT NULL DEFAULT FALSE,
    subtotal        BIGINT NOT NULL DEFAULT 0,
    notes           TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di activities).
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT quotations_walk_in_or_outlet
        CHECK ((is_walk_in = TRUE AND outlet_id IS NULL) OR (is_walk_in = FALSE AND outlet_id IS NOT NULL))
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

CREATE TABLE sales.invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- IN-MMyy-NNNNNN
    quotation_id    UUID NOT NULL UNIQUE REFERENCES sales.quotations(id),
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
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK (paid_amount <= total_amount)
);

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
    trip_id         UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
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
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW(),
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
-- §3.9 Refund
-- =====================================================================

CREATE TABLE sales.refunds (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    doc_no          VARCHAR(20) NOT NULL UNIQUE,                 -- RF-MMyy-NNNNNN
    invoice_id      UUID NOT NULL REFERENCES sales.invoices(id),
    outlet_id       UUID NOT NULL /* -> master.outlets (FK lintas modul dilepas) */,
    trip_id         UUID /* -> trip.trips (FK lintas modul dilepas) */,                    -- nullable jika refund di luar trip
    refund_method   VARCHAR(10) NOT NULL
                    CHECK (refund_method IN ('CASH', 'CREDIT')),
    total_amount    BIGINT NOT NULL CHECK (total_amount > 0),
    status          VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL'
                    CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
    reason          TEXT NOT NULL,
    requested_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    -- Zona pembuatan (lihat catatan di activities) — zona PENGAJU di lapangan, bukan
    -- zona owner yang menyetujui belakangan dari kantor.
    created_tz      VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refunds_status ON sales.refunds(status);
CREATE INDEX idx_refunds_outlet ON sales.refunds(outlet_id);

CREATE TABLE sales.refund_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_id       UUID NOT NULL REFERENCES sales.refunds(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL /* -> master.products (FK lintas modul dilepas) */,
    qty             INTEGER NOT NULL CHECK (qty > 0),
    unit_price      BIGINT NOT NULL CHECK (unit_price >= 0),
    condition       VARCHAR(20) NOT NULL DEFAULT 'SPOILED'
                    CHECK (condition IN ('GOOD', 'OBBF', 'SPOILED')),
    subtotal        BIGINT GENERATED ALWAYS AS (qty * unit_price) STORED
);

CREATE TABLE sales.refund_approvals (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_id       UUID NOT NULL UNIQUE REFERENCES sales.refunds(id),
    decision        VARCHAR(10) NOT NULL
                    CHECK (decision IN ('APPROVED', 'REJECTED')),
    decided_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    decided_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    notes           TEXT,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- §3.10 Receivable & Customer Credit
-- (view `receivables` dibuat terpisah di V004__create_receivables_view.sql)
-- =====================================================================

CREATE TABLE sales.customer_credit_balances (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id       UUID NOT NULL UNIQUE /* -> master.outlets (FK lintas modul dilepas) */,
    balance         BIGINT NOT NULL DEFAULT 0,
    last_updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Swap (tukar barang) atas retur direct-sale yang sudah dibayar — 1:1, nol uang, foto wajib.
CREATE TABLE sales.swaps (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id         UUID NOT NULL REFERENCES sales.invoices(id),         -- invoice direct-sale asal
    outlet_id          UUID NOT NULL /* -> master.outlets (FK lintas modul dilepas) */,
    trip_id            UUID NOT NULL /* -> trip.trips (FK lintas modul dilepas) */,
    activity_id        UUID REFERENCES sales.activities(id),
    notes              TEXT,
    created_by_user_id UUID NOT NULL /* -> auth.users (FK lintas modul dilepas) */,
    created_at         TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_swaps_invoice ON sales.swaps(invoice_id);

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
CREATE TRIGGER set_updated_at BEFORE UPDATE ON sales.refunds
FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();
