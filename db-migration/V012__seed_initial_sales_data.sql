-- =====================================================================
-- V012__seed_initial_sales_data.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Seed schema `sales`.
-- BUTUH: seed trip (trip berjalan), master (outlet & produk), auth (sales).
-- =====================================================================

-- Kunjungan. `check_in_at` dipakai sebagai kunci alami saat menautkan foto
-- di bawah — activities tidak punya doc_no.
-- `created_tz` ditulis eksplisit di sini dan pada dua INSERT berikutnya, bukan
-- mengandalkan DEFAULT kolomnya, supaya baris seed tetap terbaca sebagai gambaran
-- utuh. 'Asia/Jakarta' bukan tebakan: seluruh outlet seed berada di Aceh (WIB).
-- `service_type` DISEBUT eksplisit, tidak mengandalkan DEFAULT 'NORMAL': ia yang
-- membedakan "dilayani" dari "didatangi tapi tutup", dan membiarkannya diisi default
-- membuat kunjungan tutup terbaca seperti kunjungan biasa.
--
-- **Koreksi 14 Agu 2026 — Kedai Uni Ros.** Baris itu dulu `CANCELED` beralasan "Toko
-- tutup", dan itu keliru dua kali. Pertama, aturan yang sudah didokumentasikan (T-2
-- koreksi (c)) menyebut outlet tutup sebagai kunjungan yang SAH: `service_type = CLOSED`
-- dengan status `COMPLETED`, sebab `CANCELED` artinya "catatan ini keliru" — bukan
-- "tokonya tutup". Kedua, ia bertentangan dengan datanya sendiri: quotation
-- SI-…-900006 senilai Rp 137.500 berstatus SUCCESS terbit di outlet & hari yang sama,
-- yakni penjualan dari kunjungan yang katanya dibatalkan.
-- TUJUH kunjungan, masing-masing mewakili SATU keadaan yang harus bisa dirender layar.
-- Bukan tujuh baris serupa: tiap keadaan punya cabang tampilan sendiri di
-- `/owner/trips/[id]/activities`, dan cabang tanpa data contoh adalah cabang yang tak
-- pernah dicoba siapa pun sebelum rilis.
--
--   20 hr  Toko Sumber Rejeki  dilayani    -> quotation -> invoice LUNAS (ada receipt)
--   12 hr  Kedai Uni Ros       TUTUP       -> tanpa dokumen
--   10 hr  Toko Berkah Jaya    dilayani    -> quotation -> invoice BELUM DIBAYAR
--    9 hr  (tanpa outlet)      WALK-IN     -> tanpa dokumen jual, tapi ada FOC bonus
--    8 hr  Toko Berkah Jaya    DIBATALKAN  -> tanpa dokumen  (salah input)
--    8 hr  Toko Berkah Jaya    DIULANG     -> quotation -> invoice BELUM DIBAYAR
--    6 hr  Kedai Minang Saiyo  dilayani    -> quotation SAJA (konsinyasi, belum invoice)
--
-- Yang ke-9 hari di-INSERT TERPISAH di bawah (bukan di VALUES ini) — alasannya ditulis
-- tepat di atas INSERT-nya: join outlet di sini INNER, dan walk-in menuntut outlet NULL.
--
-- Pasangan DIBATALKAN + DIULANG di outlet & hari yang SAMA bukan hiasan: `CANCELED`
-- artinya "catatan ini keliru" (sales salah pilih outlet saat check-in), jadi kunjungan
-- sebenarnya diulang setelahnya. Pasangan ini sekaligus satu-satunya data yang menguji
-- aturan hitung DISTINCT — dua kunjungan, satu outlet, dan "outlet dilayani" harus tetap
-- membacanya SATU. Mencacah baris akan melaporkan dua.
--
-- `hour_offset` membedakan jam check-in keduanya: tanpa itu keduanya lahir pada detik
-- yang sama dan urutan lini masa jadi bergantung pada kebetulan.
INSERT INTO sales.activities (trip_id, outlet_id, check_in_at, check_in_lat, check_in_lng,
                              completed_at, canceled_at, cancel_reason, status, service_type,
                              notes, sales_user_id, created_tz)
SELECT t.id, o.id,
       NOW() - (v.days_ago || ' days')::INTERVAL + (v.hour_offset || ' hours')::INTERVAL,
       v.lat, v.lng,
       CASE WHEN v.status = 'COMPLETED'
            THEN NOW() - (v.days_ago || ' days')::INTERVAL
                 + (v.hour_offset || ' hours')::INTERVAL + INTERVAL '40 minutes' END,
       CASE WHEN v.status = 'CANCELED'
            THEN NOW() - (v.days_ago || ' days')::INTERVAL
                 + (v.hour_offset || ' hours')::INTERVAL + INTERVAL '5 minutes' END,
       v.cancel_reason, v.status, v.service_type, v.notes, s.id, 'Asia/Jakarta'
