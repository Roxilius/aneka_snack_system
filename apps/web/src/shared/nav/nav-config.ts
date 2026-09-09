import { PERMISSIONS } from "@anekasnack/constants";

/**
 * Struktur menu per-role. Peta rute→area dari OWNER_FLOW §7 & PRD §7.2.
 * `permission` menyaring item via RBAC (/auth/me).
 *
 * `icon` sengaja berupa STRING, bukan komponen: nav-config diimpor dari layout
 * (Server Component) sedangkan ikon Lucide hanya boleh hidup di client — pemetaan
 * string→ikon ada di `shared/ui/nav-icons.tsx`.
 *
 * `icon` pada section dipakai tab bawah (<1024px), yang menampilkan satu tab per
 * grup, bukan per item.
 */
export type NavIcon =
  | "dashboard"
  | "product"
  | "outlet"
  | "pricing"
  | "route"
  | "trip"
  | "receivable"
  | "report"
  | "performance"
  | "forecast"
  | "user"
  | "role"
  | "audit"
  | "settings"
  | "master"
  | "stock"
  | "batch"
  | "movement"
  | "opname"
  | "cargo"
  | "inbox";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIcon;
  permission?: string;
}

export interface NavSection {
  title: string;
  /** Label pendek untuk tab bawah (mobile). */
  shortTitle: string;
  icon: NavIcon;
  items: NavItem[];
}

export const OWNER_NAV: NavSection[] = [
  {
    title: "Ringkasan",
    shortTitle: "Ringkasan",
    icon: "dashboard",
    items: [
      {
        label: "Dashboard",
        href: "/owner/dashboard",
        icon: "dashboard",
        permission: PERMISSIONS.DASHBOARD_VIEW_OWNER,
      },
    ],
  },
  {
    title: "Master Data",
    shortTitle: "Master",
    icon: "master",
    items: [
      // `category:read`, bukan `product:read`: keluarga izinnya sendiri sejak V003 §9.11,
      // dan layar ini dilayani `GET /categories` yang kini menjaganya.
      { label: "Kategori", href: "/owner/categories", icon: "master", permission: PERMISSIONS.CATEGORY_READ },
      { label: "Produk", href: "/owner/products", icon: "product", permission: PERMISSIONS.PRODUCT_READ },
      { label: "Outlet", href: "/owner/outlets", icon: "outlet", permission: PERMISSIONS.OUTLET_READ },
      // Keluarga permission SENDIRI, bukan `product:read` — WAREHOUSE_STAFF memegang
      // itu (V002), dan penetapan harga jual adalah wewenang Owner.
      { label: "Harga Outlet", href: "/owner/pricing", icon: "pricing", permission: PERMISSIONS.PRICE_CODE_READ },
      { label: "Rute", href: "/owner/routes", icon: "route", permission: PERMISSIONS.ROUTE_READ },
    ],
  },
  {
    title: "Operasional",
    shortTitle: "Operasi",
    icon: "trip",
    items: [
      /**
       * `trip:read`, BUKAN `trip:create`: layar ini dilayani `GET /trips` yang dijaga
       * izin baca sejak V003 §9.11. Tombol "Buat trip" di dalamnya di-gate
       * `trip:create` tersendiri — pola yang sama dengan `/owner/routes/[id]`, yang
       * terbuka bagi `route:read` sementara tombol sunting menuntut `route:update`.
       */
      { label: "Trip", href: "/owner/trips", icon: "trip", permission: PERMISSIONS.TRIP_READ },
      {
        label: "Piutang",
        href: "/owner/receivables",
        icon: "receivable",
        /**
         * `invoice:read`, BUKAN `dashboard:view_owner`: layar ini dilayani
         * `GET /receivables` yang dijaga `invoice:read` (§8). Selama izin menu dan izin
         * endpoint berbeda, pengguna yang lolos gate menu akan menemui 403 di dalam
         * layar — gate yang menjanjikan sesuatu yang tidak bisa ditepati backend.
         */
        permission: PERMISSIONS.INVOICE_READ,
      },
    ],
  },
  {
    title: "Laporan & Sistem",
    shortTitle: "Laporan",
    icon: "report",
    items: [
      { label: "Laporan", href: "/owner/reports", icon: "report", permission: PERMISSIONS.REPORT_EXPORT },
      /**
       * Entri SENDIRI, bukan bagian "Laporan" seperti peta lama OWNER_FLOW §7.
       *
       * Izinnya `performance:view` (§14.5), sedangkan `/owner/reports` di-gate
       * `report:export`. Menjadikannya sub-halaman Laporan berarti pemegang
       * `performance:view` saja tidak punya satu pun cara sah mencapainya — gate menu
       * yang lebih sempit daripada gate endpoint, kebalikan dari kelas bug yang sudah
       * dua kali ditambal di repo ini, dan sama merugikannya.
       */
      { label: "Performance", href: "/owner/performance", icon: "performance", permission: PERMISSIONS.PERFORMANCE_VIEW },
      { label: "Forecast", href: "/owner/forecast", icon: "forecast", permission: PERMISSIONS.FORECAST_VIEW },
      { label: "Pengguna", href: "/owner/users", icon: "user", permission: PERMISSIONS.USER_MANAGE },
      /**
       * Izinnya SAMA dengan Pengguna (`user:manage`, §4.2) — data izin adalah bagian
       * manajemen user, dan ketiga endpoint §4.2 dijaga izin itu. Entri terpisah
       * meski izinnya sama karena isinya memang layar lain: 70-an izin per peran yang
       * disunting sebagai satu draf (TECH_DEBT T-8), bukan panel di daftar pengguna.
       */
      { label: "Peran & Izin", href: "/owner/roles", icon: "role", permission: PERMISSIONS.USER_MANAGE },
      { label: "Audit Log", href: "/owner/audit-logs", icon: "audit", permission: PERMISSIONS.AUDIT_LOG_VIEW },
      { label: "Pengaturan", href: "/owner/settings", icon: "settings", permission: PERMISSIONS.SETTINGS_READ },
    ],
  },
];

