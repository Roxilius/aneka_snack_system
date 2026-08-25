import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OutboxEntry } from "@/src/core/types";

/**
 * Adapter ini adalah pengganti jalur lama "DAO disuntik langsung sebagai port".
 * Yang diuji: port benar-benar meneruskan ke DAO tanpa menyunting entri — terutama
 * `idempotencyKey`, satu-satunya hal yang membuat retry push aman (§3).
 */
vi.mock("@/src/db/dao", () => ({
  outboxDao: { listAll: vi.fn(() => []), enqueue: vi.fn(), update: vi.fn() },
}));

const { outboxDao } = await import("@/src/db/dao");
const { outboxAdapter } = await import("./outbox");

const entry: OutboxEntry = {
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
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("outboxAdapter", () => {
  it("meneruskan entri ke DAO apa adanya saat enqueue", () => {
    outboxAdapter.enqueue(entry);
    expect(outboxDao.enqueue).toHaveBeenCalledWith(entry);
  });

  it("meneruskan entri ke DAO apa adanya saat update (retry tak mengganti kunci)", () => {
    outboxAdapter.update({ ...entry, attempts: 2 });
    expect(outboxDao.update).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: entry.idempotencyKey, attempts: 2 }),
    );
  });

  it("membaca antrian lewat DAO", () => {
    vi.mocked(outboxDao.listAll).mockReturnValueOnce([entry]);
    expect(outboxAdapter.listAll()).toEqual([entry]);
  });
});
