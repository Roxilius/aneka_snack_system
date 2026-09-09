/**
 * Terjemahan label layar Peran & Izin. MURNI — tanpa I/O, tanpa React.
 */

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  WAREHOUSE_STAFF: "Staf Gudang",
  SALES_STAFF: "Sales",
};

/**
 * Nama peran → label Indonesia.
 *
 * SALINAN dari `features/owner/users/form.ts`, bukan impor: `features/*` dilarang saling
 * impor (ditegakkan `apps/web/eslint.config.mjs`), dan menurunkannya ke `shared/` hanya
 * untuk tiga baris teks akan menaruh kosakata milik satu domain di lapisan terbawah.
 * Peran baru yang lahir di seed tampil dengan nama aslinya, bukan hilang.
 */
export const roleLabel = (name: string): string => ROLE_LABELS[name] ?? name;

/**
 * `resource` → judul grup.
 *
 * Kuncinya bagian KIRI dari `resource:action`, bentuk yang benar-benar dikirim
 * `GET /permissions`. Daftar ini boleh tertinggal dari seed: resource yang tak dikenal
 * tampil apa adanya lewat {@link resourceLabel} — grup yang HILANG karena labelnya belum
 * ditulis berarti izin yang tak bisa dicentang siapa pun, kegagalan yang muncul di
 * produksi dan bukan saat kompilasi.
 */
const RESOURCE_LABELS: Record<string, string> = {
  outlet: "Outlet",
  route: "Rute",
  product: "Produk",
  category: "Kategori",
  price_code: "Golongan harga",
  user: "Pengguna & peran",
  stock: "Stok",
  production_batch: "Batch produksi",
  trip: "Trip",
  van_loading: "Muat van",
  activity: "Kunjungan",
  quotation: "Stock in slip",
  balance_stock: "Balance stock",
  swap: "Tukar barang",
  invoice: "Tagihan",
  receipt: "Kuitansi",
  expense: "Biaya operasional",
  topup: "Top-up kas",
  cargo: "Cargo",
  titip: "Titipan barang",
  file: "Unggah berkas",
  dashboard: "Dashboard",
  forecast: "Forecast",
  performance: "Performance",
  report: "Laporan",
  import: "Impor data",
  notification: "Notifikasi",
  audit_log: "Audit log",
  settings: "Pengaturan",
};

export const resourceLabel = (resource: string): string =>
  RESOURCE_LABELS[resource] ?? resource;
