/**
 * Permukaan publik layar Peran & Izin (UC-O-14). Apa pun di luar daftar ini = detail
 * internal dan tidak boleh diimpor dari `src/app`.
 */

// Read model
export { listPermissionsView, listRolesView } from "./api/views";

// Turunan murni
export { toRoleList } from "./selectors";
export { roleLabel } from "./form";

// Mutasi
export { saveRolePermissionsAction, type ActionResult } from "./actions";

// Komponen layar
export { RolesList } from "./components/roles-list";
export { RolePermissionEditor } from "./components/role-permission-editor";
export { RoleDetailSkeleton, RolesSkeleton } from "./components/roles-skeleton";

// Tipe view
export type {
  PermissionGroupView,
  PermissionRowView,
  RoleListView,
  RolePermissionDraft,
} from "./types";
