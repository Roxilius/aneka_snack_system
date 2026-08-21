import { describe, expect, it } from "vitest";
import { cargoVarianceLines, computeCargoVariances, type CargoQtyLine } from "./cargo";

const shipped: CargoQtyLine[] = [
  { productId: "P1", condition: "GOOD", qty: 60 },
  { productId: "P2", condition: "GOOD", qty: 20 },
  { productId: "P3", condition: "OBBF", qty: 10 },
];

const received: CargoQtyLine[] = [
  { productId: "P1", condition: "GOOD", qty: 50 },
  { productId: "P2", condition: "GOOD", qty: 25 },
  { productId: "P3", condition: "OBBF", qty: 10 },
];

describe("computeCargoVariances (§6.2)", () => {
  it("variance = terima − kirim: kurang negatif, lebih positif, sama nol", () => {
    const r = computeCargoVariances(shipped, received);
    expect(r.map((x) => x.variance)).toEqual([-10, 5, 0]);
  });

  it("membawa KEDUA sisi angkanya, bukan hanya selisihnya", () => {
    const [pertama] = computeCargoVariances(shipped, received);
    expect(pertama).toEqual({
      productId: "P1",
      condition: "GOOD",
      shippedQty: 60,
      receivedQty: 50,
      variance: -10,
    });
  });

  /**
   * Baris yang dikirim tapi tidak diterima sama sekali adalah selisih TERBESAR-nya.
   * Membuangnya karena tak ada di sisi terima berarti membuang justru kegagalan
   * terburuk, dan tak ada yang terlihat salah.
   */
  it("dikirim tapi tidak diterima sama sekali tetap jadi baris (terima 0)", () => {
    const r = computeCargoVariances(shipped, [received[0]!]);
    expect(r).toHaveLength(3);
    expect(r[1]).toMatchObject({ productId: "P2", shippedQty: 20, receivedQty: 0, variance: -20 });
  });

  it("diterima tapi tak pernah dikirim tetap jadi baris (kirim 0)", () => {
    const r = computeCargoVariances(
      [shipped[0]!],
      [...received.slice(0, 1), { productId: "PX", condition: "GOOD", qty: 7 }],
    );
    expect(r.at(-1)).toEqual({
      productId: "PX",
      condition: "GOOD",
      shippedQty: 0,
      receivedQty: 7,
      variance: 7,
    });
  });

  /** Produk sama, kondisi beda = dua baris: GOOD dan SPOILED tidak saling menutupi. */
  it("kondisi membedakan baris", () => {
    const r = computeCargoVariances(
      [{ productId: "P1", condition: "GOOD", qty: 10 }],
      [{ productId: "P1", condition: "SPOILED", qty: 10 }],
    );
    expect(r.map((x) => [x.condition, x.variance])).toEqual([
      ["GOOD", -10],
      ["SPOILED", 10],
    ]);
  });

  /** Dua kardus produk yang sama adalah SATU baris — packing list bukan ledger. */
  it("baris (produk, kondisi) yang sama digabung lebih dulu di kedua sisi", () => {
    const r = computeCargoVariances(
      [
        { productId: "P1", condition: "GOOD", qty: 100 },
        { productId: "P1", condition: "GOOD", qty: 78 },
      ],
      [{ productId: "P1", condition: "GOOD", qty: 178 }],
    );
    expect(r).toEqual([
      { productId: "P1", condition: "GOOD", shippedQty: 178, receivedQty: 178, variance: 0 },
    ]);
  });

  it("kedua sisi kosong → tanpa baris, bukan lemparan", () => {
    expect(computeCargoVariances([], [])).toEqual([]);
  });
});

describe("cargoVarianceLines", () => {
  it("hanya baris yang berselisih", () => {
    expect(cargoVarianceLines(shipped, received).map((x) => x.productId)).toEqual(["P1", "P2"]);
  });

  it("terima persis sesuai surat jalan → tidak ada yang perlu dikatakan", () => {
    expect(cargoVarianceLines(shipped, shipped)).toEqual([]);
  });
});
