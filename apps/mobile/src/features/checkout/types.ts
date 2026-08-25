import type { FocReason } from "@anekasnack/types";

/**
 * Isian layar Checkout — dipakai BERSAMA layar dan draf tersimpannya.
 *
 * Dipisah dari berkas layar mengikuti preseden `features/balance-stock/types.ts`: mengimpornya
 * dari berkas layar memaksa komponen anak menarik seluruh isi layarnya, dan lingkaran impor
 * yang dihasilkannya baru terlihat saat ada yang menambah satu impor balik.
 */

/**
 * Satu baris barang gratis.
 *
 * <b>`qty` STRING, bukan number</b>, alasan yang sama dengan `RowValue` di balance stock:
 * isian boleh kosong selagi diketik, dan `0` yang muncul sendiri begitu isian dihapus akan
 * mengubah angka yang sedang diketik ulang di tengah jalan.
 *
 * <b>Tanpa harga sama sekali.</b> Nilai FOC ditetapkan SERVER dari harga dasar produk
 * (keputusan pemilik proyek, 24 Agu 2026), jadi layar ini tak pernah memegang rupiah — dan
 * karenanya tak pernah bisa memajang angka yang berselisih dengan catatan kantor.
 */
export interface FocDraftRow {
  productId: string;
  qty: string;
}

export interface CheckoutDraft {
  items: FocDraftRow[];
  reason: FocReason;
  notes: string;
  /** URI berkas LOKAL; mesin sinkron yang menukarnya dengan URL hasil presign (§17.3). */
  photoUris: string[];
}

/**
 * Baku `OTHER` mengikuti DDL (`foc_transactions.reason DEFAULT 'OTHER'`).
 *
 * Alasan tetap WAJIB dipilih begitu ada barang — server menolak yang kosong — tetapi bakunya
 * sengaja yang paling tak mengklaim apa-apa: baku `SAMPLE` akan menandai setiap pemberian
 * yang alasannya lupa diganti sebagai contoh produk, dan laporan FOC owner membacanya sebagai
 * program pemasaran yang tak pernah ada.
 */
export const EMPTY_CHECKOUT_DRAFT: CheckoutDraft = {
  items: [],
  reason: "OTHER",
  notes: "",
  photoUris: [],
};

/** Label Indonesia tiap alasan — satu ejaan untuk pemilih dan ringkasannya. */
export const FOC_REASON_LABEL: Record<FocReason, string> = {
  SAMPLE: "Contoh produk",
  PROMO: "Promo",
  BONUS: "Bonus pembelian",
  COMPLAINT_COMPENSATION: "Ganti rugi keluhan",
  OTHER: "Lainnya",
};
