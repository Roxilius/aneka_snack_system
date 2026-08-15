/**
 * Terjemahan form "Catat mutasi" → payload `POST /stock/movements`. MURNI.
 */
import { parseCurrency } from "@anekasnack/format";
import type { MovementFormValues, MovementIntent } from "./types";

export function emptyMovementForm(): MovementFormValues {
  return {
    intent: "TRANSFER",
    productId: "",
    productName: "",
    fromLocationId: "",
    toLocationId: "",
    qty: "",
    condition: "GOOD",
    notes: "",
  };
}

/**
 * Label + penjelasan tiap maksud. Kalimatnya menyebut AKIBAT pada saldo, bukan nama
 * teknisnya: yang perlu diyakini staf sebelum menekan Simpan adalah stoknya bertambah
 * atau berkurang di mana.
 */
export const INTENT_OPTIONS: {
  value: MovementIntent;
  label: string;
  hint: string;
}[] = [
  {
    value: "TRANSFER",
    label: "Pindah lokasi",
    hint: "Berkurang di lokasi asal, bertambah di lokasi tujuan. Total stok tidak berubah.",
  },
  {
    value: "IN",
    label: "Barang masuk",
    hint: "Bertambah di lokasi tujuan. Untuk barang dari luar yang tidak lewat batch produksi.",
  },
  {
    value: "OUT",
    label: "Barang keluar",
    hint: "Berkurang di lokasi asal. Untuk barang yang keluar tanpa dokumen penjualan.",
  },
  {
    value: "ADJUST_ADD",
    label: "Penyesuaian — tambah",
    hint: "Menaikkan saldo agar cocok dengan barang yang benar-benar ada.",
  },
  {
    value: "ADJUST_SUB",
    label: "Penyesuaian — kurang",
    hint: "Menurunkan saldo, mis. barang rusak yang dibuang atau hilang.",
  },
];

/** Isian lokasi mana yang relevan untuk sebuah maksud. */
export function locationFieldsFor(intent: MovementIntent): { from: boolean; to: boolean } {
  switch (intent) {
    case "IN":
    case "ADJUST_ADD":
      return { from: false, to: true };
    case "OUT":
    case "ADJUST_SUB":
      return { from: true, to: false };
    case "TRANSFER":
      return { from: true, to: true };
  }
}

/**
 * Jumlah pcs dari isian BERTOPENG titik-ribuan (`NumericInput mode="integer"`).
 *
 * `parseCurrency`, bukan `Number.parseInt`: `parseInt("1.250", 10)` menghasilkan **1**,
 * sehingga 1.250 pcs terkirim sebagai 1 pcs tanpa satu pun pesan kesalahan — jebakan
 * yang sama sudah pernah ditambal di `packing.ts` dan `cargo/form.ts`.
 */
const parseQty = (raw: string): number => {
  if (raw.includes("-")) return 0;
  const value = parseCurrency(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
};

export function validateMovementForm(values: MovementFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const fields = locationFieldsFor(values.intent);

  if (!values.productId) errors.productId = "Produk wajib dipilih.";
  if (parseQty(values.qty) === 0) {
    errors.qty = "Jumlah wajib berupa bilangan bulat lebih dari nol.";
  }
  if (fields.from && !values.fromLocationId) {
    errors.fromLocationId = "Lokasi asal wajib dipilih.";
  }
  if (fields.to && !values.toLocationId) {
    errors.toLocationId = "Lokasi tujuan wajib dipilih.";
  }
  // Perpindahan ke lokasi yang sama tidak mengubah apa pun tetapi TETAP menerbitkan
  // baris riwayat — pekerjaan yang tampak tercatat padahal tidak terjadi.
  if (
    values.intent === "TRANSFER" &&
    values.fromLocationId &&
    values.fromLocationId === values.toLocationId
  ) {
    errors.toLocationId = "Lokasi tujuan harus berbeda dari lokasi asal.";
  }
  return errors;
}

/**
 * Payload backend.
 *
 * **`refType` selalu `MANUAL`, dan tidak ditanyakan.** Sepuluh nilai `refType` lain
 * diterbitkan oleh dokumennya masing-masing lengkap dengan `refId`; jalur ini selalu
 * menulis `refId = null` dan `docNo = null` (`StockMovementServiceImpl.createManual`).
 * Layar riwayat menampilkan label `refType` justru KETIKA `docNo` kosong — jadi memilih
 * mis. "Muat van" di sini akan melahirkan baris berbunyi "Muat van" yang tidak punya
 * dokumen di baliknya dan tak bisa dibedakan dari yang asli.
 *
 * Lokasi yang tidak relevan dikirim sebagai field yang HILANG, bukan string kosong:
 * backend menuntut `null` untuk membedakan "tidak ada lokasi asal" dari "lokasi asal
 * bernama kosong", dan `requireLocationsMatchType` menolak pasangan yang tak cocok.
 */
export function toSubmitValues(values: MovementFormValues, timeZone: string) {
  const fields = locationFieldsFor(values.intent);
  const movementType =
    values.intent === "ADJUST_ADD" || values.intent === "ADJUST_SUB"
      ? "ADJUSTMENT"
      : values.intent;

  return {
    productId: values.productId,
    ...(fields.from ? { fromLocationId: values.fromLocationId } : {}),
    ...(fields.to ? { toLocationId: values.toLocationId } : {}),
    qty: parseQty(values.qty),
    condition: values.condition,
    movementType,
    refType: "MANUAL" as const,
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    createdTz: timeZone,
  };
}
