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
INSERT INTO sales.activities (trip_id, outlet_id, check_in_at, check_in_lat, check_in_lng,
                              completed_at, canceled_at, cancel_reason, status, notes,
                              sales_user_id, created_tz)
SELECT t.id, o.id,
       NOW() - (v.days_ago || ' days')::INTERVAL,
       v.lat, v.lng,
       CASE WHEN v.status = 'COMPLETED'
            THEN NOW() - (v.days_ago || ' days')::INTERVAL + INTERVAL '40 minutes' END,
       CASE WHEN v.status = 'CANCELED'
            THEN NOW() - (v.days_ago || ' days')::INTERVAL + INTERVAL '5 minutes' END,
       v.cancel_reason, v.status, v.notes, s.id, 'Asia/Jakarta'
FROM (VALUES
  ('Toko Sumber Rejeki',  5, 5.5483::DECIMAL, 95.3238::DECIMAL, 'COMPLETED', NULL, 'Penjualan + tagih piutang'),
  ('Toko Sumber Rejeki', 20, 5.5483::DECIMAL, 95.3238::DECIMAL, 'COMPLETED', NULL, 'Penjualan'),
  ('Toko Berkah Jaya',   10, 5.1801::DECIMAL, 97.1507::DECIMAL, 'COMPLETED', NULL, 'Penjualan'),
  -- Kunjungan batal IKUT di-seed: sales datang tapi toko tutup adalah kejadian
  -- lapangan yang justru perlu terlihat owner, bukan baris rusak.
  ('Kedai Uni Ros',      12, NULL,            NULL,             'CANCELED',  'Toko tutup', NULL)
) AS v(outlet_name, days_ago, lat, lng, status, cancel_reason, notes)
JOIN master.outlets o ON o.name = v.outlet_name
CROSS JOIN trip.trips t
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

INSERT INTO sales.activity_photos (activity_id, photo_url, caption, captured_at)
SELECT a.id, v.photo_url, v.caption, a.check_in_at + INTERVAL '10 minutes'
FROM (VALUES
  ('Toko Sumber Rejeki',  5, 'https://cdn.anekasnack.local/seed/kunjungan-1a.jpg', 'Etalase depan'),
  ('Toko Sumber Rejeki',  5, 'https://cdn.anekasnack.local/seed/kunjungan-1b.jpg', 'Stok di rak'),
  ('Toko Sumber Rejeki', 20, 'https://cdn.anekasnack.local/seed/kunjungan-2.jpg',  'Serah terima barang')
) AS v(outlet_name, days_ago, photo_url, caption)
JOIN master.outlets o ON o.name = v.outlet_name
JOIN sales.activities a
  ON a.outlet_id = o.id
 AND a.check_in_at::DATE = (CURRENT_DATE - v.days_ago);

-- Quotation: satu per invoice (invoices.quotation_id NOT NULL UNIQUE).
-- doc_no memakai bulan tanggal terbit — SI-MMyy-NNNNNN (API_CONTRACT 8.1).
INSERT INTO sales.quotations (doc_no, outlet_id, trip_id, is_walk_in, status, subtotal,
                              created_by_user_id, created_at, created_tz)
SELECT 'SI-' || to_char(CURRENT_DATE - v.days_ago, 'MMYY') || '-' || v.seq,
       o.id, t.id, FALSE, 'SUCCESS', v.subtotal, s.id,
       NOW() - (v.days_ago || ' days')::INTERVAL,
       'Asia/Jakarta'
FROM (VALUES
  ('Toko Sumber Rejeki', 45, '900001', 310000::BIGINT),
  ('Toko Sumber Rejeki', 50, '900002', 300000::BIGINT),
  ('Toko Sumber Rejeki', 20, '900003',  66000::BIGINT),
  ('Toko Sumber Rejeki',  5, '900004', 135000::BIGINT),
  ('Toko Berkah Jaya',   10, '900005',  92000::BIGINT),
  ('Kedai Uni Ros',      12, '900006', 137500::BIGINT)
) AS v(outlet_name, days_ago, seq, subtotal)
JOIN master.outlets o ON o.name = v.outlet_name
CROSS JOIN trip.trips t
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

INSERT INTO sales.quotation_items (quotation_id, product_id, qty, unit_price)
SELECT q.id, p.id, v.qty, v.unit_price
FROM (VALUES
  ('900001', 'KSB-100G', 20, 11000::BIGINT),
  ('900001', 'KKL-100G', 10,  9000::BIGINT),
  ('900002', 'RDK-100G', 12, 25000::BIGINT),
  ('900003', 'KSB-100G',  6, 11000::BIGINT),
  ('900004', 'KKL-100G', 15,  9000::BIGINT),
  ('900005', 'KKL-100G',  8, 11500::BIGINT),
  ('900006', 'RDK-100G',  5, 27500::BIGINT)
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
FROM (VALUES
  -- Lunas, sudah lama.
  ('900001', 45, 310000::BIGINT, 310000::BIGINT, 'PAID',    14),
  -- Dibayar sebagian dan JATUH TEMPO 36 hari lalu -> view V004 menandainya OVERDUE.
  ('900002', 50, 300000::BIGINT, 100000::BIGINT, 'PARTIAL', 14),
  ('900003', 20,  66000::BIGINT,      0::BIGINT, 'UNPAID',  28),
  ('900004',  5, 135000::BIGINT,      0::BIGINT, 'UNPAID',  14),
  ('900005', 10,  92000::BIGINT,      0::BIGINT, 'UNPAID',  14),
  ('900006', 12, 137500::BIGINT, 137500::BIGINT, 'PAID',    14)
) AS v(seq, days_ago, total, paid, status, term_days)
JOIN sales.quotations q ON q.doc_no LIKE 'SI-%-' || v.seq
CROSS JOIN auth.users s
WHERE s.email = 'sales@anekasnack.com';

INSERT INTO sales.invoice_items (invoice_id, product_id, qty, unit_price)
SELECT i.id, qi.product_id, qi.qty, qi.unit_price
FROM sales.invoices i
JOIN sales.quotation_items qi ON qi.quotation_id = i.quotation_id;

-- Saldo kredit: Toko Harapan Baru punya kelebihan bayar TANPA satu pun invoice.
-- Barisnya hanya bisa muncul di view lewat FULL OUTER JOIN — persis kasus yang
-- dijaga catatan V004 ("saldo kredit yang lenyap dari laporan adalah uang
-- pelanggan yang tak terlacak").
INSERT INTO sales.customer_credit_balances (outlet_id, balance)
SELECT o.id, 50000
FROM master.outlets o
WHERE o.name = 'Toko Harapan Baru';

-- Penomoran dokumen SENGAJA TIDAK di-seed (§9.7, DB_SCHEMA §8.4): baris
-- platform.document_sequences memang harus lahir saat prefix pertama kali dipakai
-- DocumentNumberService, dan `DocumentNumberServiceIT` menegaskan invarian itu
-- dengan memastikan tabelnya kosong lalu nomor pertama = 000001.
--
-- Karena itu nomor dokumen contoh di atas dimulai dari 900001, bukan 000001:
-- generator akan berjalan 000001, 000002, ... dan tidak akan pernah menyentuh
-- rentang 9xxxxx sebelum ratusan ribu dokumen dibuat. Menyeed sequence-nya agar
-- "aman" justru memecah test yang menjaga aturan itu.