FROM (VALUES
  ('Toko Sumber Rejeki', 20, 0, 5.5483::DECIMAL, 95.3238::DECIMAL, 'COMPLETED', 'NORMAL', NULL, 'Penjualan + tagih piutang'),
  -- Outlet TUTUP: kunjungan yang sah dan SELESAI, tanpa transaksi. `service_type =
  -- CLOSED` + `COMPLETED`, BUKAN `CANCELED` — membatalkan berarti "catatan ini keliru",
  -- bukan "tokonya tutup". Justru keadaan ini yang perlu terlihat owner: sales sudah
  -- datang, waktunya terpakai, tapi tak ada dokumen yang lahir.
  ('Kedai Uni Ros',      12, 0, 5.1801::DECIMAL, 97.1507::DECIMAL, 'COMPLETED', 'CLOSED', NULL, 'Toko tutup saat didatangi'),
  ('Toko Berkah Jaya',   10, 0, 5.1801::DECIMAL, 97.1507::DECIMAL, 'COMPLETED', 'NORMAL', NULL, 'Penjualan'),
  -- DIBATALKAN karena SALAH INPUT — sales terlanjur check-in di outlet yang bukan
  -- tujuannya. Alasannya wajib: tanpa itu owner hanya melihat kunjungan yang hilang.
  ('Toko Berkah Jaya',    8, 0, NULL,            NULL,             'CANCELED',  'NORMAL', 'Salah pilih outlet saat check-in', NULL),
  -- ...lalu DIULANG dengan benar dua jam kemudian. Inilah kunjungan yang menerbitkan
  -- dokumen; yang dibatalkan tidak menerbitkan apa pun.
  ('Toko Berkah Jaya',    8, 2, 5.1801::DECIMAL, 97.1507::DECIMAL, 'COMPLETED', 'NORMAL', NULL, 'Diulang setelah check-in yang salah dibatalkan'),
  -- KONSINYASI: barang dititipkan untuk dijual, invoice-nya baru terbit setelah balance
  -- stock di kunjungan berikutnya. Quotation TANPA invoice adalah keadaan SAH, dan layar
  -- harus membedakannya dari "belum ada dokumen sama sekali".
  ('Kedai Minang Saiyo',  6, 0, 5.5483::DECIMAL, 95.3238::DECIMAL, 'COMPLETED', 'NORMAL', NULL, 'Konsinyasi — invoice menyusul saat balance stock')
) AS v(outlet_name, days_ago, hour_offset, lat, lng, status, service_type, cancel_reason, notes)
JOIN master.outlets o ON o.name = v.outlet_name
CROSS JOIN trip.trips t
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

-- Kunjungan WALK-IN — INSERT TERPISAH, dan keterpisahan itu BUKAN kemalasan.
-- INSERT di atas menautkan outlet lewat `JOIN master.outlets o ON o.name = v.outlet_name`,
-- yakni join INNER: apa pun yang ditulis di kolom `outlet_name` akan menghasilkan sebuah
-- `o.id`, dan yang tak cocok hilang tanpa jejak alih-alih menghasilkan NULL. Walk-in
-- justru MENUNTUT `outlet_id` NULL (CHECK `kind = 'WALK_IN' AND outlet_id IS NULL`), jadi
-- ia mustahil dititipkan ke VALUES itu — satu-satunya cara memaksanya masuk adalah
-- mengubah join-nya jadi LEFT, dan itu sekaligus mematikan jaring yang membuat salah ketik
-- nama outlet pada enam baris lainnya terdeteksi.
--
-- KENAPA walk-in ikut jadi activity, bukan tabel sendiri (DB_SCHEMA §3.12.7.1 & §3.12.7.4a):
-- supaya owner punya SATU lini masa per trip, bukan dua tempat terpisah yang harus
-- digabung sendiri di kepala saat menanyakan "sales ini sepanjang hari mengerjakan apa".
-- Efek sampingnya menyederhanakan pembatalan: membatalkan walk-in cukup lewat cancel
-- activity yang sudah ada, sehingga tak perlu endpoint void walk-in tersendiri beserta
-- aturan siapa-boleh-membatalkan-apa yang harus dijaga tetap sama dengan aturan activity.
--
-- Baris inilah yang membuat cabang "Penjualan walk-in" di `/owner/trips/[id]/activities`
-- akhirnya punya data contoh. Sebelum ini cabang tersebut tak pernah bisa dicoba SIAPA PUN:
-- seluruh kunjungan seed ber-`kind = OUTLET_VISIT`, jadi kode yang merender walk-in tak
-- pernah sekali pun dieksekusi sebelum rilis — dan cabang yang tak pernah dieksekusi tak
-- bisa dibedakan dari cabang yang rusak.
--
-- `service_type` WAJIB 'NORMAL': CHECK kedua di V011 (`kind = 'OUTLET_VISIT' OR
-- service_type = 'NORMAL'`) menolak walk-in ber-`CLOSED`, sebab pembeli perorangan di depan
-- van tidak punya pintu untuk ditutup.
--
-- Selisih 15 menit (bukan 40 menit seperti kunjungan outlet) disengaja: walk-in memang
-- singkat — tak ada cek stok rak, tak ada tagih piutang. Angka durasi yang seragam akan
-- membuat rata-rata lama kunjungan terbaca seolah walk-in sama beratnya dengan
-- kunjungan outlet.
--
-- `trip_id`/`sales_user_id` diambil lewat CROSS JOIN yang sama dengan INSERT di atas —
-- seed hanya punya SATU trip (V010) dan satu sales, jadi CROSS JOIN di sini menghasilkan
-- tepat satu baris.
INSERT INTO sales.activities (trip_id, outlet_id, kind, check_in_at, check_in_lat, check_in_lng,
                              completed_at, status, service_type, notes, sales_user_id, created_tz)
SELECT t.id, NULL, 'WALK_IN',
       NOW() - INTERVAL '9 days',
       5.1801::DECIMAL, 97.1507::DECIMAL,
       NOW() - INTERVAL '9 days' + INTERVAL '15 minutes',
       'COMPLETED', 'NORMAL',
       'Penjualan walk-in di tepi jalan — pembeli perorangan menghampiri van, tanpa outlet',
       s.id, 'Asia/Jakarta'
FROM trip.trips t
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

