import type { Invoice } from "@anekasnack/types";
import { db } from "../client";
import { invoices } from "../schema/invoices";
import { invoiceToRow, invoicesToDomain } from "../mappers/invoices.mapper";

/**
 * DAO cache invoice outstanding. `items` disimpan sebagai JSON string; terjemahannya
 * (termasuk pembacaan JSON yang defensif) ada di `mappers/invoices.mapper.ts`.
 *
 * KONTRAK: keluaran DAO adalah tipe DOMAIN (`Invoice`), bukan `InvoiceRow`. Versi
 * sebelumnya menyebar `...row` sehingga kolom device-local `synced` ikut terbawa ke
 * objek domain tanpa ada yang menyadarinya — persis yang dicegah lapisan mapper.
 */
export const invoicesDao = {
  /** Query invoice yang BELUM dieksekusi — bentuk yang dibutuhkan `useLiveQuery`. */
  invoicesQuery() {
    return db.select().from(invoices);
  },

  /** Row hasil `invoicesQuery()` → domain. Dipakai hook reaktif. */
  toDomain: invoicesToDomain,

  list(): Invoice[] {
    return invoicesToDomain(this.invoicesQuery().all());
  },

  upsertMany(items: Invoice[]): void {
    for (const invoice of items) {
      const row = invoiceToRow(invoice);
      db.insert(invoices).values(row).onConflictDoUpdate({ target: invoices.id, set: row }).run();
    }
  },

  count(): number {
    return this.invoicesQuery().all().length;
  },
};
