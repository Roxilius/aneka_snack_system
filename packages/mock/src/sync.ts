/** Bundle agregat `/sync/pull` mock (§15.1) — dirakit dari fixtures BASE. */
import type { SyncPullResponse } from "@anekasnack/types";
import { IDS } from "./ids";
import { mockOutletPrices, mockOutlets, mockProducts } from "./master";
import { mockCreditBalances, mockOutstandingInvoices, mockReceivables } from "./sales";

const outletsAssigned = mockOutlets.filter((o) => o.status === "ACTIVE");
const assignedIds = new Set(outletsAssigned.map((o) => o.id));

export const mockSyncPull: SyncPullResponse = {
  syncedAt: "2026-05-27T08:00:00",
  products: mockProducts,
  outletsAssigned,
  /**
   * Hanya harga milik outlet yang benar-benar dikirim. Server merakit bundle ini
   * dari price code (§4.6) lalu MERATAKANNYA per (outlet, produk); mengirim harga
   * outlet yang tidak ada di `outletsAssigned` berarti mengisi cache sales dengan
   * baris yang tak pernah bisa dipakai — dan menyembunyikan bug perakitannya.
   */
  outletProductPrices: mockOutletPrices.filter((p) => assignedIds.has(p.outletId)),
  activeTrip: {
    id: IDS.tripAceh,
    routeId: IDS.routeAceh,
    outletsInRoute: [IDS.outletSumber, IDS.outletMaju],
  },
  outstandingInvoices: mockOutstandingInvoices,
  receivables: mockReceivables,
  customerCreditBalances: mockCreditBalances,
};