-- Foto kunjungan. `days_ago` di sini WAJIB menunjuk kunjungan yang benar-benar ada di
-- INSERT di atas: join-nya INNER, jadi baris yang salah hari tidak menimbulkan galat —
-- ia hilang diam-diam. Tiga baris ini sempat menunjuk hari ke-5 yang tak lagi punya
-- kunjungan, dan akibatnya dua dari tiga foto tak pernah masuk tanpa satu pun peringatan.
--
-- Sebarannya disengaja: satu kunjungan BERFOTO BANYAK, satu berfoto TUNGGAL, sisanya
-- tanpa foto sama sekali. Ketiganya cabang tampilan yang berbeda di layar detail
-- kunjungan, dan cabang tanpa data contoh adalah cabang yang tak pernah dicoba.
INSERT INTO sales.activity_photos (activity_id, photo_url, caption, captured_at)
SELECT a.id, v.photo_url, v.caption, a.check_in_at + INTERVAL '10 minutes'
FROM (VALUES
  ('Toko Sumber Rejeki', 20, 'https://cdn.anekasnack.local/seed/kunjungan-1a.jpg', 'Etalase depan'),
  ('Toko Sumber Rejeki', 20, 'https://cdn.anekasnack.local/seed/kunjungan-1b.jpg', 'Stok di rak'),
  ('Toko Berkah Jaya',   10, 'https://cdn.anekasnack.local/seed/kunjungan-2.jpg',  'Serah terima barang')
) AS v(outlet_name, days_ago, photo_url, caption)
JOIN master.outlets o ON o.name = v.outlet_name
JOIN sales.activities a
  ON a.outlet_id = o.id
 AND a.check_in_at::DATE = (CURRENT_DATE - v.days_ago)
 AND a.status = 'COMPLETED';

-- Quotation: satu per invoice (invoices.quotation_id NOT NULL UNIQUE).
-- doc_no memakai bulan tanggal terbit — SI-MMyy-NNNNNN (API_CONTRACT 8.1).
--
-- **`activity_id` DISAMBUNGKAN 14 Agu 2026.** Kolomnya sudah ada sejak V011 tetapi tak
-- pernah diisi, sehingga rantai `activity → quotation → invoice` putus tepat di mata
-- rantai pertama: halaman detail kunjungan bisa membaca endpointnya dengan benar lalu
-- selalu menampilkan "tidak ada dokumen", yang tak bisa dibedakan dari layar rusak.
--
-- Disambung lewat LEFT JOIN pada (outlet, tanggal) — pasangan harinya memang sudah
-- dirancang cocok sejak awal. LEFT, bukan INNER: dua quotation tertua (45 & 50 hari)
-- sengaja TIDAK punya kunjungan pendamping, dan INNER JOIN akan menghapusnya diam-diam
-- dari seed. Keduanya mewakili keadaan yang sah — penjualan dari trip yang lebih lama,
-- yang activity-nya tak ikut di-seed.
--
-- `Kedai Uni Ros` (12 hari) ikut tidak tersambung, dan itu DISENGAJA: kunjungannya kini
-- `service_type = CLOSED` (outlet tutup), sehingga quotation yang menempel padanya akan
-- mengarang penjualan di toko yang sedang tutup.
INSERT INTO sales.quotations (doc_no, activity_id, outlet_id, trip_id, is_walk_in, status,
                              subtotal, created_by_user_id, created_at, created_tz)
SELECT 'SI-' || to_char(CURRENT_DATE - v.days_ago, 'MMYY') || '-' || v.seq,
       a.id, o.id, t.id, FALSE, v.status, v.subtotal, s.id,
       NOW() - (v.days_ago || ' days')::INTERVAL,
       'Asia/Jakarta'
FROM (VALUES
  -- DIRECT SALE (`confirmWithInvoice = true`, §8.1): quotation SUCCESS + invoice terbit
  -- bersamaan. Kelima baris pertama begitu.
  ('Toko Sumber Rejeki', 45, '900001', 310000::BIGINT, 'SUCCESS'),
  ('Toko Sumber Rejeki', 50, '900002', 300000::BIGINT, 'SUCCESS'),
  ('Toko Sumber Rejeki', 20, '900003',  66000::BIGINT, 'SUCCESS'),
  ('Toko Berkah Jaya',    8, '900004', 135000::BIGINT, 'SUCCESS'),
  ('Toko Berkah Jaya',   10, '900005',  92000::BIGINT, 'SUCCESS'),
  -- KONSINYASI (`confirmWithInvoice = false`): quotation **PENDING**, TANPA invoice.
  -- Invoice-nya baru terbit lewat balance stock di kunjungan berikutnya (UC-S-15),
  -- sebesar yang benar-benar laku — dan itu bisa terjadi di trip yang berbeda. Selama
  -- jeda itu barangnya sudah keluar dari van tetapi belum boleh ditagih.
  ('Kedai Minang Saiyo',  6, '900006', 137500::BIGINT, 'PENDING')
) AS v(outlet_name, days_ago, seq, subtotal, status)
JOIN master.outlets o ON o.name = v.outlet_name
LEFT JOIN sales.activities a
  ON a.outlet_id = o.id
 AND a.check_in_at::DATE = (CURRENT_DATE - v.days_ago)
 AND a.service_type = 'NORMAL'
 -- `status = COMPLETED` WAJIB ada di sini. Toko Berkah Jaya punya DUA kunjungan pada
 -- hari ke-8 (yang dibatalkan dan yang diulang); tanpa penyaring ini join menghasilkan
 -- dua baris untuk satu quotation, dan quotation-nya terduplikasi di seed.
 AND a.status = 'COMPLETED'
CROSS JOIN trip.trips t
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

