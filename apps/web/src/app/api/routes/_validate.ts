/**
 * KLASTER MOCK. Validasi body `RouteRequest` + `AssignRouteOutletsRequest` (§4.7).
 *
 * Berkas `_`-prefix: bukan route, hanya penolong sesegmen (pola `price-codes/_validate.ts`).
 * Route handler Next hanya boleh mengekspor method HTTP, jadi penolong TIDAK boleh
 * menumpang di `route.ts`.
 */

/** Batas panjang kolom DDL `master.routes` (V005), sama dengan @Size di RouteRequest. */
export const MAX = { name: 100 } as const;

export interface RouteBody {
  name: string;
  description: string | null;
  /** Hanya dipakai saat CREATE — sequenceOrder-nya berjalan 1..n sesuai urutan kirim. */
  outletIds: string[];
}

export type RouteValidation =
  | { ok: true; body: RouteBody }
  | { ok: false; errors: Record<string, string> };

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function validateRouteBody(raw: Record<string, unknown>): RouteValidation {
  const errors: Record<string, string> = {};

  const name = str(raw.name);
  if (!name) errors.name = "Nama rute wajib diisi.";
  else if (name.length > MAX.name) errors.name = `Maksimal ${MAX.name} karakter.`;

  // `outletIds` opsional; kalau dikirim, harus benar-benar daftar teks. Nilai ngawur
  // yang diabaikan diam-diam akan membuat rute lahir tanpa outlet tanpa pesan apa pun.
  const rawOutletIds = raw.outletIds;
  let outletIds: string[] = [];
  if (rawOutletIds !== undefined && rawOutletIds !== null) {
    if (!Array.isArray(rawOutletIds)) {
      errors.outletIds = "Daftar outlet harus berupa array.";
    } else {
      outletIds = rawOutletIds.map(str);
      if (outletIds.some((id) => !id)) errors.outletIds = "Ada outlet tanpa id.";
      else if (new Set(outletIds).size < outletIds.length) {
        errors.outletIds = "Outlet yang sama dikirim lebih dari sekali.";
      }
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, body: { name, description: str(raw.description) || null, outletIds } };
}

export interface OutletOrderEntry {
  outletId: string;
  sequenceOrder: number;
}

export type AssignOutletsValidation =
  | { ok: true; entries: OutletOrderEntry[] }
  | { ok: false; errors: Record<string, string> };

/**
 * Body `POST /routes/{id}/outlets` — GANTI SELURUH SUSUNAN.
 *
 * Daftar KOSONG sah ("keluarkan seluruh outlet dari rute ini"), jadi tidak ada
 * `@NotEmpty` — sama seperti backend sejak D-4 dilunasi. Yang tetap ditolak: field
 * `outlets` yang HILANG (body salah bentuk, beda dari `[]` yang merupakan perintah),
 * urutan bukan bilangan bulat positif, dan outlet yang dikirim dua kali — yang terakhir
 * akan menabrak UNIQUE (route_id, outlet_id) di backend nyata.
 */
export function validateAssignOutletsBody(
  raw: Record<string, unknown>,
): AssignOutletsValidation {
  const outlets = raw.outlets;
  if (!Array.isArray(outlets)) {
    return { ok: false, errors: { outlets: "Susunan outlet wajib dikirim (boleh kosong)." } };
  }

  const errors: Record<string, string> = {};
  const entries: OutletOrderEntry[] = [];
  const seen = new Set<string>();

  outlets.forEach((rawItem, index) => {
    const item = (rawItem ?? {}) as Record<string, unknown>;
    const outletId = str(item.outletId);
    if (!outletId) {
      errors[`outlets[${index}].outletId`] = "Outlet wajib diisi.";
      return;
    }
    if (seen.has(outletId)) {
      errors[`outlets[${index}].outletId`] = "Outlet ini dikirim lebih dari sekali.";
      return;
    }
    seen.add(outletId);

    const sequenceOrder =
      typeof item.sequenceOrder === "number" ? item.sequenceOrder : Number(item.sequenceOrder);
    if (!Number.isInteger(sequenceOrder) || sequenceOrder < 1) {
      errors[`outlets[${index}].sequenceOrder`] = "Urutan harus bilangan bulat ≥ 1.";
      return;
    }
    entries.push({ outletId, sequenceOrder });
  });

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, entries };
}
