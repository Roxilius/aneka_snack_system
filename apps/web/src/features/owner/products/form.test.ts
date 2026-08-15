import { describe, expect, it } from "vitest";
import type { Product } from "@anekasnack/types";
import { emptyProductForm, productToForm, toSubmitValues } from "./form";
import type { ProductFormValues } from "./types";

const base: ProductFormValues = {
  skuMode: "manual",
  sku: "KKL-200G",
  name: "Karak Kaliang 200g",
  categoryId: "cat-1",
  basePrice: "15.000",
  unit: "pcs",
  lowStockThreshold: "30",
  description: "",
};

describe("toSubmitValues", () => {
  /**
   * Inti file ini. `Number("15.000")` menghasilkan 15 — bukan 15000 — dan kesalahannya
   * senyap sampai harga salah tercetak di invoice. `parseCurrency` yang menanganinya.
   */
  it("harga bertopeng titik-ribuan menjadi integer Rupiah yang benar", () => {
    expect(toSubmitValues(base).basePrice).toBe(15000);
    expect(toSubmitValues({ ...base, basePrice: "1.250.000" }).basePrice).toBe(1250000);
  });

  it("ambang stok juga diurai, bukan diteruskan sebagai string", () => {
    const result = toSubmitValues({ ...base, lowStockThreshold: "1.500" });
    expect(result.lowStockThreshold).toBe(1500);
    expect(typeof result.lowStockThreshold).toBe("number");
  });

  it("isian kosong menjadi 0, bukan NaN", () => {
    const result = toSubmitValues({ ...base, basePrice: "", lowStockThreshold: "" });
    expect(result.basePrice).toBe(0);
    expect(result.lowStockThreshold).toBe(0);
  });

  /**
   * Mode otomatis harus MENGHILANGKAN `sku`, bukan mengirim string kosong: backend
   * menolak `""` lewat `@NotBlank` alih-alih mengartikannya "buatkan kodenya".
   */
  it("mode otomatis tidak mengirim field sku sama sekali", () => {
    const result = toSubmitValues({ ...base, skuMode: "auto", sku: "sisa ketikan" });
    expect("sku" in result).toBe(false);
  });

  it("mode manual mengirim sku yang sudah dipangkas", () => {
    expect(toSubmitValues({ ...base, sku: "  KKL-200G  " }).sku).toBe("KKL-200G");
  });

  it("mode manual dengan sku kosong juga tidak mengirim field-nya", () => {
    expect("sku" in toSubmitValues({ ...base, sku: "   " })).toBe(false);
  });

  it("deskripsi kosong tidak dikirim — bukan mengirim string kosong", () => {
    expect("description" in toSubmitValues({ ...base, description: "  " })).toBe(false);
    expect(toSubmitValues({ ...base, description: " catatan " }).description).toBe("catatan");
  });

  it("satuan kosong jatuh ke default 'pcs', bukan lolos sebagai string kosong", () => {
    expect(toSubmitValues({ ...base, unit: "  " }).unit).toBe("pcs");
  });

  it("nama dipangkas", () => {
    expect(toSubmitValues({ ...base, name: "  Karak  " }).name).toBe("Karak");
  });
});

describe("emptyProductForm", () => {
  /**
   * Otomatis sebagai default (§4.4): sebagian besar produk baru tak butuh kode khusus,
   * dan SKU yang salah ketik TIDAK bisa diperbaiki dengan menghapus lalu membuat ulang —
   * kodenya sudah terbakar selamanya.
   */
  it("form kosong memulai di mode SKU otomatis", () => {
    expect(emptyProductForm().skuMode).toBe("auto");
    expect(emptyProductForm().unit).toBe("pcs");
  });
});

describe("productToForm", () => {
  const product: Product = {
    id: "p-1",
    sku: "KKL-200G",
    name: "Karak Kaliang 200g",
    categoryId: "cat-1",
    basePrice: 15000,
    unit: "pcs",
    lowStockThreshold: 30,
    isActive: true,
  };

  it("selalu mode manual — kode yang sudah ada tidak boleh ditimpa nomor otomatis", () => {
    expect(productToForm(product).skuMode).toBe("manual");
  });

  /**
   * Angka masuk form SUDAH bertopeng titik-ribuan, bukan sekadar jadi string.
   *
   * Versi sebelumnya memakai `String(product.basePrice)` dan test ini mengunci "15000"
   * — padahal isiannya menampilkan "15.000" begitu pengguna mengetik. Akibatnya produk
   * lama dan produk yang baru diketik terlihat berbeda di form yang sama, dan topengnya
   * baru menyala setelah isian disentuh. `owner/pricing/selectors.ts` sudah benar sejak
   * awal; berkas ini yang tertinggal.
   */
  it("angka masuk form sudah bertopeng titik-ribuan", () => {
    const form = productToForm(product);
    expect(form.basePrice).toBe("15.000");
    expect(form.lowStockThreshold).toBe("30");
  });

  it("bolak-balik form → payload mempertahankan nilai aslinya", () => {
    const payload = toSubmitValues(productToForm(product));
    expect(payload.basePrice).toBe(product.basePrice);
    expect(payload.lowStockThreshold).toBe(product.lowStockThreshold);
    expect(payload.sku).toBe(product.sku);
  });

  it("deskripsi null menjadi string kosong, bukan 'null'", () => {
    expect(productToForm({ ...product, description: null }).description).toBe("");
  });
});
