import type { StockCondition } from "@anekasnack/types";

/**
 * Tipe yang dipakai BERSAMA oleh layar dan komponennya — dipisah dari berkas layar dengan
 * alasan yang sama seperti `features/balance-stock/types.ts`: mengimpornya dari layar memaksa
 * komponen anak menarik seluruh isinya, dan lingkaran impor yang dihasilkannya baru terlihat
 * saat ada yang menambah satu impor balik.
 */

/**
 * Satu baris draf penukaran.
 *
 * `qty` STRING, bukan number, karena isian boleh kosong selagi diketik — `0` yang muncul
 * sendiri begitu isian dihapus mengubah angka yang sedang diketik ulang di tengah jalan, dan
 * itulah cara paling mudah mengirim jumlah yang salah.
 *
 * `returnedCondition` adalah kondisi barang yang MASUK van; yang keluar selalu `GOOD` (J14),
 * jadi ia tak punya isian sendiri.
 */
export interface SwapDraftRow {
  productId: string;
  qty: string;
  returnedCondition: StockCondition;
}

export interface SwapDraft {
  /** Slip asal barangnya; kosong selama sales belum memilih. */
  quotationId: string;
  items: SwapDraftRow[];
  notes: string;
  /** URI berkas LOKAL — mesin sinkron yang menukarnya dengan URL hasil presign (§17.3). */
  photoUris: string[];
}

export const DRAF_SWAP_KOSONG: SwapDraft = {
  quotationId: "",
  items: [],
  notes: "",
  photoUris: [],
};

/**
 * Kondisi baku baris baru: `SPOILED`.
 *
 * <b>Berbeda dari penitipan, yang bakunya `GOOD`</b>, dan bedanya bukan selera: yang
 * dititipkan lazimnya barang jualan yang masih bagus, sedangkan yang DITUKAR hampir selalu
 * barang yang bermasalah — itulah alasan penukarannya ada. Baku `GOOD` di sini menuntut satu
 * ketukan tambahan pada hampir setiap baris, dan ketukan yang hampir selalu perlu adalah
 * ketukan yang suatu hari terlupa.
 */
export const KONDISI_AWAL: StockCondition = "SPOILED";
