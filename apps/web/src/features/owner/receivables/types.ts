/**
 * Tipe TAMPILAN layar Piutang. Entity-nya sendiri (`ReceivableAging`, `Receivable`,
 * `Invoice`) hidup di `@anekasnack/types` dan TIDAK dideklarasikan ulang di sini —
 * CLAUDE.md: `packages/types` adalah BASE, app hanya memproyeksikan.
 */
import type { ISODateString, Rupiah, UUID } from "@anekasnack/types";
import type { AgingBucket } from "./params";

/**
 * Satu kolom umur, sudah berpasangan dengan labelnya.
 *
 * Ada supaya empat kolom tabel, empat kartu ringkasan, dan empat baris pada kartu
 * ponsel dirakit dari SATU deret — bukan dari tiga tempat yang masing-masing menulis
 * urutan bucket-nya sendiri lalu perlahan berbeda.
 */
export interface AgingBucketView {
  bucket: AgingBucket;
  label: string;
  amount: Rupiah;
}

/** Isi kartu rekap se-perusahaan. Angkanya APA ADANYA dari `summary` backend. */
export interface ReceivablesSummaryView {
  outletCount: number;
  totalOutstanding: Rupiah;
  buckets: AgingBucketView[];
}

/**
 * Metode pembayaran kantor — MAKSUD owner, bukan enum backend.
 *
 * `POST /receipts/office` tidak punya field "metode": ia hanya menerima `cashAmount` dan
 * `transferAmount`, dan "keduanya" berarti kedua angka itu terisi. Pilihan ini ada supaya
 * isian yang tak relevan TIDAK muncul — owner yang mencatat transfer murni tak pernah
 * melihat kotak tunai, sehingga kombinasi yang bertentangan (nominal tunai terisi pada
 * kuitansi transfer) tak bisa diketik. Pola yang sama dengan `warehouse/stock/movements`,
 * yang menanyakan maksud lalu memunculkan isian lokasi yang sesuai.
 */
export type OfficePaymentMethod = "CASH" | "TRANSFER" | "BOTH";

/**
 * Isian dialog "Catat pembayaran".
 *
 * Nominal disimpan sebagai STRING bertopeng — bentuk yang memang dihasilkan
 * `NumericInput` ("1.250.000") — dan baru diterjemahkan ke integer Rupiah oleh `form.ts`
 * tepat sebelum dikirim. Menyimpannya sebagai `number` di sini akan memaksa komponen
 * memformat ulang tiap ketukan, dan itulah yang dulu melempar kursor ke ujung isian.
 */
export interface OfficePaymentFormValues {
  /** `""` = belum dipilih. Tak ada default: lihat `OfficePaymentMethod`. */
  method: OfficePaymentMethod | "";
  cash: string;
  transfer: string;
  transferRef: string;
  notes: string;
}

/** Payload `POST /receipts/office` — bentuk yang benar-benar dikirim. */
export interface OfficePaymentSubmitValues {
  outletId: UUID;
  selectedInvoiceIds: UUID[];
  cashAmount: Rupiah;
  transferAmount: Rupiah;
  transferRef?: string;
  notes?: string;
  createdTz: string;
}

/**
 * Invoice yang BOLEH dipilih untuk dibayar.
 *
 * Bentuk yang lebih sempit dari `Invoice` dan itu disengaja: kedua field di bawah
 * OPSIONAL di kontrak invoice, sedangkan dialog ini mustahil bekerja tanpa keduanya —
 * `outstanding` adalah batas atas nominal yang boleh diketik, dan `issuedAt` adalah kunci
 * urutan FIFO. Menyaringnya di satu tempat membuat baris yang tak memenuhi syarat
 * ditolak SEBELUM masuk daftar pilihan, bukan meledak di tengah perhitungan.
 */
export interface PayableInvoiceView {
  id: UUID;
  docNo: string;
  issuedAt: ISODateString;
  outstanding: Rupiah;
}

/** Satu baris pratinjau alokasi: ke mana uang ini pergi, dan apa akibatnya. */
export interface AllocationRowView {
  invoiceId: UUID;
  docNo: string;
  allocatedAmount: Rupiah;
  /** Sisa tagihan invoice ini SETELAH pembayaran — inti kalimat konsekuensi. */
  remainingOutstanding: Rupiah;
  willClose: boolean;
}

/**
 * Pratinjau konsekuensi pembayaran, PERKIRAAN.
 *
 * Otoritas alokasi tetap server (§8.5): layar tak pernah mengirim `allocations` buatannya
 * sendiri, hanya `selectedInvoiceIds` + nominal. Yang dihitung di sini semata-mata supaya
 * owner tahu invoice mana yang akan tertutup SEBELUM menekan Simpan.
 */
export interface AllocationPreviewView {
  rows: AllocationRowView[];
  totalAllocated: Rupiah;
  /**
   * Kelebihan bayar yang tak tertampung invoice terpilih. Selalu 0 pada isian yang sah —
   * dialog menahan pengiriman saat nominal melebihi Σ sisa tagihan — tapi dihitung
   * supaya keadaan itu bisa DIKATAKAN, bukan hanya membuat tombol mati tanpa sebab.
   */
  unallocated: Rupiah;
  closedCount: number;
  /** Σ sisa SELURUH invoice terpilih setelah pembayaran ini. */
  remainingTotal: Rupiah;
}
