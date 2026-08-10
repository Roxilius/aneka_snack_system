import type { Product } from "@anekasnack/types";
import type { ProductInsert, ProductRow } from "../schema/catalog";

/**
 * Terjemahan bentuk TABEL ⇄ bentuk DOMAIN untuk entity Product.
 *
 * SATU-SATUNYA titik mapping untuk entity ini (FE-DOMAIN-LAYERING). Tanpa lapisan
 * ini `ProductRow` — tipe yang di-infer Drizzle dari skema SQLite — bocor sampai ke
 * layar, sehingga mengganti nama kolom akan memecahkan UI. Layar hanya boleh kenal
 * `Product` dari `@anekasnack/types` (BASE yang mengikuti DTO backend).
 *
 * File ini sengaja MURNI: hanya impor tipe, tidak menyentuh `db/client` maupun
 * driver, sehingga bisa diuji di Node bersama `src/core/**`.
 */

/** Row → domain. Membuang field device-local (`synced`) yang bukan milik domain. */
export function productToDomain(row: ProductRow): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    categoryId: row.categoryId,
    // Kolom nullable → field opsional. `null` bukan bagian kontrak domain.
    categoryName: row.categoryName ?? undefined,
    basePrice: row.basePrice,
    unit: row.unit,
    lowStockThreshold: row.lowStockThreshold,
    isActive: row.isActive,
  };
}

export function productsToDomain(rows: ProductRow[]): Product[] {
  return rows.map(productToDomain);
}

/** Domain → row. `synced: true` karena sumbernya seed mock atau `/sync/pull`. */
export function productToRow(product: Product): ProductInsert {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    categoryId: product.categoryId,
    categoryName: product.categoryName ?? null,
    basePrice: product.basePrice,
    unit: product.unit,
    lowStockThreshold: product.lowStockThreshold,
    isActive: product.isActive,
    synced: true,
  };
}
