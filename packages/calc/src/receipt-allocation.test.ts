import { describe, expect, it } from "vitest";
import fixtures from "../fixtures/receipt-allocation.fixtures.json";
import { allocateReceiptFifo, type AllocatableInvoice } from "./receipt-allocation";

describe("allocateReceiptFifo — golden fixtures (§8.5)", () => {
  for (const fx of fixtures) {
    it(fx.name, () => {
      const result = allocateReceiptFifo(fx.invoices as AllocatableInvoice[], fx.payAmount);
      expect(result.totalAllocated).toBe(fx.expected.totalAllocated);
      expect(result.unallocated).toBe(fx.expected.unallocated);
      expect(result.allocations).toEqual(fx.expected.allocations);
    });
  }
});

describe("allocateReceiptFifo — properti", () => {
  it("total teralokasi tak pernah melebihi pembayaran", () => {
    const invs: AllocatableInvoice[] = [
      { invoiceId: "A", issuedAt: "2026-01-01T00:00:00", outstanding: 100 },
      { invoiceId: "B", issuedAt: "2026-01-02T00:00:00", outstanding: 100 },
    ];
    const r = allocateReceiptFifo(invs, 150);
    expect(r.totalAllocated).toBe(150);
    expect(r.totalAllocated + r.unallocated).toBe(150);
  });

  it("pembayaran nol menghasilkan tanpa alokasi", () => {
    const r = allocateReceiptFifo(
      [{ invoiceId: "A", issuedAt: "2026-01-01T00:00:00", outstanding: 100 }],
      0,
    );
    expect(r.allocations).toHaveLength(0);
    expect(r.unallocated).toBe(0);
  });
});
