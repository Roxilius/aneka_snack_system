import type { VisitBalanceRow } from "../schema/visit-balances";

/**
 * Baris cache balance → bentuk domain lokal.
 *
 * Tipe domainnya tinggal DI SINI, bukan di `@anekasnack/types`: dokumen balance tidak punya
 * bentuk baca resmi di backend sampai `GET /balance-stock` lahir, dan bentuk yang dipakai
 * layar adalah bentuk MUATAN SYNC — bukan entity servernya. Menaruhnya di paket types berarti
 * mengumumkan bentuk yang belum tentu dipegang web.
 */
export interface VisitBalanceReturnLine {
  productId: string;
  qtyGood: number;
  qtyObbf: number;
  qtySpoiled: number;
}

export interface VisitBalanceDoc {
  activityId: string;
  /** `null` hanya dari data lama; penulis satu-satunya selalu mengisinya. */
  quotationId: string | null;
  notes: string | null;
  createdAt: string | null;
  createdTz: string;
  returnItems: VisitBalanceReturnLine[];
  /** Foto bukti perhitungan (24 Agu 2026) — daftar KOSONG bila memang tak ada. */
  photoUrls: string[];
}

/**
 * JSON yang tak bisa dibaca menghasilkan larik KOSONG, bukan lemparan.
 *
 * Dokumen yang barisnya rusak tetap harus tampil — sales yang membukanya sedang menelusuri
 * sesuatu, dan layar yang jatuh justru pada dokumen itu menghilangkan satu-satunya keterangan
 * yang tersisa (jam, catatan, slip yang ditutupnya).
 */
function bacaBaris(raw: string): VisitBalanceReturnLine[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (typeof item !== "object" || item === null) return [];
      const baris = item as Record<string, unknown>;
      if (typeof baris.productId !== "string") return [];
      const angka = (kunci: string) => (typeof baris[kunci] === "number" ? baris[kunci] : 0);
      return [
        {
          productId: baris.productId,
          qtyGood: angka("qtyGood"),
          qtyObbf: angka("qtyObbf"),
          qtySpoiled: angka("qtySpoiled"),
        },
      ];
    });
  } catch {
    return [];
  }
}

/**
 * Foto yang tak bisa dibaca menghasilkan daftar KOSONG — alasan yang sama dengan
 * {@link bacaBaris}: dokumen yang fotonya rusak tetap harus tampil beserta hitungannya.
 */
function bacaFoto(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function visitBalanceToDomain(row: VisitBalanceRow): VisitBalanceDoc {
  return {
    activityId: row.activityId,
    quotationId: row.quotationId,
    notes: row.notes,
    createdAt: row.createdAt,
    createdTz: row.createdTz,
    returnItems: bacaBaris(row.returnItems),
    photoUrls: bacaFoto(row.photoUrls),
  };
}

export function visitBalancesToDomain(rows: VisitBalanceRow[]): VisitBalanceDoc[] {
  return rows.map(visitBalanceToDomain);
}
