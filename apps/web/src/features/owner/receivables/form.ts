/**
 * Aturan isian dialog "Catat pembayaran" kantor (`POST /receipts/office`, 15 Agu 2026).
 * MURNI — tanpa React, tanpa I/O.
 *
 * Kuitansi KANTOR mencatat uang yang masuk LANGSUNG ke owner (transfer atau tunai yang
 * diserahkan ke kantor), di luar trip mana pun. Itu sebabnya payloadnya tak punya
 * `tripId`: selama dua bulan tanpa trip, inilah satu-satunya jalan menutup tagihan yang
 * sebenarnya sudah dibayar.
 *
 * **Tanpa `evidenceUrls`, dan itu disengaja.** Backend belum punya penyimpanan berkas
 * (TECH_DEBT T-13), jadi dialognya TIDAK menampilkan tombol unggah sama sekali —
 * menawarkannya membuat owner mengira bukti transfernya tersimpan padahal tak pernah
 * terkirim. Konsekuensinya `receiptCreateSchema` di `@anekasnack/contracts` TIDAK dipakai
 * di jalur ini: skema itu mensyaratkan minimal satu bukti begitu ada transfer, aturan
 * yang benar untuk kuitansi LAPANGAN dan mustahil dipenuhi kuitansi kantor. Validasi
 * bentuk di sini karena itu ditulis tangan, dan otoritas akhirnya tetap backend.
 */
import { sumRp } from "@anekasnack/calc";
import type { Invoice, Rupiah } from "@anekasnack/types";
import type {
  OfficePaymentFormValues,
  OfficePaymentMethod,
  OfficePaymentSubmitValues,
  PayableInvoiceView,
} from "./types";

/**
 * Urutan pilihan metode. Diturunkan jadi satu deret supaya dropdown, peta label, dan
 * cabang "isian mana yang muncul" tak pernah menyimpang satu sama lain.
 */
export const OFFICE_PAYMENT_METHODS: readonly OfficePaymentMethod[] = [
  "TRANSFER",
  "CASH",
  "BOTH",
];

export const OFFICE_PAYMENT_METHOD_LABEL: Record<OfficePaymentMethod, string> = {
  TRANSFER: "Transfer",
  CASH: "Tunai",
  BOTH: "Tunai + transfer",
};

/**
 * Metode SENGAJA kosong di awal — tidak ada default.
 *
 * Metode menentukan angka mana yang tercatat sebagai tunai dan mana sebagai transfer, dan
 * keduanya masuk ke kolom yang berbeda di buku. Default apa pun berarti owner yang
 * langsung mengetik nominal akan mencatatnya sebagai metode yang tak pernah ia pilih, dan
 * salah kolom seperti itu baru ketahuan saat rekonsiliasi rekening — jauh dari layar ini.
 */
export function emptyOfficePaymentForm(): OfficePaymentFormValues {
  return { method: "", cash: "", transfer: "", transferRef: "", notes: "" };
}

/** Apakah metode ini memunculkan isian tunai / transfer. */
export const usesCash = (method: OfficePaymentFormValues["method"]): boolean =>
  method === "CASH" || method === "BOTH";

export const usesTransfer = (method: OfficePaymentFormValues["method"]): boolean =>
  method === "TRANSFER" || method === "BOTH";

/**
 * Nominal bertopeng → integer Rupiah.
 *
 * `null` = "belum diisi ATAU tidak masuk akal"; dialog menahan pengiriman alih-alih
 * mengarang angka. Sengaja sama persis dengan `parseCashDeposited` milik trip, termasuk
 * membuang titik ribuan yang memang dihasilkan `NumericInput`.
 */
export function parseRupiah(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/[.\s]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number.parseInt(digits, 10);
  return Number.isSafeInteger(value) ? value : null;
}

/** Nominal yang tak dipakai metode terpilih dihitung NOL, bukan dibaca dari isian. */
export function cashOf(values: OfficePaymentFormValues): Rupiah {
  return usesCash(values.method) ? (parseRupiah(values.cash) ?? 0) : 0;
}

export function transferOf(values: OfficePaymentFormValues): Rupiah {
  return usesTransfer(values.method) ? (parseRupiah(values.transfer) ?? 0) : 0;
}

/** Total yang akan dikirim. Penjumlahan uang lewat `@anekasnack/calc`. */
export const totalOf = (values: OfficePaymentFormValues): Rupiah =>
  sumRp([cashOf(values), transferOf(values)]);

/**
 * Invoice yang layak ditawarkan sebagai pilihan pembayaran.
 *
 * Dua field yang OPSIONAL di kontrak invoice justru WAJIB di sini:
 *
 * 1. `outstandingAmount` — batas atas nominal yang boleh diketik. Tanpa itu, aturan
 *    "tidak boleh melebihi Σ sisa tagihan terpilih" tak punya angka untuk ditegakkan, dan
 *    kelebihan bayar baru ditolak server setelah owner mengetik seluruh isian.
 * 2. `issuedAt` — kunci urutan FIFO. Tanpa itu pratinjau alokasi tidak bisa mengatakan
 *    invoice mana yang tertutup lebih dulu, dan menebak urutannya berarti menampilkan
 *    konsekuensi yang belum tentu terjadi.
 *
 * Baris yang tak memenuhi keduanya tetap TAMPIL di daftar (ia tagihan yang sah), hanya
 * tidak bisa dicentang — aksi yang tak bisa dipertanggungjawabkan tidak ditawarkan.
 */
