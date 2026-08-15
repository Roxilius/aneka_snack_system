/**
 * Terjemahan penyusun opname → payload `POST /stock/opnames`. MURNI.
 */
import type { StockBalance, StockCondition } from "@anekasnack/types";
import { parseCurrency } from "@anekasnack/format";
import { computeOpnameDiscrepancies, type OpnameDiscrepancyLine } from "@anekasnack/calc";
import type { OpnameDraftRow, OpnameFormValues } from "./types";

/** Tanggal hari ini di zona PERANGKAT — opname dilakukan di tempat orangnya berada. */
export function todayLocalISO(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function emptyOpnameForm(): OpnameFormValues {
  return {
    locationId: "",
    opnameDate: todayLocalISO(),
    tripId: "",
    notes: "",
    rows: [],
  };
}

export const CONDITION_LABEL: Record<StockCondition, string> = {
  GOOD: "Baik",
  OBBF: "OBBF",
  SPOILED: "Rusak",
};

/**
 * Baris draf dari saldo sebuah lokasi.
 *
 * Baku menampilkan (produk, kondisi) yang PUNYA saldo di sana — untuk van biasanya
 * 3–5 baris, bukan seluruh produk × 3 kondisi. Menampilkan semuanya membuat penghitung
 * melewati puluhan baris nol, dan baris yang harus dilewati adalah baris yang salah
 * terisi.
 *
 * Saldo NOL tetap ditampilkan bila barisnya ada di sistem: "sistem bilang nol, fisiknya
 * juga nol" adalah temuan yang sah dan perlu dikonfirmasi manusia, bukan disembunyikan.
 */
export function rowsFromBalances(balances: StockBalance[]): OpnameDraftRow[] {
  return [...balances]
    .sort(
      (a, b) =>
        (a.productName ?? "").localeCompare(b.productName ?? "") ||
        a.condition.localeCompare(b.condition),
    )
    .map((balance) => ({
      rowId: `${balance.productId}:${balance.condition}`,
      productId: balance.productId,
      productName: balance.productName ?? "Produk tidak dikenal",
      condition: balance.condition,
      systemQty: balance.qty,
      actualQty: "",
      addedManually: false,
    }));
}

/**
 * Baris tambahan untuk barang yang ADA FISIKNYA tapi tidak tercatat sistem.
 *
 * `systemQty` 0 → selisihnya positif → server menerbitkan ADJUSTMENT yang MENAMBAH.
 * Tanpa jalur ini, opname hanya bisa melaporkan barang hilang, tak pernah barang
 * ditemukan — padahal keduanya sama-sama temuan yang harus masuk pembukuan.
 */
export function manualRow(
  productId: string,
  productName: string,
  condition: StockCondition,
): OpnameDraftRow {
  return {
    rowId: `${productId}:${condition}`,
    productId,
    productName,
    condition,
    systemQty: 0,
    actualQty: "",
    addedManually: true,
  };
}

/** Hitungan fisik tidak boleh negatif; kosong berarti BELUM dihitung, bukan nol. */
export function parseCount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("-")) return null;
  const value = parseCurrency(trimmed);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export const countedRows = (rows: OpnameDraftRow[]): OpnameDraftRow[] =>
  rows.filter((row) => parseCount(row.actualQty) !== null);

/**
 * Selisih per baris — lewat `@anekasnack/calc`, BUKAN dihitung ulang di sini.
 *
 * Rumusnya (`actualQty − systemQty`) sama dengan yang dipakai backend dan sudah
 * ber-golden-fixture; menyalinnya ke layar berarti dua tempat yang bisa menyimpang, dan
 * yang menyimpang adalah angka yang dipakai orang memutuskan sebelum mengirim.
 */
export function discrepancyLines(rows: OpnameDraftRow[]): OpnameDiscrepancyLine[] {
  return computeOpnameDiscrepancies(
    countedRows(rows).map((row) => ({
      productId: row.productId,
      condition: row.condition,
      systemQty: row.systemQty,
      actualQty: parseCount(row.actualQty) ?? 0,
    })),
  );
}

export interface OpnameSummary {
  counted: number;
  total: number;
  /** Baris ber-selisih ≠ 0 — inilah yang akan menerbitkan movement ADJUSTMENT. */
  adjustments: number;
  surplus: number;
  shortage: number;
}

export function summarize(rows: OpnameDraftRow[]): OpnameSummary {
  const lines = discrepancyLines(rows);
  let surplus = 0;
  let shortage = 0;
  for (const line of lines) {
    if (line.discrepancy > 0) surplus += line.discrepancy;
    if (line.discrepancy < 0) shortage += -line.discrepancy;
  }
  return {
    counted: lines.length,
    total: rows.length,
    adjustments: lines.filter((l) => l.discrepancy !== 0).length,
    surplus,
    shortage,
  };
}

export function validateOpnameForm(values: OpnameFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.locationId) errors.locationId = "Lokasi wajib dipilih.";
  if (!values.opnameDate) errors.opnameDate = "Tanggal opname wajib diisi.";
  if (values.rows.length === 0) {
    errors.rows = "Belum ada baris untuk dihitung.";
  }

  /**
   * Setiap baris WAJIB terisi — tidak ada "kosong dianggap nol".
   *
   * Baris yang terlewat dihitung lalu dikirim sebagai 0 akan MENGHAPUS seluruh saldonya
   * dan menerbitkan ADJUSTMENT sebesar itu. Kesalahan diam yang paling mahal di layar ini
   * bukan salah ketik, melainkan baris yang tak sengaja tak tersentuh.
   */
  for (const row of values.rows) {
    if (parseCount(row.actualQty) === null) {
      errors[row.rowId] = "Belum dihitung.";
    }
  }

  // Produk × kondisi yang sama dua kali membuat server melihat dua hitungan berbeda
  // untuk satu saldo; yang belakangan menang tanpa ada yang memberi tahu.
  const seen = new Set<string>();
  for (const row of values.rows) {
    const key = `${row.productId}:${row.condition}`;
    if (seen.has(key)) errors[row.rowId] = "Produk & kondisi ini sudah ada di daftar.";
    seen.add(key);
  }
  return errors;
}

/**
 * Payload backend.
 *
 * **`systemQty` tidak ikut dikirim** — `CreateStockOpnameRequest` hanya menerima
 * `actualQty`, dan server membaca saldonya sendiri saat menyimpan. Mengirimkannya justru
 * membuka peluang klien menentukan dasar koreksi dari salinan yang sudah basi.
 */
export function toSubmitValues(values: OpnameFormValues, timeZone: string) {
  return {
    locationId: values.locationId,
    opnameDate: values.opnameDate,
    ...(values.tripId ? { tripId: values.tripId } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    items: values.rows.map((row) => ({
      productId: row.productId,
      condition: row.condition,
      actualQty: parseCount(row.actualQty) ?? 0,
    })),
    createdTz: timeZone,
  };
}