export const WAREHOUSE_NAV: NavSection[] = [
  {
    title: "Ringkasan",
    shortTitle: "Ringkasan",
    icon: "dashboard",
    items: [
      {
        label: "Dashboard",
        href: "/warehouse/dashboard",
        icon: "dashboard",
        permission: PERMISSIONS.DASHBOARD_VIEW_WAREHOUSE,
      },
    ],
  },
  {
    title: "Stok & Produksi",
    shortTitle: "Stok",
    icon: "stock",
    items: [
      {
        label: "Batch Produksi",
        href: "/warehouse/production-batches",
        icon: "batch",
        // Keluarga sendiri sejak V003 §9.11. Sebelumnya `stock:movement`, yang juga
        // membuka mutasi manual tanpa dokumen — gate menu yang lebih luas daripada
        // pekerjaan yang diwakilinya.
        permission: PERMISSIONS.PRODUCTION_BATCH_CREATE,
      },
      {
        label: "Pergerakan Stok",
        href: "/warehouse/stock/movements",
        icon: "movement",
        permission: PERMISSIONS.STOCK_VIEW,
      },
      {
        label: "Saldo Stok",
        href: "/warehouse/stock/balances",
        icon: "stock",
        permission: PERMISSIONS.STOCK_VIEW,
      },
      { label: "Opname", href: "/warehouse/stock/opnames", icon: "opname", permission: PERMISSIONS.STOCK_OPNAME },
    ],
  },
  {
    title: "Distribusi",
    shortTitle: "Distribusi",
    icon: "cargo",
    items: [
      /**
       * Pintu masuk MUAT VAN. Gudang tidak punya `trip:create`, jadi tanpa layar ini
       * (dan tanpa `trip:read`, V003 §9.11) ia tak punya satu pun cara sah memilih trip
       * mana yang mau dimuat — dan `/warehouse/trips/[id]/van-loadings` tidak akan
       * pernah bisa dicapai selain dengan mengetik URL-nya.
       */
      { label: "Trip", href: "/warehouse/trips", icon: "trip", permission: PERMISSIONS.TRIP_READ },
      /**
       * `cargo:read` & `topup:read`, BUKAN `stock:movement`. Keduanya dilayani
       * `GET /cargo/shipments` dan `GET /topup-requests` yang dijaga keluarga izinnya
       * sendiri (§6.2–§6.3, seed V003 §9.10). Gate menu yang berbeda dari gate endpoint
       * memindahkan penolakan dari tempat yang bisa dijelaskan (menu tersembunyi /
       * `/403`) ke tempat yang tidak (panel gagal-muat di dalam layar) — kelas bug yang
       * sudah dua kali ditambal di repo ini (`/owner/invoices`, `/owner/receivables`).
       */
      { label: "Cargo", href: "/warehouse/cargo", icon: "cargo", permission: PERMISSIONS.CARGO_READ },
      {
        label: "Top-up Inbox",
        href: "/warehouse/topup-requests",
        icon: "inbox",
        permission: PERMISSIONS.TOPUP_READ,
      },
    ],
  },
];
