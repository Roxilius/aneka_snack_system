import { describe, expect, it } from "vitest";
import type { Category } from "@anekasnack/types";
import { categoryToForm, emptyCategoryForm, suggestSkuPrefix, toSubmitValues } from "./form";
import type { CategoryFormValues } from "./types";

const base: CategoryFormValues = { name: "Keripik", skuPrefix: "KRP", description: "" };

describe("toSubmitValues", () => {
  it("memangkas nama dan membesarkan awalan", () => {
    const r = toSubmitValues({ ...base, name: "  Keripik  ", skuPrefix: " krp " });
    expect(r.name).toBe("Keripik");
    expect(r.skuPrefix).toBe("KRP");
  });

  /**
   * Awalan kosong berarti "turunkan dari nama", dan itu harus dikirim sebagai field yang
   * HILANG — bukan string kosong. Backend membedakan keduanya: `""` gagal `@Pattern`,
   * sedangkan absen memicu penurunan otomatis.
   */
  it("awalan kosong tidak dikirim sama sekali", () => {
    expect("skuPrefix" in toSubmitValues({ ...base, skuPrefix: "   " })).toBe(false);
  });

  it("deskripsi kosong tidak dikirim", () => {
    expect("description" in toSubmitValues({ ...base, description: "  " })).toBe(false);
    expect(toSubmitValues({ ...base, description: " aneka " }).description).toBe("aneka");
  });
});

describe("suggestSkuPrefix", () => {
  it("tiga huruf pertama, huruf besar", () => {
    expect(suggestSkuPrefix("Keripik")).toBe("KER");
    expect(suggestSkuPrefix("rendang kering")).toBe("REN");
  });

  it("mengabaikan spasi dan tanda baca", () => {
    expect(suggestSkuPrefix("Karak / Kerupuk")).toBe("KAR");
    expect(suggestSkuPrefix("  ab-cd  ")).toBe("ABC");
  });

  it("nama pendek menghasilkan awalan pendek, bukan dipaksa tiga huruf", () => {
    expect(suggestSkuPrefix("Es")).toBe("ES");
  });

  // Nama tanpa huruf/angka sama sekali → biarkan kosong; backend yang menurunkan.
  it("nama tanpa alfanumerik menghasilkan kosong", () => {
    expect(suggestSkuPrefix("!!! ???")).toBe("");
  });
});

describe("emptyCategoryForm & categoryToForm", () => {
  it("form kosong benar-benar kosong", () => {
    expect(emptyCategoryForm()).toEqual({ name: "", skuPrefix: "", description: "" });
  });

  it("deskripsi null menjadi string kosong, bukan 'null'", () => {
    const category: Category = { id: "c-1", name: "Keripik", skuPrefix: "KRP", description: null };
    expect(categoryToForm(category).description).toBe("");
  });

  it("bolak-balik: form → payload mempertahankan nilai aslinya", () => {
    const category: Category = {
      id: "c-1",
      name: "Karak Kaliang",
      skuPrefix: "KKL",
      description: "Aneka kerupuk",
    };
    const payload = toSubmitValues(categoryToForm(category));
    expect(payload).toEqual({
      name: "Karak Kaliang",
      skuPrefix: "KKL",
      description: "Aneka kerupuk",
    });
  });
});
