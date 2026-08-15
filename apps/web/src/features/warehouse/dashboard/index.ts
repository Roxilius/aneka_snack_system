/** Permukaan publik fitur Dashboard GUDANG (§14.2). Di luar daftar ini = detail internal. */

export { getWarehouseDashboardView } from "./api/views";

export { WarehouseDashboardView } from "./components/warehouse-dashboard-view";
export { WarehouseDashboardSkeleton } from "./components/warehouse-dashboard-skeleton";
export { WarehouseQueueBanner, type QueueCount } from "./components/queue-banner";
