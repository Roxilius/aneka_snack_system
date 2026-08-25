import { describe, expect, it } from "vitest";
import { MAX_ATTEMPTS, pushOutbox, type PushOutboxDeps } from "./push-outbox";
import {
  failingTransport,
  fakeFiles,
  fakeOutbox,
  fakeTransport,
  frozenClock,
  makeEntry,
  partialTransport,
  permanentlyFailingTransport,
} from "./fakes";
import { PermanentDispatchError } from "../errors";
import type { OutboxEntry } from "../types";

const NOW = "2026-07-29T12:00:00.000Z";

function setup(seed: OutboxEntry[], over: Partial<PushOutboxDeps> = {}) {
  const outbox = fakeOutbox(seed);
  const transport = fakeTransport();
  const files = fakeFiles();
  const deps: PushOutboxDeps = { outbox, transport, files, clock: frozenClock(NOW), ...over };
  return { deps, outbox, transport, files };
}

describe("pushOutbox — urutan", () => {
  it("mengirim sesuai urutan dependency entity (§15.3), bukan urutan penyimpanan", async () => {
    const { deps, transport } = setup([
      makeEntry({ clientId: "c-checkout", entity: "CHECKOUT" }),
      makeEntry({ clientId: "c-outlet", entity: "OUTLET" }),
      makeEntry({ clientId: "c-receipt", entity: "RECEIPT" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.clientId)).toEqual(["c-outlet", "c-receipt", "c-checkout"]);
  });

  it("entity sama diurutkan berdasarkan createdAt", async () => {
    const { deps, transport } = setup([
      makeEntry({ clientId: "b", entity: "ACTIVITY", createdAt: "2026-07-29T02:00:00.000Z" }),
      makeEntry({ clientId: "a", entity: "ACTIVITY", createdAt: "2026-07-29T01:00:00.000Z" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.clientId)).toEqual(["a", "b"]);
  });

  /**
   * Dokumen turunan tak boleh mendahului induknya. `TITIP_PICKUP` menunjuk `titipId`, jadi
   * mengirimnya sebelum `TITIP` berarti mengambil dari titipan yang belum tercipta — 404
   * PERMANEN, bukan gangguan sesaat yang membaik bila diulang.
   *
   * Diuji dengan `createdAt` yang justru TERBALIK: pengambilan dicatat lebih dulu di
   * perangkat (sales membuka layar titipan sebelum menitip lagi), dan urutan entity harus
   * tetap menang atas urutan waktu.
   */
  it("TITIP_PICKUP dikirim SESUDAH TITIP meski dicatat lebih dulu", async () => {
    const { deps, transport } = setup([
      makeEntry({
        clientId: "ambil",
        entity: "TITIP_PICKUP",
        createdAt: "2026-07-29T01:00:00.000Z",
      }),
      makeEntry({ clientId: "titip", entity: "TITIP", createdAt: "2026-07-29T05:00:00.000Z" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.clientId)).toEqual(["titip", "ambil"]);
  });

  it("CARGO_PICKUP dikirim SESUDAH TOPUP_REQUEST", async () => {
    const { deps, transport } = setup([
      makeEntry({ clientId: "ambil-cargo", entity: "CARGO_PICKUP" }),
      makeEntry({ clientId: "minta", entity: "TOPUP_REQUEST" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.clientId)).toEqual(["minta", "ambil-cargo"]);
  });

  /**
   * Aturan STOK, dan inilah yang paling mudah rusak saat entity berikutnya ditambahkan:
   * barang harus tercatat MASUK van sebelum dokumen penjualan mengurangi van yang sama,
   * dan titip (keluar van) menyusul sesudahnya. Terbalik, penjualan yang sah di lapangan
   * ditolak 422 STOCK_INSUFFICIENT hanya karena urutan pengirimannya.
   */
  it("stok masuk van mendahului penjualan; titip menyusul sesudahnya", async () => {
    const { deps, transport } = setup([
      makeEntry({ clientId: "titip", entity: "TITIP" }),
      makeEntry({ clientId: "jual", entity: "RECEIPT" }),
      makeEntry({ clientId: "ambil-cargo", entity: "CARGO_PICKUP" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.clientId)).toEqual(["ambil-cargo", "jual", "titip"]);
  });

  it("entity tak dikenal ditaruh paling belakang — tidak dibuang diam-diam", async () => {
    const { deps, transport } = setup([
      makeEntry({ clientId: "aneh", entity: "ENTITY_BARU" }),
      makeEntry({ clientId: "outlet", entity: "OUTLET" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.clientId)).toEqual(["outlet", "aneh"]);
  });

  it("hanya memproses status pending", async () => {
    const { deps, transport } = setup([
      makeEntry({ clientId: "sudah", status: "synced" }),
      makeEntry({ clientId: "parkir", status: "needs_review" }),
      makeEntry({ clientId: "antre", status: "pending" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.clientId)).toEqual(["antre"]);
  });
});

describe("pushOutbox — sukses", () => {
  it("menandai synced, membersihkan lastError, dan memakai jam yang disuntik", async () => {
    const { deps, outbox } = setup([makeEntry({ clientId: "c1", lastError: "gagal sebelumnya" })]);

    const result = await pushOutbox(deps);

    expect(outbox.rows.get("c1")).toMatchObject({
      status: "synced",
      lastError: null,
      updatedAt: NOW,
    });
    expect(result).toEqual({ synced: 1, retrying: 0, needsReview: 0, ditahan: 0 });
  });
});

describe("pushOutbox — kegagalan", () => {
  it("menaikkan attempts dan tetap pending agar dicoba lagi", async () => {
    const { deps, outbox } = setup([makeEntry({ clientId: "c1", attempts: 1 })], {
      transport: failingTransport("jaringan putus"),
    });

    const result = await pushOutbox(deps);

    expect(outbox.rows.get("c1")).toMatchObject({
      status: "pending",
      attempts: 2,
      lastError: "jaringan putus",
    });
    expect(result).toEqual({ synced: 0, retrying: 1, needsReview: 0, ditahan: 0 });
  });

  it(`memarkir sebagai needs_review setelah ${MAX_ATTEMPTS} percobaan`, async () => {
    const { deps, outbox } = setup([makeEntry({ clientId: "c1", attempts: MAX_ATTEMPTS - 1 })], {
      transport: failingTransport(),
    });

    const result = await pushOutbox(deps);

    expect(outbox.rows.get("c1")).toMatchObject({
      status: "needs_review",
      attempts: MAX_ATTEMPTS,
    });
    expect(result).toEqual({ synced: 0, retrying: 0, needsReview: 1, ditahan: 0 });
  });

  it("memarkir SEGERA saat kegagalannya permanen — tanpa menghabiskan sisa percobaan", async () => {
    // Payload rusak tidak akan membaik pada percobaan kedua sampai kelima; menahannya
    // di antrean hanya menunda entri lain dan menyamarkan sebabnya sebagai "gagal jaringan".
    const { deps, outbox } = setup([makeEntry({ clientId: "c1", attempts: 0 })], {
      transport: permanentlyFailingTransport("payload tidak bisa dibaca"),
    });

    const result = await pushOutbox(deps);

    expect(outbox.rows.get("c1")).toMatchObject({
      status: "needs_review",
      attempts: 1,
      lastError: "payload tidak bisa dibaca",
    });
    expect(result).toEqual({ synced: 0, retrying: 0, needsReview: 1, ditahan: 0 });
  });

  it("kegagalan permanen satu entri tidak menghentikan sisanya", async () => {
    const { deps, outbox } = setup(
      [
        makeEntry({ clientId: "rusak", entity: "OUTLET" }),
        makeEntry({ clientId: "sehat", entity: "ACTIVITY" }),
      ],
      {
        transport: {
          dispatch: async (entry) => {
            if (entry.clientId === "rusak") throw new PermanentDispatchError("payload rusak");
          },
        },
      },
    );

    const result = await pushOutbox(deps);

    expect(outbox.rows.get("rusak")?.status).toBe("needs_review");
    expect(outbox.rows.get("sehat")?.status).toBe("synced");
    expect(result).toEqual({ synced: 1, retrying: 0, needsReview: 1, ditahan: 0 });
  });

  it("kegagalan satu entri tidak menghentikan sisanya", async () => {
    const { deps, outbox } = setup(
      [
        makeEntry({ clientId: "outlet", entity: "OUTLET" }),
        makeEntry({ clientId: "rusak", entity: "ACTIVITY" }),
        makeEntry({ clientId: "receipt", entity: "RECEIPT" }),
      ],
      { transport: partialTransport(["rusak"]) },
    );

    const result = await pushOutbox(deps);

    expect(outbox.rows.get("outlet")?.status).toBe("synced");
    expect(outbox.rows.get("receipt")?.status).toBe("synced");
    expect(outbox.rows.get("rusak")?.status).toBe("pending");
    expect(result).toEqual({ synced: 2, retrying: 1, needsReview: 0, ditahan: 0 });
  });
});

describe("pushOutbox — invariant idempotensi", () => {
  it("TIDAK PERNAH mengganti idempotencyKey saat retry", async () => {
    // Inti keamanan offline-first: perangkat bisa kehilangan sinyal SETELAH server
    // memproses tapi SEBELUM respons diterima. Retry dengan kunci sama = server
    // mengembalikan respons tersimpan. Kunci baru = transaksi tercatat dua kali.
    const seed = makeEntry({ clientId: "c1", idempotencyKey: "KUNCI-ASLI" });
    const { deps, outbox } = setup([seed], { transport: failingTransport() });

    await pushOutbox(deps);
    await pushOutbox(deps);
    await pushOutbox(deps);

    const entry = outbox.rows.get("c1");
    expect(entry?.idempotencyKey).toBe("KUNCI-ASLI");
    expect(entry?.attempts).toBe(3);
  });

  it("mengirim idempotencyKey milik tiap entri, bukan kunci bersama", async () => {
    const { deps, transport } = setup([
      makeEntry({ clientId: "a", entity: "OUTLET", idempotencyKey: "K-A" }),
      makeEntry({ clientId: "b", entity: "ACTIVITY", idempotencyKey: "K-B" }),
    ]);

    await pushOutbox(deps);

    expect(transport.sent.map((e) => e.idempotencyKey)).toEqual(["K-A", "K-B"]);
  });
});
