/**
 * Discrepancy opname (API_CONTRACT §5.4): per (produk, kondisi),
 *   discrepancy = actualQty − systemQty.
 * Item dengan discrepancy ≠ 0 memicu movement ADJUSTMENT di server.
 */
import type { StockCondition, UUID } from "@anekasnack/types";

export interface OpnameCountInput {
  productId: UUID;
  condition: StockCondition;
  systemQty: number;
  actualQty: number;
}

export interface OpnameDiscrepancyLine extends OpnameCountInput {
  discrepancy: number;
}

export function computeOpnameDiscrepancies(
  items: readonly OpnameCountInput[],
): OpnameDiscrepancyLine[] {
  return items.map((it) => ({
    ...it,
    discrepancy: Math.round(it.actualQty) - Math.round(it.systemQty),
  }));
}

/** Item yang butuh penyesuaian stok (discrepancy ≠ 0). */
export function opnameAdjustments(
  items: readonly OpnameCountInput[],
): OpnameDiscrepancyLine[] {
  return computeOpnameDiscrepancies(items).filter((l) => l.discrepancy !== 0);
}
