/**
 * Bentuk isian layar Pembayaran — dipakai KEDUA pintu (di dalam kunjungan & menu tingkat
 * trip), dan disimpan apa adanya sebagai draf di SQLite.
 *
 * Nominalnya STRING berisi digit, bukan number, dan itu disengaja: isian uang diketik
 * karakter demi karakter, dan angka yang dibulatkan di setiap ketukan membuat kolom
 * melompat-lompat saat sales menghapus satu digit. Terjemahannya ke integer Rupiah terjadi
 * satu kali, lewat `parseCurrency` dari `@anekasnack/format`.
 */
export interface PaymentDraft {
  /** Id tagihan yang dipilih. Urutannya tidak berarti — server mengalokasikan FIFO. */
  selectedInvoiceIds: string[];
  cashAmount: string;
  transferAmount: string;
  transferRef: string;
  notes: string;
  /** URI berkas LOKAL; mesin sinkron yang menukarnya dengan URL hasil presign (§17.3). */
  photoUris: string[];
}

export const EMPTY_PAYMENT_DRAFT: PaymentDraft = {
  selectedInvoiceIds: [],
  cashAmount: "",
  transferAmount: "",
  transferRef: "",
  notes: "",
  photoUris: [],
};