export function toPayableInvoice(invoice: Invoice): PayableInvoiceView | null {
  if (typeof invoice.outstandingAmount !== "number" || invoice.outstandingAmount <= 0) return null;
  if (!invoice.issuedAt) return null;
  return {
    id: invoice.id,
    docNo: invoice.docNo,
    issuedAt: invoice.issuedAt,
    outstanding: invoice.outstandingAmount,
  };
}

/** Σ sisa tagihan yang DICENTANG — batas atas nominal, dan angka yang disebut dialog. */
export const selectedOutstanding = (selected: readonly PayableInvoiceView[]): Rupiah =>
  sumRp(selected.map((inv) => inv.outstanding));

/**
 * Penolakan yang bisa diputuskan TANPA server, dipetakan per isian.
 *
 * Ketiganya adalah aturan yang backend tegakkan juga; diperiksa di sini supaya owner tak
 * mengetik seluruh form lalu ditolak karena hal yang sudah terlihat sejak awal. Yang
 * TIDAK diputuskan di sini: apakah invoice-nya masih beredar dan apakah nominalnya masih
 * muat — keduanya bisa berubah oleh sesi lain di antara halaman dimuat dan Simpan
 * ditekan, dan server yang memegang jawabannya.
 */
export function validateOfficePayment(
  values: OfficePaymentFormValues,
  selected: readonly PayableInvoiceView[],
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!values.method) {
    errors.method = "Metode pembayaran wajib dipilih.";
    return errors;
  }
  if (selected.length === 0) {
    errors.selectedInvoiceIds = "Pilih minimal satu invoice yang dibayar.";
  }

  const cash = cashOf(values);
  const transfer = transferOf(values);
  const total = sumRp([cash, transfer]);
  const batas = selectedOutstanding(selected);

  if (total <= 0) {
    // Ditempel ke isian yang memang terlihat — pada metode transfer murni, kotak tunai
    // tidak dirender sama sekali dan pesan di sana tak akan pernah terbaca.
    const target = usesTransfer(values.method) ? "transferAmount" : "cashAmount";
    errors[target] = "Nominal pembayaran harus lebih dari nol.";
  } else if (selected.length > 0 && total > batas) {
    const target = usesTransfer(values.method) ? "transferAmount" : "cashAmount";
    errors[target] = "Nominal melebihi sisa tagihan yang dipilih.";
  }

  /**
   * `transferRef` wajib begitu ada transfer — aturan backend, dan satu-satunya jejak yang
   * menghubungkan baris kuitansi ini ke mutasi rekening. Kuitansi transfer tanpa
   * referensi tak bisa dicocokkan ke apa pun saat rekonsiliasi.
   */
  if (transfer > 0 && !values.transferRef.trim()) {
    errors.transferRef = "Nomor referensi transfer wajib diisi.";
  }

  return errors;
}

/**
 * Form → payload. `createdTz` datang sebagai ARGUMEN, bukan dibaca di sini: fungsi ini
 * dipanggil dari Server Action yang berjalan di server, dan server berjalan UTC
 * (`UtcTimeZoneVerifier` menolak boot bila bukan). Membacanya di sana akan mencatat setiap
 * kuitansi kantor sebagai dibuat di UTC, sehingga tanggalnya tampil tujuh jam meleset.
 */
export function toOfficePaymentPayload(
  values: OfficePaymentFormValues,
  outletId: string,
  selectedInvoiceIds: string[],
  timeZone: string,
): OfficePaymentSubmitValues {
  const transfer = transferOf(values);
  const ref = values.transferRef.trim();
  const notes = values.notes.trim();

  return {
    outletId,
    selectedInvoiceIds,
    cashAmount: cashOf(values),
    transferAmount: transfer,
    /**
     * Dikirim sebagai field yang HILANG saat kosong, bukan string kosong: pada kuitansi
     * tunai murni "tidak ada referensi" memang bukan referensi bernilai kosong, dan
     * `@NotBlank` bersyarat di backend menolak yang kedua.
     */
    ...(transfer > 0 && ref ? { transferRef: ref } : {}),
    ...(notes ? { notes } : {}),
    createdTz: timeZone,
  };
}

/**
 * Zona perangkat sebagai id wilayah IANA — disalin apa adanya dari `owner/trips/form.ts`.
 * Bentuk offset (`"GMT+7"`) ditolak backend dengan sengaja: `Intl.DateTimeFormat` melempar
 * `RangeError` untuk nilai itu, jadi ia akan lolos tersimpan lalu MEMBUAT LAYAR GAGAL
 * setiap kali dokumennya dibuka.
 */
export const deviceTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;
