/**
 * Kontrak data combobox — MURNI, tanpa `"use client"`.
 *
 * Terpisah dari `shared/ui/combobox.tsx` karena sisi SERVER ikut memakainya: Server
 * Action pemasok `fetcher` mengimpor `COMBOBOX_PAGE_SIZE` untuk menentukan `size`
 * permintaan. Konstanta yang diekspor dari modul `"use client"` tidak sampai utuh ke
 * kode server — nilainya hilang, `size` tak jadi dikirim, dan endpoint memakai default
 * 20 sehingga dropdown menampilkan 20 baris padahal ambangnya 6. Itu bukan hipotesis:
 * bug tersebut sempat lolos ke layar dan baru terlihat saat popover dibuka.
 *
 * Alasan yang sama sudah memisahkan `params.ts` tiap fitur dari `api/views.ts`.
 */

export interface ComboboxOption {
  value: string;
  label: string;
  /** Keterangan kecil di kanan, mis. awalan SKU kategori atau kode BPS provinsi. */
  hint?: string;
}

export interface ComboboxPage {
  options: ComboboxOption[];
  /** Total di server, bukan panjang `options` — dasar baris "persempit pencarian". */
  total: number;
}

/** Jumlah baris yang terlihat sebelum pengguna diminta mempersempit pencarian. */
export const COMBOBOX_PAGE_SIZE = 6;