-- ---------------------------------------------------------------------
-- Quotation PENJUALAN WALK-IN — INSERT terpisah, alasan yang sama seperti activity-nya
-- ---------------------------------------------------------------------
-- INSERT di atas menaut outlet lewat `JOIN master.outlets o ON o.name = v.outlet_name`
-- yang INNER, dan join itu tak pernah menghasilkan NULL — sedangkan
-- `quotations_walk_in_or_outlet` justru MENUNTUT `outlet_id` NULL saat `is_walk_in`.
-- Melonggarkannya jadi LEFT JOIN akan sekaligus mematikan jaring yang membuat salah ketik
-- nama outlet pada keenam baris lain terdeteksi.
--
-- **Walk-in menerbitkan TIGA dokumen sekaligus** (§10.1): quotation `SUCCESS`, invoice,
-- dan receipt — dibuat backend dalam satu transaksi, sekali klik. Tanpa ketiganya, seed
-- walk-in cuma memperagakan kunjungan yang tak menjual apa pun, padahal justru menjualnya
-- yang jadi alasan walk-in ada.
--
-- `status` SELALU `SUCCESS`, tak pernah `PENDING`: konsinyasi adalah menitipkan barang
-- pada toko yang akan menjualkannya, dan pembeli perorangan di tepi jalan tidak
-- menjualkan apa pun. Ia membawa barangnya pulang, hari itu juga.
INSERT INTO sales.quotations (doc_no, activity_id, outlet_id, trip_id, is_walk_in, status,
                              subtotal, created_by_user_id, created_at, created_tz)
SELECT 'SI-' || to_char(CURRENT_DATE - 9, 'MMYY') || '-900007',
       a.id, NULL, t.id, TRUE, 'SUCCESS', 60500, s.id,
       NOW() - INTERVAL '9 days',
       'Asia/Jakarta'
FROM sales.activities a
CROSS JOIN trip.trips t
CROSS JOIN auth.users s
WHERE a.kind = 'WALK_IN'
  AND s.email = 'sales@anekasnack.com';

INSERT INTO sales.quotation_items (quotation_id, product_id, qty, unit_price)
SELECT q.id, p.id, v.qty, v.unit_price
FROM (VALUES
  ('900001', 'KSB-100G', 20, 11000::BIGINT),
  ('900001', 'KKL-100G', 10,  9000::BIGINT),
  ('900002', 'RDK-100G', 12, 25000::BIGINT),
  ('900003', 'KSB-100G',  6, 11000::BIGINT),
  ('900004', 'KKL-100G', 15,  9000::BIGINT),
  ('900005', 'KKL-100G',  8, 11500::BIGINT),
  ('900006', 'RDK-100G',  5, 27500::BIGINT),
  -- Walk-in: dua produk, jumlah kecil — pembeli perorangan, bukan kulakan toko.
  -- 3 × 11.000 + 1 × 27.500 = 60.500, dan angka itu harus cocok dengan `subtotal`
  -- quotation-nya, `total_amount` invoice-nya, DAN `total_amount` kuitansinya. Empat
  -- tempat, satu angka: seed tidak lewat service, jadi tak ada yang menghitungkannya.
  ('900007', 'KSB-100G',  3, 11000::BIGINT),
  ('900007', 'RDK-100G',  1, 27500::BIGINT)
) AS v(seq, sku, qty, unit_price)
JOIN sales.quotations q ON q.doc_no LIKE 'SI-%-' || v.seq
JOIN master.products p ON p.sku = v.sku;

-- Invoice. `total_amount` = subtotal quotation-nya; `paid_amount` menentukan status.
INSERT INTO sales.invoices (doc_no, quotation_id, outlet_id, trip_id, total_amount,
                            paid_amount, status, issued_at, due_date, created_by_user_id,
                            created_tz)
SELECT 'IN-' || to_char(CURRENT_DATE - v.days_ago, 'MMYY') || '-' || v.seq,
       q.id, q.outlet_id, q.trip_id, v.total, v.paid, v.status,
       NOW() - (v.days_ago || ' days')::INTERVAL,
       CURRENT_DATE - v.days_ago + v.term_days,
       s.id,
       'Asia/Jakarta'
--
-- `days_ago` tiap invoice SAMA PERSIS dengan quotation-nya, bukan beberapa hari
-- sesudahnya. Itu bukan penyederhanaan seed: pada direct sale invoice memang terbit
-- BERSAMAAN dengan quotation dalam satu permintaan (`confirmWithInvoice = true`, §8.1).
-- Menggesernya beberapa hari akan memperagakan alur yang tidak ada di sistem ini.
--
-- `paid_amount` di sini WAJIB cocok dengan jumlah alokasi receipt di bawah. Seed tidak
-- melewati service, jadi tak ada yang menghitungkannya — dua angka yang berbeda akan
-- melahirkan invoice yang mengaku lunas tanpa satu pun kuitansi yang membayarnya.
FROM (VALUES
  -- Lunas, sudah lama — dilunasi bersama IN-…-900002 oleh SATU kuitansi (OR-…-900002).
  ('900001', 45, 310000::BIGINT, 310000::BIGINT, 'PAID',    14),
  -- Dibayar sebagian dan JATUH TEMPO 36 hari lalu -> ditandai OVERDUE.
  -- 150.000 = 100.000 (cicilan awal) + 50.000 dari OR-…-900001 yang juga melunasi
  -- IN-…-900003. Sisa 150.000, jadi statusnya TETAP `PARTIAL` dan TETAP lewat tempo —
  -- contoh piutang menunggak sengaja dipertahankan.
  ('900002', 50, 300000::BIGINT, 150000::BIGINT, 'PARTIAL', 14),
  -- Dilunasi kuitansi tunggal OR-…-900001; inilah kunjungan 20 hari yang lalu.
  ('900003', 20,  66000::BIGINT,  66000::BIGINT, 'PAID',    28),
  ('900004',  8, 135000::BIGINT,      0::BIGINT, 'UNPAID',  14),
  ('900005', 10,  92000::BIGINT,      0::BIGINT, 'UNPAID',  14),
  -- WALK-IN, dan `term_days` NULL bukan kelalaian: `due_date` walk-in memang NULL sebab
  -- tak ada yang bisa ditagih belakangan — pembelinya sudah pergi. Aritmetika SQL
  -- meneruskan NULL, jadi `CURRENT_DATE - 9 + NULL` menghasilkan `due_date` NULL persis
  -- seperti yang dituntut kolomnya ("NULL = cash/walk-in", V011).
  --
  -- Status `PAID` dengan `paid_amount = total_amount` WAJIB: walk-in tidak boleh partial
  -- (§10.1, 400 bila kurang). Invoice walk-in ber-status UNPAID adalah keadaan yang
  -- seharusnya tak pernah ada — ia menagih orang yang tak punya nama di sistem.
  --
  -- Baris ini menumpang INSERT yang sama meski walk-in, berbeda dari quotation &
  -- kuitansinya: yang dipakai di sini `q.outlet_id` (bukan join ke `master.outlets`),
  -- dan NULL-nya lewat apa adanya. `invoices` memang tak punya kolom `is_walk_in` —
  -- yang menandainya cuma `outlet_id` yang kosong.
  ('900007',  9,  60500::BIGINT,  60500::BIGINT, 'PAID',    NULL)
  -- SI-…-900006 SENGAJA tidak punya invoice: ia konsinyasi (quotation `PENDING`).
  -- Invoice-nya terbit belakangan lewat balance stock, sebesar yang benar-benar laku.
  -- Baris invoice untuk quotation itu pernah ada di sini dan itu keliru — ia menagih
  -- barang yang belum tentu terjual.
) AS v(seq, days_ago, total, paid, status, term_days)
JOIN sales.quotations q ON q.doc_no LIKE 'SI-%-' || v.seq
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

