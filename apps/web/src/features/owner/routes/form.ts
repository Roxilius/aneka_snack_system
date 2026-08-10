/**
 * Terjemahan form rute → payload backend. MURNI, jadi bisa diuji.
 */
import type { Route } from "@anekasnack/types";
import type { RouteFormValues, RouteSubmitValues } from "./types";

/** Batas panjang kolom DDL `master.routes` (V005), sama dengan @Size di `RouteRequest`. */
export const FIELD_LIMITS = { name: 100 } as const;

export function emptyRouteForm(): RouteFormValues {
  return { name: "", description: "" };
}

export function routeToForm(route: Route): RouteFormValues {
  return {
    name: route.name,
    description: route.description ?? "",
  };
}

export function toSubmitValues(values: RouteFormValues): RouteSubmitValues {
  const description = values.description.trim();
  return {
    // Di-trim, bukan dikirim apa adanya: partial unique index V005 memakai
    // `lower(name)`, sehingga "Rute Aceh " dan "Rute Aceh" akan tampil sebagai dua
    // baris berbeda yang sebenarnya bentrok — dan owner tak punya cara melihat bedanya.
    name: values.name.trim(),
    // Kosong dikirim sebagai field yang HILANG, bukan string kosong.
    ...(description ? { description } : {}),
  };
}
