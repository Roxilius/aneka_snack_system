import type { CustomerCreditBalance, Receivable } from "@anekasnack/types";
import { db } from "../client";
import { customerCreditBalances, receivables } from "../schema/receivables";
import {
  creditBalanceToRow,
  creditBalancesToDomain,
  receivableToRow,
  receivablesToDomain,
} from "../mappers/receivables.mapper";

/**
 * DAO cache piutang + saldo kredit per outlet.
 * KONTRAK: keluaran DAO adalah tipe DOMAIN, bukan row (lihat `catalog.dao.ts`).
 */
export const receivablesDao = {
  /** Query piutang yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  receivablesQuery() {
    return db.select().from(receivables);
  },

  /** Row hasil `receivablesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: receivablesToDomain,

  list(): Receivable[] {
    return receivablesToDomain(this.receivablesQuery().all());
  },

  creditBalancesQuery() {
    return db.select().from(customerCreditBalances);
  },

  creditBalancesToDomain,

  listCreditBalances(): CustomerCreditBalance[] {
    return creditBalancesToDomain(this.creditBalancesQuery().all());
  },

  upsertMany(items: Receivable[]): void {
    for (const receivable of items) {
      const row = receivableToRow(receivable);
      db.insert(receivables)
        .values(row)
        .onConflictDoUpdate({ target: receivables.outletId, set: row })
        .run();
    }
  },

  upsertCreditBalances(items: CustomerCreditBalance[]): void {
    for (const balance of items) {
      const row = creditBalanceToRow(balance);
      db.insert(customerCreditBalances)
        .values(row)
        .onConflictDoUpdate({ target: customerCreditBalances.outletId, set: row })
        .run();
    }
  },
};
