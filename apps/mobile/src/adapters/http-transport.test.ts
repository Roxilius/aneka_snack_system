import { beforeEach, describe, expect, it, vi } from "vitest";
import { PermanentDispatchError } from "@/src/core/errors";
import type { OutboxEntry } from "@/src/core/types";

/**
 * Adapter ini adalah satu-satunya tempat payload outbox berubah dari string menjadi objek.
 * Sebelumnya `JSON.parse` dipanggil tanpa penjagaan, sehingga baris cache yang rusak
 * melempar `SyntaxError` — dan `pushOutbox` tak punya cara membedakannya dari gangguan
 * jaringan, jadi entri itu diulang lima kali yang pasti gagal semuanya.
 *
 * `services/http` di-mock supaya test tetap murni Node, tanpa jaringan.
 */
vi.mock("@/src/services/http/client", () => ({ apiFetch: vi.fn(async () => ({})) }));

const { apiFetch } = await import("@/src/services/http/client");
const { httpTransport, mockTransport } = await import("./http-transport");

function entry(over: Partial<OutboxEntry> = {}): OutboxEntry {
  return {
    clientId: "C1",
    entity: "ACTIVITY",
    endpoint: "/api/activities",
    method: "POST",
    idempotencyKey: "K1",
    payload: JSON.stringify({ total: 10_000 }),
    status: "pending",
    attempts: 0,
    lastError: null,
    photoTripId: null,
    createdAt: "2026-07-29T01:00:00.000Z",
    updatedAt: "2026-07-29T01:00:00.000Z",
    ...over,
  };
}

beforeEach(() => {
  vi.mocked(apiFetch).mockClear();
});

describe("httpTransport", () => {
  it("meneruskan endpoint, method, body, dan idempotencyKey milik entri", async () => {
    await httpTransport.dispatch(
      entry({ endpoint: "/api/receipts", method: "PUT", idempotencyKey: "K-XYZ" }),
    );

    expect(apiFetch).toHaveBeenCalledTimes(1);
    const [path, , options] = vi.mocked(apiFetch).mock.calls[0];
    expect(path).toBe("/api/receipts");
    expect(options).toMatchObject({
      method: "PUT",
      body: { total: 10_000 },
      idempotencyKey: "K-XYZ",
    });
  });

  it("payload rusak → PermanentDispatchError, bukan SyntaxError yang tersamar", async () => {
    await expect(httpTransport.dispatch(entry({ payload: "{bukan json" }))).rejects.toBeInstanceOf(
      PermanentDispatchError,
    );
  });

  it("payload rusak tidak pernah dikirim ke jaringan", async () => {
    await expect(httpTransport.dispatch(entry({ payload: "" }))).rejects.toThrow();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("pesannya menyebut entri yang bermasalah agar bisa ditelusuri", async () => {
    await expect(
      httpTransport.dispatch(entry({ clientId: "C-99", entity: "RECEIPT", payload: "<<rusak>>" })),
    ).rejects.toThrow(/C-99.*RECEIPT/);
  });

  it("kegagalan jaringan diteruskan apa adanya — tetap boleh di-retry", async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(new Error("jaringan putus"));

    const err = await httpTransport.dispatch(entry()).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(PermanentDispatchError);
  });
});

describe("mockTransport", () => {
  it("tidak menyentuh jaringan — entri melewati jalur data yang sama", async () => {
    await mockTransport.dispatch(entry());
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
