/**
 * KLASTER MOCK. Validasi body `PriceCodeRequest` — dipakai POST dan PUT, karena backend
 * memakai record yang sama untuk keduanya (`@Valid PriceCodeRequest`).
 *
 * Berkas `_`-prefix: bukan route, hanya penolong sesegmen (pola `outlets/_validate.ts`).
 * Route handler Next hanya boleh mengekspor method HTTP, jadi penolong TIDAK boleh
 * menumpang di `route.ts`.
 */

/** Batas panjang kolom DDL `price_codes` (V001), sama dengan @Size di PriceCodeRequest. */
export const MAX = { code: 10, name: 100 } as const;

export interface PriceCodeBody {
  code: string;
  name: string;
  description: string | null;
}

export type PriceCodeValidation =
  | { ok: true; body: PriceCodeBody }
  | { ok: false; errors: Record<string, string> };

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function validatePriceCodeBody(raw: Record<string, unknown>): PriceCodeValidation {
  const errors: Record<string, string> = {};

  // Disimpan huruf BESAR supaya "a" dan "A" tidak jadi dua daftar harga yang berbeda —
  // partial unique index V001 memakai `lower(code)`.
  const code = str(raw.code).toUpperCase();
  if (!code) errors.code = "Kode wajib diisi.";
  else if (code.length > MAX.code) errors.code = `Maksimal ${MAX.code} karakter.`;
  else if (!/^[A-Z0-9-]+$/.test(code)) {
    errors.code = "Kode hanya boleh huruf, angka, dan tanda hubung.";
  }

  const name = str(raw.name);
  if (!name) errors.name = "Nama wajib diisi.";
  else if (name.length > MAX.name) errors.name = `Maksimal ${MAX.name} karakter.`;

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, body: { code, name, description: str(raw.description) || null } };
}

export interface ItemEntry {
  productId: string;
  price: number;
}

export type ItemsValidation =
  | { ok: true; entries: ItemEntry[] }
  | { ok: false; errors: Record<string, string> };

/**
 * Body `PUT /price-codes/{id}/items` — GANTI SELURUH ISI.
 *
 * Daftar KOSONG sah ("price code ini tidak lagi mengubah harga apa pun"), jadi tidak
 * ada `@NotEmpty`. Yang ditolak: harga negatif, harga pecahan (uang = integer Rupiah),
 * dan produk yang dikirim dua kali — ketiganya akan lolos diam-diam lalu menabrak
 * constraint DB di backend nyata.
 */
export function validateItemsBody(raw: Record<string, unknown>): ItemsValidation {
  const errors: Record<string, string> = {};
  const items = raw.items;
  if (!Array.isArray(items)) {
    return { ok: false, errors: { items: "Daftar harga wajib dikirim (boleh kosong)." } };
  }

  const entries: ItemEntry[] = [];
  const seen = new Set<string>();
  items.forEach((rawItem, index) => {
    const item = (rawItem ?? {}) as Record<string, unknown>;
    const productId = str(item.productId);
    if (!productId) {
      errors[`items[${index}].productId`] = "Produk wajib diisi.";
      return;
    }
    if (seen.has(productId)) {
      errors[`items[${index}].productId`] = "Produk ini dikirim lebih dari sekali.";
      return;
    }
    seen.add(productId);

    const price = typeof item.price === "number" ? item.price : Number(item.price);
    if (!Number.isFinite(price) || !Number.isInteger(price) || price < 0) {
      errors[`items[${index}].price`] = "Harga harus bilangan bulat ≥ 0.";
      return;
    }
    entries.push({ productId, price });
  });

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, entries };
}
