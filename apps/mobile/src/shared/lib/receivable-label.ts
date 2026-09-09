import { formatDate, formatDateTime, formatNumber } from "@anekasnack/format";

/**
 * Kalimat baku untuk PIUTANG OUTLET — dipakai menu Pembayaran dan hub outlet.
 *
 * Ada di `shared/` dengan alasan yang sama seperti angkanya ada di `db/read/receivables.ts`:
 * dua fitur memajang hal yang sama, dan `features/*` dilarang saling impor. Yang dijaga di
 * sini bukan angkanya melainkan KALIMATNYA — dua rumusan berbeda untuk keadaan yang sama
 * ("lewat jatuh tempo" vs "menunggak") membuat sales mengira keduanya menjawab pertanyaan
 * yang berbeda, lalu mencari beda yang tidak ada.
 *
 * Argumennya sengaja nilai polos, bukan `PiutangOutlet`: `shared/` adalah lapisan terbawah
 * dan tidak mengenal `db/`.
 */

/**
 * Ringkasan satu baris: berapa tagihan, dan kapan yang paling lama jatuh tempo.
 *
 * Tiga bentuk, dan ketiganya berbeda ARTINYA:
 * - "3 tagihan beredar · jatuh tempo terlama 20 Agu 2026, sudah lewat"
 * - "3 tagihan beredar · jatuh tempo terlama 20 Sep 2026"
 * - "3 tagihan beredar · jatuh tempo belum ditetapkan kantor"
 *
 * Yang ketiga tidak boleh diringkas menjadi tanda hubung atau dihilangkan begitu saja:
 * baris yang diam soal jatuh tempo terbaca sebagai baris yang belum jatuh tempo, dan itu
 * justru kebalikan dari yang mungkin terjadi.
 */
export function ringkasanPiutang(
  invoiceCount: number,
  dueDateTerlama: string | null,
  terlambat: boolean,
): string {
  const tagihan = `${formatNumber(invoiceCount)} tagihan beredar`;
  if (!dueDateTerlama) return `${tagihan} · jatuh tempo belum ditetapkan kantor`;
  /*
   * TANPA `tz`: `dueDate` adalah kolom DATE di backend — tanggal usaha, bukan momen. Zona
   * dokumen tidak berlaku padanya, dan memaksakannya justru bisa menggeser tanggalnya sehari.
   */
  const tanggal = formatDate(dueDateTerlama);
  return terlambat
    ? `${tagihan} · jatuh tempo terlama ${tanggal}, sudah lewat`
    : `${tagihan} · jatuh tempo terlama ${tanggal}`;
}

/**
 * Umur potret sinkron (UC-S-22 skenario A1) — dan kalimatnya sengaja MENYEBUT apa yang
 * berumur dan apa yang tidak.
 *
 * Angka piutang di layar dihitung dari tabel `invoices` LOKAL, jadi kuitansi yang sales catat
 * tanpa sinyal sudah ikut terhitung di detik ia mencatatnya. Yang berumur adalah sisi
 * satunya: tagihan yang terbit di kantor atau di perangkat sales lain baru masuk pada sinkron
 * berikutnya. Kalimat yang cuma berbunyi "data per <jam>" menjanjikan lebih dari itu —
 * pembacanya menyimpulkan pembayarannya sendiri pun belum terhitung, lalu mencatatnya lagi.
 *
 * `null` = perangkat ini belum pernah menarik data. Keadaan yang SAH (perangkat baru), dan
 * layar wajib mengatakannya begitu alih-alih memajang tanggal karangan.
 */
export function umurSinkronPiutang(syncedAt: string | null): string {
  if (!syncedAt) {
    return "Perangkat ini belum pernah menarik data kantor. Angka di sini hanya berasal dari yang tercatat di perangkat ini.";
  }
  return `Tagihan dari kantor per ${formatDateTime(syncedAt)}. Pembayaran yang Anda catat tanpa sinyal sudah ikut terhitung; tagihan baru yang terbit setelah jam itu belum.`;
}
