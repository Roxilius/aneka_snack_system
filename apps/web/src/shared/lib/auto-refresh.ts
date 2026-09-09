/**
 * Kontrak penyegaran berkala — MURNI, tanpa `"use client"`.
 *
 * Terpisah dari `shared/ui/auto-refresh.tsx` dengan alasan yang sama seperti
 * `shared/lib/combobox.ts`: nilai yang diekspor dari modul `"use client"` tidak
 * sampai utuh ke kode server. Selama interval hanya dipakai komponen klien hal itu
 * tak terasa, tapi begitu ada Server Action atau `revalidate` yang perlu MENYETEL
 * ambang yang sama, konstantanya diam-diam hilang dan angkanya jatuh ke default —
 * persis kegagalan `COMBOBOX_PAGE_SIZE` yang sempat lolos ke layar. Jadi
 * konstantanya berdiri di sini SEJAK AWAL, bukan dipindahkan setelah patah.
 *
 * Isinya juga sengaja bebas `Date.now()`: umur data dihitung dari dua waktu yang
 * DIBERIKAN pemanggil (waktu server & waktu potret), supaya fungsinya bisa dibaca
 * dan diprediksi tanpa bergantung pada jam mesin yang menjalankannya.
 */

/**
 * Jarak antar penyegaran otomatis layar pemantauan (ms).
 *
 * 30 detik adalah kompromi: posisi sales bergerak dalam hitungan menit, sedangkan
 * setiap penyegaran adalah satu putaran permintaan penuh ke backend. Angka yang
 * lebih kecil tidak membuat datanya lebih baru — ia hanya membebani server dengan
 * jawaban yang sama.
 */
export const AUTO_REFRESH_INTERVAL_MS = 30_000;

/**
 * Umur data dalam DETIK: selisih `serverTime` (waktu server saat potret dibuat)
 * dengan `at` (waktu kejadian yang diukur), keduanya string ISO-8601.
 *
 * Sengaja memakai waktu SERVER sebagai acuan, bukan jam browser: jam klien bisa
 * meleset menit-menit dan menghasilkan umur negatif atau "3 menit lalu" pada data
 * yang baru saja tiba. Aturan yang sama dipakai `owner/receivables` untuk
 * `daysOverdue` — yang memutuskan umur sebuah baris adalah server.
 *
 * Mengembalikan `null` bila salah satu waktunya tidak bisa dibaca, supaya layar
 * bisa MENGAKU tidak tahu alih-alih memajang `NaN`. Hasil negatif (potret yang
 * waktunya mendahului acuan) dijepit ke 0.
 */
export function dataAgeSeconds(serverTime: string, at: string): number | null {
  const reference = Date.parse(serverTime);
  const measured = Date.parse(at);
  if (Number.isNaN(reference) || Number.isNaN(measured)) return null;
  return Math.max(0, Math.floor((reference - measured) / 1000));
}

/**
 * Kalimat umur data yang ringkas ("baru saja", "45 detik lalu", "3 menit lalu").
 *
 * `null` masuk sebagai "waktu tidak diketahui" — bukan dihilangkan — sebab
 * keterangan yang hilang terbaca sebagai data yang segar, dan itu justru
 * kebalikan dari yang terjadi.
 */
export function formatDataAge(seconds: number | null): string {
  if (seconds === null) return "waktu tidak diketahui";
  if (seconds < 5) return "baru saja";
  if (seconds < 60) return `${seconds} detik lalu`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  return `${hours} jam lalu`;
}
