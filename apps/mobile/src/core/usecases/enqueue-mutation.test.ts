import { describe, expect, it } from "vitest";
import { enqueueMutation, type EnqueueMutationDeps } from "./enqueue-mutation";
import { pushOutbox } from "./push-outbox";
import { fakeFiles, fakeOutbox, fakeTransport, frozenClock, seqId } from "./fakes";

const NOW = "2026-07-29T12:00:00.000Z";

function setup() {
  const outbox = fakeOutbox();
  const deps: EnqueueMutationDeps = { outbox, clock: frozenClock(NOW), id: seqId() };
  return { deps, outbox };
}

describe("enqueueMutation", () => {
  it("mencatat entri pending lengkap dengan timestamp dari jam yang disuntik", () => {
    const { deps, outbox } = setup();

    const entry = enqueueMutation(deps, {
      entity: "RECEIPT",
      endpoint: "/api/receipts",
      method: "POST",
      payload: { invoiceId: "INV-1", amount: 50_000 },
    });

    expect(entry).toMatchObject({
      entity: "RECEIPT",
      endpoint: "/api/receipts",
      method: "POST",
      status: "pending",
      attempts: 0,
      lastError: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(outbox.rows.get(entry.clientId)).toEqual(entry);
  });

  it("meng-stringify payload sehingga pemanggil tidak perlu tahu bentuk simpanannya", () => {
    const { deps } = setup();

    const entry = enqueueMutation(deps, {
      entity: "ACTIVITY",
      endpoint: "/api/activities",
      method: "POST",
      payload: { outletId: "O-1", note: "kunjungan" },
    });

    expect(JSON.parse(entry.payload)).toEqual({ outletId: "O-1", note: "kunjungan" });
  });

  it("clientId dan idempotencyKey adalah dua id berbeda", () => {
    const { deps } = setup();

    const entry = enqueueMutation(deps, {
      entity: "OUTLET",
      endpoint: "/api/outlets",
      method: "POST",
      payload: {},
    });

    expect(entry.clientId).not.toBe(entry.idempotencyKey);
  });

  it("setiap mutasi mendapat idempotencyKey sendiri", () => {
    const { deps } = setup();
    const input = {
      entity: "OUTLET" as const,
      endpoint: "/api/outlets",
      method: "POST" as const,
      payload: {},
    };

    const a = enqueueMutation(deps, input);
    const b = enqueueMutation(deps, input);

    expect(a.idempotencyKey).not.toBe(b.idempotencyKey);
    expect(a.clientId).not.toBe(b.clientId);
  });
});

describe("enqueueMutation + pushOutbox", () => {
  it("mutasi yang di-antrikan terkirim membawa kunci yang sama persis", async () => {
    const { deps, outbox } = setup();
    const transport = fakeTransport();

    const entry = enqueueMutation(deps, {
      entity: "RECEIPT",
      endpoint: "/api/receipts",
      method: "POST",
      payload: { totalAmount: 25_000 },
    });
    await pushOutbox({ outbox, transport, files: fakeFiles(), clock: frozenClock(NOW) });

    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].idempotencyKey).toBe(entry.idempotencyKey);
    expect(outbox.rows.get(entry.clientId)?.status).toBe("synced");
  });
});
