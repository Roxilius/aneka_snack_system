/** Skema boundary agregat `GET /api/sync/pull` (§15.1). Divalidasi penuh di mobile. */
import { z } from "zod";
import { rupiahSchema, uuidSchema } from "./common";
import {
  customerCreditBalanceSchema,
  invoiceSchema,
  outletSchema,
  productSchema,
  receivableSchema,
} from "./domain";

/**
 * Harga per (outlet, produk) yang sudah DIRATAKAN server dari price code (§4.6).
 *
 * Skemanya hidup di sini, bukan di `domain.ts`, karena ia bukan lagi entity master:
 * backend merakitnya (outlet → price code → item, jatuh ke `basePrice` bila produknya
 * tak terdaftar) khusus untuk cache mobile. Bentuknya sengaja tidak berubah saat model
 * harga berganti — memindahkan aturan fallback ke perangkat sales berarti menaruh
 * logika uang di tempat yang paling lambat diperbaiki saat ia salah.
 */
export const outletProductPriceSchema = z.object({
  outletId: uuidSchema,
  productId: uuidSchema,
  price: rupiahSchema,
  /** Peninggalan model lama; dipertahankan opsional agar cache SQLite mobile tak bermigrasi. */
  effectiveFrom: z.string().optional(),
});

export const syncActiveTripSchema = z.object({
  id: uuidSchema,
  routeId: uuidSchema,
  outletsInRoute: z.array(uuidSchema),
});

export const syncPullSchema = z.object({
  syncedAt: z.string(),
  products: z.array(productSchema),
  outletsAssigned: z.array(outletSchema),
  outletProductPrices: z.array(outletProductPriceSchema),
  activeTrip: syncActiveTripSchema.nullable(),
  outstandingInvoices: z.array(invoiceSchema),
  receivables: z.array(receivableSchema),
  customerCreditBalances: z.array(customerCreditBalanceSchema),
});

/** Bentuk hasil pull yang sudah tervalidasi — dipakai port sync di mobile. */
export type SyncPullData = z.infer<typeof syncPullSchema>;
