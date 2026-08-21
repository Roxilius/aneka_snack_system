/**
 * Perakit query string untuk jalur baca dokumen lapangan.
 *
 * Turun ke `shared/lib` karena dipakai LIMA fitur (biaya, top-up, cargo, titipan, muatan
 * van, rencana kunjungan) — dan `features/*` dilarang saling impor, jadi menyalinnya per
 * fitur berarti enam salinan aturan yang sama. Satu di antaranya yang paling mudah
 * menyimpang: pembuangan nilai kosong di bawah.
 */

/**
 * Nilai `undefined` dan string kosong DIBUANG, tidak dikirim sebagai parameter kosong.
 *
 * Itu bukan kerapian melainkan pagar: `?locationId=` (kosong) dibaca backend sebagai
 * "tanpa filter", yaitu seluruh lokasi — dan pemanggilnya menuliskan hasilnya sebagai isi
 * satu lokasi. Pemanggil yang nilainya boleh kosong karena itu WAJIB memeriksanya sendiri
 * lebih dulu (lihat `refreshVanStock`).
 */
export const qs = (params: Record<string, string | number | undefined>): string => {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") sp.set(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
};
