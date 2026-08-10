/** Permukaan publik fitur Rute (§4.7). Apa pun di luar daftar ini = detail internal. */

export { getRouteView, listRoutesView } from "./api/views";

export {
  EMPTY_ROUTE_QUERY,
  ROUTES_PAGE_SIZE,
  buildRoutesHref,
  buildRoutesPanelHref,
  parseRouteQuery,
  parseRoutesPanel,
  routeDetailHref,
  type RouteQuery,
  type RoutesPanel,
} from "./params";

export {
  createRouteAction,
  deleteRouteAction,
  saveRouteOutletsAction,
  searchOutletsAction,
  updateRouteAction,
  type ActionResult,
} from "./actions";

export { RoutesView, type RoutesPermissions } from "./components/routes-view";
export { RouteDetailSkeleton, RoutesSkeleton } from "./components/routes-skeleton";
export { RouteOutletEditor } from "./components/detail/route-outlet-editor";

export type { RouteFormValues } from "./types";
