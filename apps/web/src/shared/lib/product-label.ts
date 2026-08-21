/**
 * Label produk untuk LAYAR — bukan tempat menaruh id ketika namanya tak ada.
 *
 * Ada karena kebocoran yang sama sempat muncul di lima tempat sekaligus (peringatan
 * "melebihi stok" pada Muat Van, kartu titipan, kotak masuk top-up, dan dua selektor),
 * semuanya lewat pola `productName ?? productId`. UUID di layar bukan sekadar jelek: ia
 * tidak bisa ditindaklanjuti siapa pun — staf gudang tidak menghafal id, dan pesan yang
 * menyebutnya menghentikan pekerjaan alih-alih mengarahkannya.
 *
 * Nama produk memang BOLEH null di beberapa kontrak (produk yang sudah dihapus setelah
 * dokumennya terbit), jadi cadangannya wajib ada — tapi cadangan itu harus MENGAKU tidak
 * tahu, bukan memuntahkan kunci basis data.
 */
export const PRODUK_TANPA_NAMA = "Produk tanpa nama";

export function labelProduk(nama: string | null | undefined): string {
  const bersih = nama?.trim();
  return bersih ? bersih : PRODUK_TANPA_NAMA;
}
