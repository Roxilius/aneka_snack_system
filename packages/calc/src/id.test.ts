import { describe, expect, it, vi, afterEach } from "vitest";
import { uuid } from "./id";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uuid", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menghasilkan format UUID v4 yang sah", () => {
    expect(uuid()).toMatch(V4);
  });

  it("tidak pernah mengulang nilai dalam satu batch", () => {
    const keys = new Set(Array.from({ length: 1000 }, () => uuid()));
    expect(keys.size).toBe(1000);
  });

  it("memakai crypto.randomUUID bila tersedia", () => {
    const randomUUID = vi.fn(() => "11111111-1111-4111-8111-111111111111");
    vi.stubGlobal("crypto", { randomUUID });
    expect(uuid()).toBe("11111111-1111-4111-8111-111111111111");
    expect(randomUUID).toHaveBeenCalledOnce();
  });

  it("fallback tetap v4 valid saat crypto.randomUUID tidak ada", () => {
    vi.stubGlobal("crypto", {});
    expect(uuid()).toMatch(V4);
  });
});