INSERT INTO sales.invoice_items (invoice_id, product_id, qty, unit_price)
SELECT i.id, qi.product_id, qi.qty, qi.unit_price
FROM sales.invoices i
JOIN sales.quotation_items qi ON qi.quotation_id = i.quotation_id;

-- =====================================================================
-- Kuitansi (receipt) + alokasinya ke invoice
-- =====================================================================
-- DUA kuitansi, dan keduanya memperagakan bentuk yang BERBEDA — bukan dua contoh serupa:
--
--   OR-…-900001  satu kuitansi -> SATU invoice, tunai penuh.
--   OR-…-900002  satu kuitansi -> DUA invoice, tunai + transfer.
--
-- Bentuk kedua itu yang gampang terlupa saat membangun layar. Sales menagih SEKALI di
-- outlet yang punya beberapa tagihan berjalan, lalu uangnya dibagi ke invoice tertua
-- lebih dulu. Tanpa contohnya, "kuitansi ini membayar apa saja" tak pernah dirender lebih
-- dari satu baris, dan sisi sebaliknya — "invoice ini dibayar kuitansi mana" — tak pernah
-- diuji pada invoice yang cuma terbayar SEBAGIAN.
--
-- Alokasi 410.000 dibagi 310.000 (IN-…-900001, lunas) + 100.000 (IN-…-900002, sisa
-- 200.000 -> PARTIAL). Pembagian itu bukan angka bebas: `receipt_invoice_allocations`
-- harus berjumlah persis `total_amount` kuitansinya, dan tiap invoice harus menerima
-- persis `paid_amount`-nya di atas.
INSERT INTO sales.receipts (doc_no, outlet_id, trip_id, is_walk_in, total_amount,
                            cash_amount, transfer_amount, transfer_ref, notes,
                            received_by_user_id, received_at, status, created_tz)
SELECT 'OR-' || to_char(CURRENT_DATE - v.days_ago, 'MMYY') || '-' || v.seq,
       o.id, t.id, FALSE, v.total, v.cash, v.transfer, v.transfer_ref, v.notes,
       s.id,
       NOW() - (v.days_ago || ' days')::INTERVAL,
       'ACTIVE',
       'Asia/Jakarta'
FROM (VALUES
  -- Tunai penuh atas DUA invoice: pelunasan tagihan kunjungan 20 hari lalu SEKALIGUS
  -- cicilan tagihan lama. `transfer_ref` NULL — DDL hanya mewajibkannya saat
  -- `transfer_amount > 0`.
  --
  -- **Dibuat multi-invoice 14 Agu 2026, dan justru itu gunanya.** Sebelumnya ia melunasi
  -- satu invoice saja, sementara satu-satunya contoh kuitansi multi-invoice (OR-…-900002)
  -- membayar dua invoice yang quotation-nya TAK PUNYA kunjungan — sehingga rantai
  -- `activity → quotation → invoice → alokasi → receipt` putus dan kartu kuitansi di
  -- halaman detail kunjungan tak pernah bisa menampilkannya. Cabang tampilan yang paling
  -- mudah salah dirender (daftar alokasi, bukan baris pertama saja) jadi tak punya data
  -- contoh yang bisa dilihat siapa pun.
  --
  -- Bentuk ini sekaligus memperagakan hal yang benar dan mudah disalahpahami: kuitansi
  -- TIDAK menempel pada kunjungan (§8.5), jadi satu penerimaan uang boleh menutup tagihan
  -- dari kunjungan LAIN — bahkan dari trip yang lebih lama. Membuka kunjungan 20 hari lalu
  -- kini menampilkan dua baris alokasi, dan yang kedua menunjuk invoice yang bukan
  -- miliknya.
  ('Toko Sumber Rejeki', 18, '900001', 116000::BIGINT, 116000::BIGINT,      0::BIGINT, NULL,
   'Pelunasan tagihan kunjungan ini + cicilan tagihan lama'),
  -- Campuran tunai + transfer atas DUA invoice sekaligus. 310.000 + 100.000 = 410.000,
  -- dan CHECK di V011 menuntut cash + transfer = total.
  ('Toko Sumber Rejeki', 40, '900002', 410000::BIGINT, 310000::BIGINT, 100000::BIGINT, 'TRF/BSI/240612/00871',
   'Penagihan dua tagihan berjalan: pelunasan + cicilan')
) AS v(outlet_name, days_ago, seq, total, cash, transfer, transfer_ref, notes)
JOIN master.outlets o ON o.name = v.outlet_name
CROSS JOIN trip.trips t
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

