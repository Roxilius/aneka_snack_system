import type { StockCondition, Swap, SwapItem } from "@anekasnack/types";
import type { SwapInsert, SwapRow } from "../schema/swaps";
import { parseJsonArray } from "./json";

/**
 * Terjemahan bentuk TABEL ⇄ DOMAIN untuk tukar barang (§11.5). SATU-SATUNYA titik mapping
 * untuk entity ini — lihat catatan di `catalog.mapper.ts`.
 *
 * File ini MURNI (hanya impor tipe, tak menyentuh `db/client` maupun driver).
 *
 * `synced` PARAMETER, seperti mapper dokumen lapangan lain: penukaran yang lahir dari layar
 * Tukar barang belum ada di server, dan layar harus bisa mengatakannya.
 */

/** Zona jatuh-balik untuk baris cache yang tak membawa `createdTz` — lihat invoices.mapper. */
const DEFAULT_CREATED_TZ = "Asia/Jakarta";

/**
 * Baris tukar dari kolom JSON.
 *
 * <b>Kondisi yang tak dikenali dibuang seluruh barisnya</b>, tidak diam-diam dijadikan
 * `GOOD`: baris cache yang rusak lalu tampil sebagai barang layak jual akan membuat layar
 * menawarkan penukaran atas barang yang tak pernah ada kondisinya. Membuang lebih jujur
 * daripada menebak, dan barisnya toh masih utuh di server.
 */
function bacaBaris(raw: string | null | undefined): SwapItem[] {
  const KONDISI: StockCondition[] = ["GOOD", "OBBF", "SPOILED"];
  return parseJsonArray<Record<string, unknown>>(raw).flatMap((item) => {
    const productId = item["productId"];
    const qty = item["qty"];
    const condition = item["returnedCondition"];
    if (typeof productId !== "string" || typeof qty !== "number") return [];
    if (!KONDISI.includes(condition as StockCondition)) return [];
    return [{ productId, qty, returnedCondition: condition as StockCondition }];
  });
}

export function swapToDomain(row: SwapRow): Swap {
  return {
    id: row.id,
    quotationId: row.quotationId,
    quotationDocNo: row.quotationDocNo,
    activityId: row.activityId,
    outletId: row.outletId,
    tripId: row.tripId,
    notes: row.notes,
    createdAt: row.createdAt,
    createdTz: row.createdTz ?? DEFAULT_CREATED_TZ,
    items: bacaBaris(row.items),
    photoUrls: parseJsonArray<string>(row.photoUrls),
  };
}

export function swapsToDomain(rows: SwapRow[]): Swap[] {
  return rows.map(swapToDomain);
}

export function swapToRow(swap: Swap, synced = true): SwapInsert {
  return {
    id: swap.id,
    quotationId: swap.quotationId,
    quotationDocNo: swap.quotationDocNo ?? null,
    activityId: swap.activityId ?? null,
    outletId: swap.outletId ?? null,
    tripId: swap.tripId ?? null,
    notes: swap.notes ?? null,
    createdAt: swap.createdAt ?? null,
    createdTz: swap.createdTz,
    // Daftar kosong disimpan sebagai NULL — bentuk yang sudah dipakai kolom opsional lain.
    items: swap.items.length > 0 ? JSON.stringify(swap.items) : null,
    photoUrls: swap.photoUrls.length > 0 ? JSON.stringify(swap.photoUrls) : null,
    synced,
  };
}
