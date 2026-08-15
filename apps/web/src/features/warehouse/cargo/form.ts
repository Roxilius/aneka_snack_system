/**
 * Terjemahan form cargo → payload backend. MURNI, jadi bisa diuji.
 */
import { parseCurrency, parseDecimal } from "@anekasnack/format";
import type { CargoDraftRow, CargoFormValues } from "./types";

export function emptyCargoForm(): CargoFormValues {
  return {
    tripId: "",
    topupRequestId: "",
    sourceLocationId: "",
    expedition: "",
    trackingNo: "",
    destinationCity: "",
    destinationLoket: "",
    totalWeightKg: "",
    notes: "",
    items: [],
  };
}

/**
 * Jumlah pcs dari isian BERTOPENG titik-ribuan (`NumericInput mode="integer"`).
 *
 * `parseCurrency`, bukan `Number.parseInt`: `parseInt("1.250", 10)` menghasilkan **1**,
 * sehingga 1.250 pcs terkirim sebagai 1 pcs tanpa satu pun pesan kesalahan.
 */
const parseQty = (raw: string): number => {
  // Minus ditolak EKSPLISIT — `parseCurrency` membuangnya, sehingga "-5" akan terbaca 5.
  if (raw.includes("-")) return 0;
  const value = parseCurrency(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
};

/** Berat opsional; `null` berarti "tidak ditimbang", BUKAN 0 kg. */
const parseWeight = (raw: string): number | null => {
  const value = parseDecimal(raw);
  return value !== null && value >= 0 ? value : null;
};

/**
 * Total berat DITURUNKAN dari baris bila kolomnya dikosongkan.
 *
 * `totalWeightKg` adalah dasar tarif ekspedisi, dan ekspedisi menimbang paket UTUH —
 * jadi angka yang diketik staf (hasil timbangan) menang atas penjumlahan per kemasan.
 * Menjumlahkan diam-diam saat staf sudah mengetiknya akan mengganti angka resmi dengan
 * taksiran.
 */
export function effectiveTotalWeight(values: CargoFormValues): number | null {
  const typed = parseWeight(values.totalWeightKg);
  if (typed !== null) return typed;
  let sum = 0;
  let ada = false;
  for (const row of values.items) {
    const w = parseWeight(row.weightKg);
    if (w !== null) {
      sum += w;
      ada = true;
    }
  }
  return ada ? Math.round(sum * 100) / 100 : null;
}

export function validateCargoForm(values: CargoFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.tripId) errors.tripId = "Trip tujuan wajib dipilih.";
  if (!values.sourceLocationId) errors.sourceLocationId = "Gudang asal wajib dipilih.";
  if (!values.expedition.trim()) errors.expedition = "Ekspedisi wajib diisi.";
  if (!values.destinationCity.trim()) errors.destinationCity = "Kota tujuan wajib diisi.";
  if (values.items.length === 0) {
    errors.items = "Packing list tidak boleh kosong.";
  }
  for (const row of values.items) {
    if (!row.productId) {
      errors[row.rowId] = "Produk wajib dipilih.";
    } else if (parseQty(row.qty) === 0) {
      errors[row.rowId] = "Jumlah wajib berupa bilangan bulat lebih dari nol.";
    } else if (row.weightKg.trim() && parseWeight(row.weightKg) === null) {
      errors[row.rowId] = "Berat harus berupa angka, mis. 12.5.";
    }
  }
  if (values.totalWeightKg.trim() && parseWeight(values.totalWeightKg) === null) {
    errors.totalWeightKg = "Berat total harus berupa angka.";
  }
  return errors;
}

export function toSubmitValues(values: CargoFormValues, timeZone: string) {
  const totalWeightKg = effectiveTotalWeight(values);
  return {
    tripId: values.tripId,
    // Kosong dikirim sebagai field yang HILANG: "kiriman tanpa diminta" berbeda dari
    // "memenuhi permintaan bernama kosong".
    ...(values.topupRequestId ? { topupRequestId: values.topupRequestId } : {}),
    sourceLocationId: values.sourceLocationId,
    expedition: values.expedition.trim(),
    ...(values.trackingNo.trim() ? { trackingNo: values.trackingNo.trim() } : {}),
    destinationCity: values.destinationCity.trim(),
    ...(values.destinationLoket.trim()
      ? { destinationLoket: values.destinationLoket.trim() }
      : {}),
    ...(totalWeightKg !== null ? { totalWeightKg } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    items: values.items.map((row: CargoDraftRow) => {
      const weight = parseWeight(row.weightKg);
      return {
        ...(row.packageLabel.trim() ? { packageLabel: row.packageLabel.trim() } : {}),
        packageType: row.packageType,
        productId: row.productId,
        qty: parseQty(row.qty),
        condition: "GOOD" as const,
        ...(weight !== null ? { weightKg: weight } : {}),
      };
    }),
    createdTz: timeZone,
  };
}

/**
 * Baris draf yang DITURUNKAN dari permintaan top-up.
 *
 * Gudang tetap bebas mengubahnya: `qty` permintaan adalah yang DIMINTA sales, sedangkan
 * yang dikirim bergantung pada stok gudang hari itu. Backend membandingkan keduanya per
 * produk dan menetapkan `FULFILLED` vs `PARTIALLY_FULFILLED` sendiri.
 */
export function rowsFromTopup(
  items: { productId: string; productName?: string | null; qty: number }[],
): CargoDraftRow[] {
  return items.map((item, index) => ({
    rowId: `topup-${index}`,
    packageLabel: `C-${String(index + 1).padStart(2, "0")}`,
    packageType: "KARDUS" as const,
    productId: item.productId,
    productName: item.productName ?? "",
    qty: String(item.qty),
    weightKg: "",
  }));
}