-- Kuitansi PENJUALAN WALK-IN — terpisah, sebab `outlet_id`-nya NULL sementara INSERT di
-- atas menautkan outlet lewat INNER JOIN pada namanya.
--
-- Bayarannya CAMPURAN tunai + QRIS, dan itu bentuk ketiga yang belum terwakili: OR-900001
-- tunai penuh atas satu invoice, OR-900002 campuran atas dua invoice, dan yang ini
-- campuran atas satu invoice TANPA outlet. Ketiganya cabang tampilan berbeda di layar
-- penerimaan pembayaran.
--
-- 30.500 tunai + 30.000 QRIS = 60.500, sama persis dengan invoice-nya — CHECK di V011
-- menuntut `cash + transfer = total`, dan `transfer_ref` wajib begitu transfer > 0.
INSERT INTO sales.receipts (doc_no, outlet_id, trip_id, is_walk_in, total_amount,
                            cash_amount, transfer_amount, transfer_ref, notes,
                            received_by_user_id, received_at, status, created_tz)
SELECT 'OR-' || to_char(CURRENT_DATE - 9, 'MMYY') || '-900003',
       NULL, t.id, TRUE, 60500, 30500, 30000, 'QRIS/2608/000431',
       'Penjualan walk-in di tepi jalan — dibayar lunas di tempat',
       s.id,
       NOW() - INTERVAL '9 days' + INTERVAL '5 minutes',
       'ACTIVE',
       'Asia/Jakarta'
FROM trip.trips t
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

-- Bukti transfer hanya untuk kuitansi yang MEMANG bertransfer. Kuitansi tunai tidak
-- punya bukti dan itu bukan data yang kurang lengkap — tidak ada yang bisa difoto.
INSERT INTO sales.receipt_evidences (receipt_id, evidence_url, evidence_type)
SELECT r.id, v.evidence_url, 'TRANSFER_PROOF'
FROM (VALUES
  ('900002', 'https://cdn.anekasnack.local/seed/bukti-transfer-900002.jpg'),
  ('900003', 'https://cdn.anekasnack.local/seed/bukti-qris-900003.jpg')
) AS v(seq, evidence_url)
JOIN sales.receipts r ON r.doc_no LIKE 'OR-%-' || v.seq;

INSERT INTO sales.receipt_invoice_allocations (receipt_id, invoice_id, allocated_amount)
SELECT r.id, i.id, v.amount
FROM (VALUES
  ('900001', '900003',  66000::BIGINT),
  -- Sisa uang kuitansi yang sama menutup sebagian tagihan LAMA. Inilah baris yang membuat
  -- daftar alokasi punya lebih dari satu isi di layar detail kunjungan; tanpa baris ini
  -- `AllocationList` hanya pernah dilihat dalam bentuk satu baris.
  ('900001', '900002',  50000::BIGINT),
  ('900002', '900001', 310000::BIGINT),
  ('900002', '900002', 100000::BIGINT),
  -- Walk-in: satu kuitansi melunasi satu invoice, penuh. Alokasinya tetap dicatat
  -- meski hubungannya satu-satu — `invoices.paid_amount` di seed diisi tangan, dan
  -- tanpa baris ini invoice walk-in mengaku lunas tanpa satu pun kuitansi yang membayarnya.
  ('900003', '900007',  60500::BIGINT)
) AS v(receipt_seq, invoice_seq, amount)
JOIN sales.receipts r ON r.doc_no LIKE 'OR-%-' || v.receipt_seq
JOIN sales.invoices i ON i.doc_no LIKE 'IN-%-' || v.invoice_seq;

-- =====================================================================
-- FOC (Free of Charge) — barang keluar tanpa uang masuk
-- =====================================================================
-- EMPAT baris, dan seperti kunjungan di atas, keempatnya sengaja mewakili SATU cabang
-- tampilan yang berbeda — bukan empat contoh serupa dengan nama outlet ditukar:
--
--   20 hr  Toko Sumber Rejeki  SAMPLE                  1 baris item, menempel kunjungan
--   10 hr  Toko Berkah Jaya    PROMO                   BANYAK baris item
--    8 hr  Toko Berkah Jaya    COMPLAINT_COMPENSATION  banyak FOTO (bukti barang rusak)
--    9 hr  (walk-in)           BONUS                   TANPA outlet, ber-recipient_name
--
-- Keempat `reason` yang berbeda itu penting karena layar memperlakukannya berbeda: FOC
-- ber-alasan COMPLAINT_COMPENSATION adalah keluhan pelanggan yang perlu ditelusuri owner,
-- sedangkan SAMPLE/PROMO/BONUS adalah biaya pemasaran yang disengaja. Satu-satunya cara
-- memastikan pemisahan itu benar-benar dirender adalah menyediakan contoh tiap alasan.
--
-- **`total_value` WAJIB sama dengan Σ(qty × unit_price) baris `foc_items`-nya.** Peringatan
-- yang sama dengan `paid_amount` invoice di atas, dan alasannya juga sama: seed TIDAK
-- melewati service, jadi tak ada satu pun kode yang menghitungkan angka itu dan tak ada
-- CHECK yang menjaganya. Dua angka yang berbeda melahirkan FOC yang MENGAKU bernilai X
-- sementara isinya bernilai Y — dan yang membacanya bukan cuma layar detail: laporan biaya
-- FOC per periode menjumlahkan `total_value`, sehingga selisihnya menetes ke angka yang
-- dipakai owner menilai apakah pemberian gratisan masih wajar. Perhatikan `foc_items`
-- punya kolom `subtotal` GENERATED, jadi selisihnya bisa dibuktikan lewat query — dan
-- memang dibuktikan sebelum berkas ini di-commit.
--
-- `unit_price` menyalin harga yang dipakai quotation pada KUNJUNGAN YANG SAMA di berkas
-- ini (KSB 11.000 / KKL 11.500 di hari ke-10 / KKL 9.000 di hari ke-8 / RDK 27.500). FOC
-- memang tidak menagih apa pun, tapi harganya bukan hiasan: ia snapshot yang dipakai
-- menilai berapa rupiah barang yang dilepas gratis. Memakai angka bebas membuat satu
-- outlet tampak menerima gratisan lebih mahal daripada outlet lain semata karena
-- seed-nya asal ketik.
--
-- `doc_no` FC-MMyy-NNNNNN memakai bulan tanggal PEMBERIAN, dan nomornya mulai 900001 —
-- alasannya sama persis dengan SI/IN/OR di berkas ini; baca catatan `document_sequences`
-- di akhir berkas sebelum tergoda menurunkannya ke 000001.
--
-- Nomornya berurut menurut WAKTU, bukan menurut urutan baris di sini: 900003 melompat ke
-- INSERT berikutnya karena ia milik walk-in (9 hari lalu), yang jatuh di antara hari ke-10
-- dan ke-8. Itu meniru generator sungguhan, yang menerbitkan nomor sesuai urutan kejadian.
INSERT INTO sales.foc_transactions (doc_no, activity_id, outlet_id, trip_id, is_walk_in,
                                    reason, total_value, notes, given_by_user_id,
                                    given_at, created_tz)
