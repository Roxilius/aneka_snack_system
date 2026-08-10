import type { Outlet, OutletProductPrice, OutletStatus } from "@anekasnack/types";
import type {
  OutletInsert,
  OutletPriceInsert,
  OutletPriceRow,
  OutletRow,
} from "../schema/outlets";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk Outlet & harga per-outlet.
 * SATU-SATUNYA titik mapping untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver) sehingga
 * bisa diuji di Node bersama `src/core/**`.
 */

/** Row → domain. Membuang field device-local (`synced`) yang bukan milik domain. */
export function outletToDomain(row: OutletRow): Outlet {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    city: row.city,
    provinceId: row.provinceId,
    // Kolom nullable → field opsional; `null` bukan bagian kontrak domain.
    provinceName: row.provinceName ?? undefined,
    code: row.code ?? undefined,
    contactPerson: row.contactPerson ?? undefined,
    contactPhone: row.contactPhone ?? undefined,
    latitude: row.latitude ?? undefined,
    longitude: row.longitude ?? undefined,
    // Kolom `text` polos di SQLite; vocabulary-nya dijaga backend + skema contracts.
    status: row.status as OutletStatus,
  };
}

export function outletsToDomain(rows: OutletRow[]): Outlet[] {
  return rows.map(outletToDomain);
}

/** Domain → row. `synced: true` karena sumbernya seed mock atau `/sync/pull`. */
export function outletToRow(outlet: Outlet): OutletInsert {
  return {
    id: outlet.id,
    code: outlet.code ?? null,
    name: outlet.name,
    address: outlet.address,
    city: outlet.city,
    provinceId: outlet.provinceId,
    provinceName: outlet.provinceName ?? null,
    contactPerson: outlet.contactPerson ?? null,
    contactPhone: outlet.contactPhone ?? null,
    latitude: outlet.latitude ?? null,
    longitude: outlet.longitude ?? null,
    status: outlet.status,
    synced: true,
  };
}

export function outletPriceToDomain(row: OutletPriceRow): OutletProductPrice {
  return {
    outletId: row.outletId,
    productId: row.productId,
    price: row.price,
    effectiveFrom: row.effectiveFrom ?? undefined,
  };
}

export function outletPricesToDomain(rows: OutletPriceRow[]): OutletProductPrice[] {
  return rows.map(outletPriceToDomain);
}

export function outletPriceToRow(price: OutletProductPrice): OutletPriceInsert {
  return {
    outletId: price.outletId,
    productId: price.productId,
    price: price.price,
    effectiveFrom: price.effectiveFrom ?? null,
  };
}
