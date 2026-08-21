/**
 * Format tampilan Aneka — SATU-SATUNYA tempat `Intl.NumberFormat`/tanggal.
 * App JANGAN re-implement. Keputusan terkunci: uang = integer Rupiah; waktu
 * disimpan UTC dan DITAMPILKAN memakai zona tempat dokumennya dibuat.
 *
 * Waktu dokumen dipanggil dengan `tz`-nya (`formatDateTime(iso, doc.createdTz)`)
 * sehingga jam di layar sama dengan jam yang dilihat pembuatnya — dan hanya waktu
 * dokumen yang berlabel zona. Waktu NON-dokumen (dibuat-nya kategori, terakhir
 * masuk pengguna, waktu notifikasi) dipanggil tanpa argumen kedua dan berperilaku
 * persis seperti dulu: WIB, tanpa label. Itu disengaja — label ada untuk MEMBEDAKAN,
 * dan kalau semua angka berlabel WIB, daya bedanya hilang justru saat dibutuhkan.
 */
import type { IanaTimeZone, ISODateString, Rupiah } from "@anekasnack/types";

/** Zona tampilan DEFAULT (WIB) — dipakai bila pemanggil tak menyebut zona. */
export const DISPLAY_TIME_ZONE = "Asia/Jakarta";
const LOCALE = "id-ID";

/**
 * Bagian opsi zona untuk `Intl`: labelnya (WIB/WITA/WIT) hanya ikut bila pemanggil
 * MENYEBUT zona. `timeZoneName: "short"` sudah menghasilkan singkatan Indonesia
 * sendiri dari id IANA di locale id-ID — jangan tulis peta buatan tangan. Zona di
 * luar Indonesia menurun ke offset numerik ("Asia/Kuala_Lumpur" → "GMT+8"): jamnya
 * tetap benar, hanya labelnya yang bukan singkatan lokal.
 */
const zoneOpts = (tz: IanaTimeZone | undefined, withLabel: boolean) => ({
  timeZone: tz ?? DISPLAY_TIME_ZONE,
  ...(tz && withLabel ? { timeZoneName: "short" as const } : {}),
});

/**
 * Backend mengirim timestamp naif tanpa offset (mis. "2026-05-27T10:30:00") yang
 * bermakna UTC. `new Date()` menafsirkannya sebagai waktu LOKAL runtime — salah.
 * Normalisasi: bila string tak punya penanda zona, tambakan "Z" agar ditafsir UTC,
 * lalu ditampilkan di WIB.
 */
const toUtcDate = (iso: ISODateString): Date => {
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
  if (hasZone) return new Date(iso);
  /*
   * Bentuk TANGGAL-SAJA ("2026-07-25") harus dilengkapi jamnya lebih dulu. Menempelkan
   * "Z" begitu saja menghasilkan "2026-07-25Z", yang BUKAN format ISO yang sah — dan
   * inilah jebakannya: V8 (Node, browser) memaafkannya dan tetap mengurai, sedangkan
   * **Hermes menolaknya menjadi `Invalid Date`**. Akibatnya bug ini mustahil tertangkap
   * test mana pun di repo ini (semuanya berjalan di Node) dan hanya muncul di perangkat —
   * layar Trip sempat memajang "Mulai Invalid Date – Invalid Date" untuk
   * `plannedStartDate`/`plannedEndDate` yang datanya justru baik-baik saja.
   *
   * Tengah malam UTC dipilih, bukan tengah malam lokal: kolom DATE di backend tidak
   * membawa jam maupun zona, dan menafsirkannya di zona pembaca akan memundurkan
   * tanggalnya sehari bagi siapa pun yang berada di sebelah barat UTC.
   */
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  return new Date(dateOnly ? `${iso}T00:00:00Z` : `${iso}Z`);
};

