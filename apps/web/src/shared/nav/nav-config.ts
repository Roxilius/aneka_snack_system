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
  | "refund"
  | "receivable"
  | "report"
  | "forecast"
  | "user"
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
      { label: "Kategori", href: "/owner/categories", icon: "master", permission: PERMISSIONS.PRODUCT_READ },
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
      { label: "Trip", href: "/owner/trips", icon: "trip", permission: PERMISSIONS.TRIP_CREATE },
      { label: "Refund", href: "/owner/refunds", icon: "refund", permission: PERMISSIONS.REFUND_APPROVE },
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
      { label: "Forecast", href: "/owner/forecast", icon: "forecast", permission: PERMISSIONS.FORECAST_VIEW },
      { label: "Pengguna", href: "/owner/users", icon: "user", permission: PERMISSIONS.USER_MANAGE },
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
        permission: PERMISSIONS.STOCK_MOVEMENT,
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
      { label: "Cargo", href: "/warehouse/cargo", icon: "cargo", permission: PERMISSIONS.STOCK_MOVEMENT },
      {
        label: "Top-up Inbox",
        href: "/warehouse/topup-requests",
        icon: "inbox",
        permission: PERMISSIONS.STOCK_MOVEMENT,
      },
    ],
  },
];
