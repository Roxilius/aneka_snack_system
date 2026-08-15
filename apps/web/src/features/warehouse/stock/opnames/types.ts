/** HANYA view/form types — entity `StockOpname` tetap di `@anekasnack/types`. */
import type { StockCondition } from "@anekasnack/types";

/**
 * Satu baris hitung fisik.
 *
 * `systemQty` DITAMPILKAN tapi tidak dikirim — server membacanya sendiri dari
 * `stock_balances` saat opname disimpan. Ia ada di sini semata sebagai pembanding di
 * layar, dan karena itu selisih yang dipajang adalah PERKIRAAN: bila ada mutasi lain
 * masuk di sela-sela penghitungan, angka resmi yang dipakai server bisa berbeda. Itu
 * benar dan disengaja — catatan sistem saat opname disimpan yang menentukan koreksinya,
 * bukan salinan yang sudah basi di layar.
 *
 * `actualQty` STRING, bukan number: isian kosong harus bisa dibedakan dari nol. "Belum
 * dihitung" dan "dihitung, hasilnya nol" adalah dua hal yang berbeda — yang kedua
 * MENGHAPUS seluruh saldo baris itu.
 */
export interface OpnameDraftRow {
  rowId: string;
  productId: string;
  productName: string;
  condition: StockCondition;
  systemQty: number;
  actualQty: string;
  /** Baris yang ditambahkan manual (barang ada fisik tapi tak tercatat sistem). */
  addedManually: boolean;
}

export interface OpnameFormValues {
  locationId: string;
  opnameDate: string;
  /** Hanya relevan bila lokasi bertipe VAN; kosong untuk opname gudang. */
  tripId: string;
  notes: string;
  rows: OpnameDraftRow[];
}
