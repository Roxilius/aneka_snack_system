import { describe, expect, it } from "vitest";
import type { OutboxEntry } from "@/src/core/types";
import type { OutboxRow } from "../schema/outbox";
import { outboxToDomain, outboxToDomainList, outboxToRow } from "./outbox.mapper";

function makeRow(over: Partial<OutboxRow> = {}): OutboxRow {
  return {
    clientId: "11111111-1111-4111-8111-111111111111",
    entity: "RECEIPT",
    endpoint: "/receipts",
    method: "POST",
    idempotencyKey: "22222222-2222-4222-8222-222222222222",
    payload: '{"amount":50000}',
    status: "pending",
    attempts: 0,
    lastError: null,
    photoTripId: null,
    createdAt: "2026-07-30T02:00:00Z",
    updatedAt: "2026-07-30T02:00:00Z",
    ...over,
  };
}

describe("outboxToDomain", () => {
  it("memetakan seluruh field entri", () => {
    expect(outboxToDomain(makeRow())).toEqual({
      clientId: "11111111-1111-4111-8111-111111111111",
      entity: "RECEIPT",
      endpoint: "/receipts",
      method: "POST",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      payload: '{"amount":50000}',
      status: "pending",
      attempts: 0,
      lastError: null,
      photoTripId: null,
      createdAt: "2026-07-30T02:00:00Z",
      updatedAt: "2026-07-30T02:00:00Z",
    });
  });

  it("mempertahankan lastError agar entri needs_review bisa ditinjau", () => {
    const domain = outboxToDomain(
      makeRow({ status: "needs_review", attempts: 5, lastError: "HTTP 500" }),
    );
    expect(domain.status).toBe("needs_review");
    expect(domain.lastError).toBe("HTTP 500");
  });

  it("memetakan daftar dengan urutan terjaga", () => {
    expect(
      outboxToDomainList([makeRow({ clientId: "A" }), makeRow({ clientId: "B" })]).map(
        (e) => e.clientId,
      ),
    ).toEqual(["A", "B"]);
  });
});

describe("outboxToRow", () => {
  it("TIDAK pernah mengganti idempotencyKey saat entri ditulis ulang", () => {
    // Retry harus membawa kunci yang SAMA — kalau tidak, server tak bisa mengenali
    // duplikat dan satu invoice bisa jadi dua (API_CONTRACT §3).
    const entry: OutboxEntry = outboxToDomain(makeRow());
    const retried: OutboxEntry = { ...entry, attempts: 3, status: "pending" };
    expect(outboxToRow(retried).idempotencyKey).toBe(entry.idempotencyKey);
  });

  it("row → domain → row mempertahankan seluruh field", () => {
    const row = makeRow();
    expect(outboxToRow(outboxToDomain(row))).toEqual(row);
  });
});
