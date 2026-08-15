/**
 * Terjemahan form batch produksi → payload `POST /production-batches`. MURNI.
 */
import { parseCurrency } from "@anekasnack/format";
import type { BatchFormValues } from "./types";

/** Tanggal hari ini di zona PERANGKAT — batch dicatat di tempat orangnya berada. */
export function todayLocalISO(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function emptyBatchForm(): BatchFormValues {
  return {
    productId: "",
    productName: "",
    qty: "",
    batchCode: "",
    productionDate: todayLocalISO(),
    expiryDate: "",
    warehouseLocationId: "",
    notes: "",
  };
}

/**
 * Jumlah pcs dari isian BERTOPENG titik-ribuan.
 *
 * `parseCurrency`, bukan `Number.parseInt`: `parseInt("1.250", 10)` menghasilkan **1**,
 * sehingga batch 1.250 pcs tercatat sebagai 1 pcs tanpa satu pun pesan kesalahan.
 */
const parseQty = (raw: string): number => {
  if (raw.includes("-")) return 0;
  const value = parseCurrency(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
};

/**
 * Usulan kode batch: awalan dari nama produk + tanggal produksi (`SNJ-0813`).
 *
 * Hanya USULAN yang bisa ditimpa — backend menuntut `batchCode` terisi tetapi tidak
 * menentukan bentuknya, dan pabrik yang sudah punya penomoran sendiri harus bisa
 * memakainya. Yang dihindari adalah isian kosong yang memaksa staf mengarang kode
 * berbeda-beda tiap hari, sebab kode itulah yang nanti dicocokkan ke fisik barang.
 */
export function suggestBatchCode(productName: string, productionDate: string): string {
  const initials = productName
    .split(/\s+/)
    .filter((word) => /[a-zA-Z]/.test(word))
    .slice(0, 2)
    .map((word) => word.slice(0, 3).toUpperCase())
    .join("");
  const mmdd = productionDate.length === 10 ? productionDate.slice(5).replace("-", "") : "";
  if (!initials || !mmdd) return "";
  return `${initials}-${mmdd}`;
}

export function validateBatchForm(values: BatchFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.productId) errors.productId = "Produk wajib dipilih.";
  if (parseQty(values.qty) === 0) {
    errors.qty = "Jumlah wajib berupa bilangan bulat lebih dari nol.";
  }
  if (!values.batchCode.trim()) errors.batchCode = "Kode batch wajib diisi.";
  if (!values.productionDate) errors.productionDate = "Tanggal produksi wajib diisi.";
  if (!values.warehouseLocationId) {
    errors.warehouseLocationId = "Gudang tujuan wajib dipilih.";
  }
  /**
   * Diperiksa di klien JUGA: kedaluwarsa sebelum tanggal produksi adalah salah ketik yang
   * lazim pada dua isian tanggal berdampingan, dan barang yang tercatat kedaluwarsa
   * sebelum dibuat akan mengacaukan setiap laporan yang membacanya.
   */
  if (
    values.expiryDate &&
    values.productionDate &&
    values.expiryDate < values.productionDate
  ) {
    errors.expiryDate = "Kedaluwarsa tidak boleh mendahului tanggal produksi.";
  }
  return errors;
}

/**
 * Payload backend.
 *
 * **Efek sampingnya bukan sekadar mencatat**: server menerbitkan movement `IN` ke gudang
 * yang dipilih dengan kondisi `GOOD` (§5.1). Karena itu `warehouseLocationId` wajib dan
 * tidak bisa ditebak — memilih gudang yang salah memindahkan stok ke tempat yang salah,
 * dan koreksinya menuntut mutasi manual tersendiri.
 */
export function toSubmitValues(values: BatchFormValues, timeZone: string) {
  return {
    productId: values.productId,
    qty: parseQty(values.qty),
    batchCode: values.batchCode.trim(),
    productionDate: values.productionDate,
    // Kosong dikirim sebagai field yang HILANG: "tanpa batas kedaluwarsa" berbeda dari
    // "tanggal kedaluwarsa bernilai kosong", dan string kosong ditolak sebagai tanggal.
    ...(values.expiryDate ? { expiryDate: values.expiryDate } : {}),
    warehouseLocationId: values.warehouseLocationId,
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    createdTz: timeZone,
  };
}