SELECT 'FC-' || to_char(CURRENT_DATE - v.days_ago, 'MMYY') || '-' || v.seq,
       a.id, o.id, a.trip_id, FALSE, v.reason, v.total_value, v.notes, s.id,
       a.check_in_at + INTERVAL '25 minutes',
       'Asia/Jakarta'
FROM (VALUES
  ('Toko Sumber Rejeki', 20, '900001', 'SAMPLE',                 22000::BIGINT,
   'Contoh produk baru untuk dicicip pemilik toko'),
  ('Toko Berkah Jaya',   10, '900002', 'PROMO',                  56500::BIGINT,
   'Bonus atas pembelian di kunjungan ini'),
  ('Toko Berkah Jaya',    8, '900004', 'COMPLAINT_COMPENSATION', 45000::BIGINT,
   'Ganti barang rusak saat pengiriman sebelumnya')
) AS v(outlet_name, days_ago, seq, reason, total_value, notes)
JOIN master.outlets o ON o.name = v.outlet_name
-- Penautan ke kunjungan lewat pasangan (outlet, tanggal), sama seperti INSERT quotation.
-- `status = COMPLETED` WAJIB ada — persis alasan yang ditulis di sana: Toko Berkah Jaya
-- punya DUA kunjungan pada hari ke-8 (yang dibatalkan karena salah pilih outlet, dan yang
-- diulang). Tanpa penyaring ini join menghasilkan dua baris untuk satu FOC, dan seed
-- gagal di UNIQUE `doc_no` — kalaupun lolos, ia akan menempelkan FOC pada kunjungan yang
-- catatannya sendiri sudah dinyatakan keliru.
--
-- Join-nya INNER (bukan LEFT seperti quotation) karena ketiga FOC ini memang HARUS punya
-- kunjungan: FOC lahir di lapangan, di depan orang yang menerimanya. FOC ber-`activity_id`
-- NULL akan muncul di laporan biaya tanpa bisa ditelusuri ke kunjungan mana pun, dan
-- itulah bentuk yang justru ingin dicegah — jadi lebih baik barisnya hilang saat seed
-- salah hari, lalu ketahuan oleh query verifikasi, ketimbang masuk setengah jadi.
JOIN sales.activities a
  ON a.outlet_id = o.id
 AND a.check_in_at::DATE = (CURRENT_DATE - v.days_ago)
 AND a.status = 'COMPLETED'
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

-- FOC WALK-IN — INSERT terpisah, alasannya sama dengan kunjungan walk-in di atas:
-- `outlet_id` HARUS NULL (CONSTRAINT `foc_walk_in_or_outlet`: is_walk_in TRUE menuntut
-- outlet NULL, is_walk_in FALSE menuntut outlet terisi), sedangkan INSERT di atas
-- menautkan outlet lewat join INNER yang tak pernah menghasilkan NULL.
--
-- `recipient_name` menggantikan peran nama outlet. Tanpa itu FOC ini terbaca sebagai
-- barang yang keluar dari van dan lenyap: tak ada outlet, tak ada nama, tak ada yang bisa
-- ditanyai owner saat mencocokkan stok. Kolomnya memang nullable di DDL, tetapi
-- membiarkannya kosong pada satu-satunya baris walk-in seed berarti cabang tampilan
-- "penerima perorangan" tetap tak punya contoh — persis kekurangan yang sedang ditambal.
--
-- Ditaut lewat `a.kind = 'WALK_IN'` (bukan pasangan outlet+tanggal, yang mustahil di sini
-- karena outletnya tidak ada). Seed hanya punya satu kunjungan walk-in, jadi join ini
-- menghasilkan tepat satu baris; bila kelak ada walk-in kedua, penyaringnya harus
-- ditambah tanggal — kalau tidak, seed gagal di UNIQUE `doc_no` dan bukan diam-diam
-- menggandakan FOC.
INSERT INTO sales.foc_transactions (doc_no, activity_id, outlet_id, trip_id, is_walk_in,
                                    recipient_name, recipient_phone, reason, total_value,
                                    notes, given_by_user_id, given_at, created_tz)
SELECT 'FC-' || to_char(CURRENT_DATE - 9, 'MMYY') || '-900003',
       a.id, NULL, a.trip_id, TRUE,
       'Ibu Yanti', '081260445512', 'BONUS', 27500::BIGINT,
       'Bonus untuk pembeli perorangan di depan van',
       s.id,
       a.check_in_at + INTERVAL '5 minutes',
       'Asia/Jakarta'
