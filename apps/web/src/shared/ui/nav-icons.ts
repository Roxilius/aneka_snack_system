import {
  ArrowLeftRight,
  Boxes,
  ClipboardList,
  FileText,
  Inbox,
  LayoutDashboard,
  Layers,
  Medal,
  Package,
  Receipt,
  Route,
  Settings2,
  ShieldCheck,
  Store,
  Tags,
  Truck,
  TrendingUp,
  Users,
  Warehouse,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { NavIcon } from "@/shared/nav/nav-config";

/** Pemetaan nama ikon di nav-config → komponen Lucide. Satu-satunya tempat ikon nav. */
export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  product: Package,
  outlet: Store,
  pricing: Tags,
  route: Route,
  trip: Truck,
  receivable: Receipt,
  report: FileText,
  // Medali, bukan grafik: layarnya PERINGKAT orang, dan `TrendingUp` sudah dipakai
  // Forecast tepat di bawahnya — dua entri bersebelahan berikon sama membuat menu
  // dibaca ulang setiap kali.
  performance: Medal,
  forecast: TrendingUp,
  user: Users,
  audit: ShieldCheck,
  settings: Settings2,
  master: Boxes,
  stock: Warehouse,
  batch: Layers,
  movement: ArrowLeftRight,
  opname: ClipboardList,
  cargo: Truck,
  inbox: Inbox,
};
