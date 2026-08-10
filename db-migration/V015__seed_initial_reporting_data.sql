-- =====================================================================
-- V015__seed_initial_reporting_data.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Seed schema `reporting`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 9.8 System Settings — default config UMKM (Owner Tools)
-- ---------------------------------------------------------------------
INSERT INTO reporting.system_settings (key, value, value_type, category, description) VALUES
  ('umkm_name',                       'Aneka Snack Minang',
    'STRING',  'UMKM_INFO',
    'Nama UMKM, dipakai header struk thermal & laporan PDF'),
  ('umkm_address',                    'Jl. Sudirman 10, Padang Panjang',
    'STRING',  'UMKM_INFO',
    'Alamat UMKM untuk struk thermal'),
  ('umkm_phone',                      '+62 752 12345',
    'STRING',  'UMKM_INFO',
    'Nomor telepon UMKM untuk struk thermal'),
  ('umkm_logo_url',                   '',
    'URL',     'UMKM_INFO',
    'URL logo UMKM, di-upload via halaman Settings'),
  ('default_low_stock_threshold',     '30',
    'INTEGER', 'DEFAULT_VALUES',
    'Threshold default qty good warehouse sebelum alert low-stock'),
  ('default_invoice_due_days',        '14',
    'INTEGER', 'DEFAULT_VALUES',
    'Default hari jatuh tempo invoice setelah diterbitkan'),
  ('default_foc_limit_per_activity',  '50000',
    'INTEGER', 'DEFAULT_VALUES',
    'Limit nominal FOC per activity (informasi, soft limit)'),
  ('receivable_overdue_days',         '30',
    'INTEGER', 'DEFAULT_VALUES',
    'Hari setelah due_date untuk dianggap OVERDUE'),
  ('notification_polling_interval_sec', '30',
    'INTEGER', 'OPERATIONAL',
    'Interval polling notifikasi di FE (detik)'),
  ('cargo_default_expedition',        'Indah Cargo',
    'STRING',  'OPERATIONAL',
    'Default pilihan ekspedisi saat create cargo shipment'),
  -- Nilai profil kertas TERKOREKSI hasil spike printer thermal (R-11):
  -- 58mm=32 kolom, 80mm-180dpi=42 kolom, 80mm-203dpi=48 kolom.
  ('printer_default_paper_size',      '58mm',
    'ENUM',    'OPERATIONAL',
    'Default profil kertas struk thermal (kolom: 58mm=32, 80mm-180dpi=42, 80mm-203dpi=48)'),
  ('audit_log_retention_months',      '12',
    'INTEGER', 'OPERATIONAL',
    'Lama penyimpanan audit log (bulan) sebelum auto-cleanup');

UPDATE reporting.system_settings SET enum_options = '58mm,80mm-180dpi,80mm-203dpi'
  WHERE key = 'printer_default_paper_size';
