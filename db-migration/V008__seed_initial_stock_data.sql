-- =====================================================================
-- V008__seed_initial_stock_data.sql
-- Sistem Inventory & Penjualan Aneka Snack Minang
--
-- Seed schema `stock`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 9.3 Stock locations
-- ---------------------------------------------------------------------
INSERT INTO stock.stock_locations (type, name) VALUES
  ('WAREHOUSE', 'Gudang Utama Padang Panjang'),
  ('VAN', 'Van Sales A');
