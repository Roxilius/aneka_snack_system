/**
 * Pesan gagal untuk layar mutasi lapangan — dan, di build DEV, sebab aslinya.
 *
 * <b>Kenapa ini ada.</b> Layar mutasi sengaja tidak memajang isi galat mentah kepada sales:
 * pesan `FieldMutationError` sudah ditulis dalam bahasa yang bisa ditindaklanjuti, sedangkan
 * galat lain (SQLite, jaringan, bug) hanya akan membuat orang di pinggir jalan membaca
 * kalimat yang tak bisa dikerjakannya. Aturan itu benar — tetapi pada kegagalan yang BUKAN
 * `FieldMutationError`, akibatnya kalimat generik yang sama menutupi setiap sebab: kolom
 * database yang belum ada, tabel yang hilang, dan bug sungguhan terlihat identik.
 *
 * Dua hal yang dilakukannya:
 *
 * 1. <b>SELALU mencatat ke konsol</b> — di Metro, jejaknya lengkap dengan stack. Ini
 *    satu-satunya jejak yang dipunyai pengembang saat sales melaporkan "gagal terus".
 * 2. <b>Menempelkan sebab aslinya HANYA di `__DEV__`</b>. Build rilis tetap memajang
 *    kalimat yang bersih; yang sedang menjalankannya dari Metro melihat apa yang benar-benar
 *    terjadi tanpa harus menebak.
 */
export function failureMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error);
  console.error(`[mutasi gagal] ${fallback}`, error);
  return __DEV__ ? `${fallback}\n\n[dev] ${raw}` : fallback;
}
