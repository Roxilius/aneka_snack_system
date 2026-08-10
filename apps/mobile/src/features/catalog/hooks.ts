import { useMemo } from "react";
import type { Product } from "@anekasnack/types";
import { catalogDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";

/**
 * Reaktif: produk dari cache SQLite (di-seed mock / di-upsert sync). Screen → hook → DAO.
 *
 * Return type di-anotasi EKSPLISIT `Product[]` supaya bentuk tabel tidak bisa bocor ke
 * layar lewat inferensi — layar hanya kenal tipe domain, bukan skema SQLite.
 */
export function useProducts(): { data: Product[] } {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  return { data: useMemo(() => catalogDao.toDomain(data), [data]) };
}