FROM sales.activities a
CROSS JOIN auth.users s
WHERE a.kind = 'WALK_IN'
  AND s.email = 'sales@anekasnack.com';

-- Isi FOC. `subtotal` TIDAK ditulis: ia kolom GENERATED (qty * unit_price) di V011, dan
-- menyebutnya di INSERT ditolak Postgres. Jumlah baris-baris inilah yang harus sama dengan
-- `total_value` di atas:
--   900001 = 2×11.000                        =  22.000
--   900002 = 3×11.500 + 2×11.000             =  56.500
--   900003 = 1×27.500                        =  27.500
--   900004 = 5× 9.000                        =  45.000
-- Perkalian itu ditulis di sini SUPAYA BISA DIPERIKSA MATA, bukan supaya rapi. Yang
-- mengubah qty tanpa menyentuh `total_value` sedang membuat dokumen yang membantah
-- isinya sendiri, dan tak ada satu pun CHECK yang akan menghentikannya.
INSERT INTO sales.foc_items (foc_transaction_id, product_id, qty, unit_price)
SELECT f.id, p.id, v.qty, v.unit_price
FROM (VALUES
  ('900001', 'KSB-100G', 2, 11000::BIGINT),
  -- FOC PROMO ini sengaja BERBARIS BANYAK: satu-satunya contoh yang menguji apakah layar
  -- merender daftar item FOC, bukan cuma baris pertamanya.
  ('900002', 'KKL-100G', 3, 11500::BIGINT),
  ('900002', 'KSB-100G', 2, 11000::BIGINT),
  ('900003', 'RDK-100G', 1, 27500::BIGINT),
  ('900004', 'KKL-100G', 5,  9000::BIGINT)
) AS v(seq, sku, qty, unit_price)
JOIN sales.foc_transactions f ON f.doc_no LIKE 'FC-%-' || v.seq
JOIN master.products p ON p.sku = v.sku;

-- Foto FOC. Berbeda dari foto kunjungan yang boleh tidak ada, SETIAP FOC WAJIB berfoto
-- minimal satu — aturan bisnisnya `FOC_PHOTO_REQUIRED`. Sebabnya bukan kerapian arsip:
-- FOC adalah satu-satunya jalan barang keluar dari van tanpa uang masuk, jadi tanpa bukti
-- serah terima ia juga jalan termudah menutupi stok yang hilang. Seed yang meninggalkan
-- FOC tanpa foto memperagakan keadaan yang menurut aturan MUSTAHIL, dan layar yang
-- dibangun di atasnya akan menganggap "tanpa foto" sebagai hal yang perlu ditoleransi.
--
-- 900004 (kompensasi keluhan) diberi DUA foto dengan sengaja: barang rusaknya difoto
-- terpisah dari serah terima penggantinya. Ia sekaligus satu-satunya contoh FOC berfoto
-- jamak, jadi galeri yang hanya sanggup menampilkan satu foto ketahuan di sini.
INSERT INTO sales.foc_photos (foc_transaction_id, photo_url, caption, captured_at)
SELECT f.id, v.photo_url, v.caption, f.given_at + INTERVAL '2 minutes'
FROM (VALUES
  ('900001', 'https://cdn.anekasnack.local/seed/foc-900001.jpg',  'Serah terima sampel'),
  ('900002', 'https://cdn.anekasnack.local/seed/foc-900002.jpg',  'Bonus promo diserahkan'),
  ('900003', 'https://cdn.anekasnack.local/seed/foc-900003.jpg',  'Serah terima bonus walk-in'),
  ('900004', 'https://cdn.anekasnack.local/seed/foc-900004a.jpg', 'Barang rusak yang dikeluhkan'),
  ('900004', 'https://cdn.anekasnack.local/seed/foc-900004b.jpg', 'Barang pengganti diserahkan')
) AS v(seq, photo_url, caption)
JOIN sales.foc_transactions f ON f.doc_no LIKE 'FC-%-' || v.seq;

-- ---------------------------------------------------------------------
-- Saldo kredit outlet: TIDAK ADA — tabelnya pun sudah dibuang (14 Agu 2026).
-- ---------------------------------------------------------------------
-- Dulu ada satu baris di sini: Toko Harapan Baru, kredit Rp 50.000 tanpa satu pun
-- invoice. Yang dibuang bukan hanya barisnya melainkan seluruh tabelnya di V011 §3.9,
-- karena sistem ini TIDAK PUNYA jalan melahirkan saldo itu: tak ada deposit/penitipan
-- uang dari outlet, dan satu-satunya penulisnya dulu adalah approve refund ber-metode
-- CREDIT — sedangkan refund dikeluarkan dari cakupan 12 Agu 2026 (retur diselesaikan
-- lewat swap barang, yang tak menyentuh uang).
--
-- Barisnya bukan sekadar data mati: `ReceivableRepository.summarize` MENGURANGKAN kredit
-- dari piutang outlet, sehingga halaman detail outlet memajang Rp 50.000 milik uang yang
-- tak pernah ada.

-- Penomoran dokumen SENGAJA TIDAK di-seed (§9.7, DB_SCHEMA §8.4): baris
-- platform.document_sequences memang harus lahir saat prefix pertama kali dipakai
-- DocumentNumberService, dan `DocumentNumberServiceIT` menegaskan invarian itu
-- dengan memastikan tabelnya kosong lalu nomor pertama = 000001.
--
-- Karena itu nomor dokumen contoh di atas dimulai dari 900001, bukan 000001:
-- generator akan berjalan 000001, 000002, ... dan tidak akan pernah menyentuh
-- rentang 9xxxxx sebelum ratusan ribu dokumen dibuat. Menyeed sequence-nya agar
-- "aman" justru memecah test yang menjaga aturan itu.
