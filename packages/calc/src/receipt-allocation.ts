/**
 * Alokasi pembayaran multi-invoice FIFO oldest-first (API_CONTRACT §8.5).
 * Otoritas final tetap server; ini untuk pratinjau alokasi & konsistensi offline.
 */
import type { ISODateString, Rupiah, UUID } from "@anekasnack/types";

export interface AllocatableInvoice {
  invoiceId: UUID;
  issuedAt: ISODateString;
  outstanding: Rupiah;
}

export interface AllocationLine {
  invoiceId: UUID;
  allocatedAmount: Rupiah;
  /** Sisa outstanding invoice setelah alokasi ini. */
  remainingOutstanding: Rupiah;
  status: "PAID" | "PARTIAL" | "UNPAID";
}

export interface AllocationResult {
  allocations: AllocationLine[];
  totalAllocated: Rupiah;
  /** Kelebihan bayar yang tak teralokasi (harus 0 pada input valid). */
  unallocated: Rupiah;
}

/**
 * Alokasikan `payAmount` ke daftar invoice, urut `issuedAt` ASC (FIFO).
 * Loop: alokasi `min(remaining, invoice.outstanding)`; stop saat remaining 0.
 */
export function allocateReceiptFifo(
  invoices: readonly AllocatableInvoice[],
  payAmount: Rupiah,
): AllocationResult {
  const sorted = [...invoices].sort((a, b) => a.issuedAt.localeCompare(b.issuedAt));
  let remaining = Math.max(0, Math.round(payAmount));
  const allocations: AllocationLine[] = [];

  for (const inv of sorted) {
    const outstanding = Math.max(0, Math.round(inv.outstanding));
    const allocated = Math.min(remaining, outstanding);
    const remainingOutstanding = outstanding - allocated;
    if (allocated > 0) {
      allocations.push({
        invoiceId: inv.invoiceId,
        allocatedAmount: allocated,
        remainingOutstanding,
        status: remainingOutstanding === 0 ? "PAID" : "PARTIAL",
      });
      remaining -= allocated;
    }
    if (remaining === 0) break;
  }

  const totalAllocated = allocations.reduce((a, l) => a + l.allocatedAmount, 0);
  return { allocations, totalAllocated, unallocated: remaining };
}
