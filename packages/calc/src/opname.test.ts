import { describe, expect, it } from "vitest";
import { computeOpnameDiscrepancies, opnameAdjustments, type OpnameCountInput } from "./opname";

const items: OpnameCountInput[] = [
  { productId: "P1", condition: "GOOD", systemQty: 1250, actualQty: 1200 },
  { productId: "P2", condition: "OBBF", systemQty: 30, actualQty: 30 },
  { productId: "P3", condition: "SPOILED", systemQty: 3, actualQty: 5 },
];

describe("computeOpnameDiscrepancies (§5.4)", () => {
  it("discrepancy = actual − system", () => {
    const r = computeOpnameDiscrepancies(items);
    expect(r.map((x) => x.discrepancy)).toEqual([-50, 0, 2]);
  });
});

describe("opnameAdjustments", () => {
  it("hanya item discrepancy ≠ 0", () => {
    const r = opnameAdjustments(items);
    expect(r.map((x) => x.productId)).toEqual(["P1", "P3"]);
  });
});
