import { describe, expect, it } from "vitest";
import type { PriceCode } from "@anekasnack/types";
import { emptyPriceCodeForm, priceCodeToForm, toSubmitValues } from "./form";

const PRICE_CODE: PriceCode = {
  id: "pc-1",
  code: "A",
  name: "Harga Grosir",
  description: null,
  isActive: true,
  itemCount: 3,
  outletCount: 2,
};

describe("priceCodeToForm", () => {
  it("description null jadi \"\", bukan string \"null\" di dalam isian", () => {
    expect(priceCodeToForm(PRICE_CODE).description).toBe("");
  });
});

describe("toSubmitValues", () => {
  /**
   * Partial unique index V001 memakai `lower(code)`, jadi "a" dan "A" adalah kode yang
   * SAMA. Menyimpannya apa adanya membuat daftar tampak punya dua entri berbeda yang
   * sebenarnya bentrok — dan bentroknya baru muncul sebagai 409 dari backend.
   */
  it("kode dinormalkan ke huruf besar dan dipangkas", () => {
    expect(toSubmitValues({ ...emptyPriceCodeForm(), code: "  a-1 ", name: "X" }).code).toBe(
      "A-1",
    );
  });

  it("deskripsi kosong dikirim sebagai field yang HILANG, bukan string kosong", () => {
    const payload = toSubmitValues({ code: "A", name: "Harga Grosir", description: "   " });
    expect(payload).toEqual({ code: "A", name: "Harga Grosir" });
    expect("description" in payload).toBe(false);
  });

  it("deskripsi terisi ikut dikirim setelah dipangkas", () => {
    expect(
      toSubmitValues({ code: "A", name: " Harga Grosir ", description: " untuk grosir " }),
    ).toEqual({ code: "A", name: "Harga Grosir", description: "untuk grosir" });
  });
});