/** Format Rupiah id-ID, mis. 15000 → "Rp 15.000". Tampilan saja (bukan otoritas uang). */
export const formatCurrency = (val: Rupiah | null | undefined): string =>
  new Intl.NumberFormat(LOCALE, {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val || 0);

/** Rupiah ringkas: "Rp 18,4 jt", "Rp 1,2 m". < 1 juta → {@link formatCurrency}. */
export const formatCurrencyCompact = (val: Rupiah | null | undefined): string => {
  const n = val || 0;
  if (n >= 1_000_000_000) return "Rp " + (n / 1_000_000_000).toFixed(1).replace(".", ",") + " m";
  if (n >= 1_000_000) return "Rp " + (n / 1_000_000).toFixed(1).replace(".", ",") + " jt";
  return formatCurrency(n);
};

/**
 * Tanda di depan angka yang sudah di-`Math.abs`. "+" hanya bila `signed`; nilai nol
 * tidak pernah bertanda.
 */
const signPrefix = (n: number, signed: boolean): string => {
  if (n < 0) return "-";
  return n > 0 && signed ? "+" : "";
};

/**
 * Selisih Rupiah ringkas dengan tanda: 2200000 → "+Rp 2,2 jt", -350000 → "-Rp 350.000".
 *
 * Ada di sini, bukan di komponen, karena `formatCurrencyCompact` tidak menangani
 * nilai negatif (perbandingan `>= 1_000_000` selalu gagal) — merakit tandanya di
 * layar akan menghasilkan "-Rp 2.200.000" untuk nilai yang seharusnya ringkas.
 * Angkanya sendiri TETAP datang dari backend; ini murni tampilan.
 */
export const formatCurrencyDelta = (val: number | null | undefined): string => {
  const n = val || 0;
  return signPrefix(n, true) + formatCurrencyCompact(Math.abs(n));
};

/**
 * Persen id-ID, maksimum 1 desimal: 8 → "8%", 8.4 → "8,4%", -3 → "-3%".
 * `signed` menambahkan "+" untuk nilai positif (dipakai chip pembanding dashboard).
 */
export const formatPercent = (
  val: number | null | undefined,
  opts?: { signed?: boolean },
): string => {
  const n = val || 0;
  const digits = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(Math.abs(n));
  return `${signPrefix(n, opts?.signed ?? false)}${digits}%`;
};

/** Angka id-ID dengan pemisah ribuan, 1000000 → "1.000.000" (tanpa "Rp"). */
export const formatNumber = (val: number | null | undefined): string =>
  new Intl.NumberFormat(LOCALE).format(val || 0);

/**
 * Tanggal + jam. Dengan `tz` ikut berlabel zona: "12 Agu 2026, 22.54 WITA".
 * Tanpa `tz` tidak berubah dari perilaku lamanya: "12 Agu 2026, 21.54".
 */
export const formatDateTime = (iso: ISODateString, tz?: IanaTimeZone): string =>
  toUtcDate(iso).toLocaleString(LOCALE, {
    ...zoneOpts(tz, true),
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Tanggal saja. `tz` tetap berpengaruh — dokumen pukul 23.30 WITA jatuh di TANGGAL
 * yang berbeda dari pembacaan WIB — tapi TIDAK berlabel: "12 Agu 2026 WITA" pada
 * teks tanpa jam terbaca ganjil.
 */
export const formatDate = (iso: ISODateString, tz?: IanaTimeZone): string =>
  toUtcDate(iso).toLocaleDateString(LOCALE, {
    ...zoneOpts(tz, false),
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

/**
 * Tanggal lengkap berhari, mis. "Sabtu, 25 Juli 2026" — dipakai header layar
 * back-office. Sama seperti {@link formatDate}: `tz` memengaruhi tanggalnya,
 * bukan menambah label.
 */
export const formatDateFull = (iso: ISODateString, tz?: IanaTimeZone): string =>
  toUtcDate(iso).toLocaleDateString(LOCALE, {
    ...zoneOpts(tz, false),
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

/** Jam saja. Dengan `tz` ikut berlabel zona: "22.54 WITA". */
export const formatTime = (iso: ISODateString, tz?: IanaTimeZone): string =>
  toUtcDate(iso).toLocaleTimeString(LOCALE, {
    ...zoneOpts(tz, true),
    hour: "2-digit",
    minute: "2-digit",
  });

/** Kelompokkan digit dengan pemisah ribuan: "1000000" → "1.000.000". */
export const groupDigits = (text: string | number | null | undefined): string => {
  const digits = String(text ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

/** Parse teks currency ber-grup kembali ke integer Rupiah. */
export const parseCurrency = (text: string | number | null | undefined): Rupiah =>
  parseInt(String(text ?? "").replace(/\D/g, ""), 10) || 0;

/**
 * Topeng isian DESIMAL non-uang: berat kemasan (kg).
 *
 * `groupDigits` tidak bisa dipakai untuk ini — ia membuang SEMUA non-digit, sehingga
 * "12,5" jadi 125. Beratnya sepuluh kali lipat tanpa satu pun tanda bahwa ada yang salah.
 *
 * Aturannya sengaja sempit dan tak menghakimi isi:
 * - hanya digit dan SATU pemisah desimal; koma maupun titik diterima saat mengetik dan
 *   dinormalkan jadi koma (papan-ketik numerik ponsel mengirim titik, sedangkan yang
 *   dibaca orang Indonesia adalah koma);
 * - pemisah di AWAL dipertahankan sebagai "0," — mengetik ",5" adalah cara yang lazim;
 * - pemisah di AKHIR dipertahankan apa adanya, sebab "12," adalah keadaan SAH di tengah
 *   pengetikan "12,5". Membuangnya membuat pemisah mustahil diketik sama sekali.
 *
 * Uang TIDAK memakai ini: Rupiah tak punya pecahan (conventions.md §37).
 */
export const groupDecimal = (text: string | number | null | undefined): string => {
  const raw = String(text ?? "").replace(/[^\d.,]/g, "");
  if (!raw) return "";
  // Pemisah PERTAMA yang menang; sisanya dibuang — "1,2,3" adalah salah ketik, dan
  // menolaknya diam-diam lebih baik daripada mengirim angka yang tak bisa di-parse.
  const [head = "", ...rest] = raw.split(/[.,]/);
  if (rest.length === 0) return head;
  return `${head || "0"},${rest.join("").replace(/\D/g, "")}`;
};

/**
 * Parse teks desimal ber-topeng → number. `null` bila kosong atau tak masuk akal.
 *
 * `null`, bukan 0: berat memang OPSIONAL pada packing list, dan "tidak ditimbang"
 * berbeda dari "0 kg". Menyamakannya membuat tarif ekspedisi dihitung dari berat nol.
 */
export const parseDecimal = (text: string | number | null | undefined): number | null => {
  const normal = String(text ?? "").trim().replace(",", ".");
  if (!normal) return null;
  const value = Number(normal);
  return Number.isFinite(value) ? value : null;
};
