import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Aturan lebar & kolom — SATU tempat untuk seluruh aplikasi lapangan.
 *
 * Rotasi dibuka 19 Agu 2026 (`app.json` → `"orientation": "default"`), jadi mode rebah
 * benar-benar terjadi di tangan sales dan bukan lagi keadaan hipotetis. Sebelum berkas ini
 * ada, satu-satunya layar yang menyesuaikan diri (Beranda) menghitung ambangnya SENDIRI —
 * dan konstanta yang sama hidup di dua tempat (`Screen` dan `DashboardScreen`) selalu
 * berakhir berselisih: begitu batas lebar di `Screen` diubah, kisi KPI tetap menghitung
 * memakai angka lama dan kolomnya melebihi kotaknya tanpa satu pun pesan kesalahan.
 *
 * Tiga hal yang diurus di sini:
 *
 * 1. **Yang dihitung adalah lebar ISI, bukan lebar layar.** Isi berhenti melebar di batas
 *    maksimum (lihat `LEBAR_MAKS`) dan tepinya memakan padding + sisipan aman. Layar
 *    1.280 px karena itu TIDAK berhak atas lebih banyak kolom daripada tablet 800 px —
 *    keduanya memajang kotak selebar yang sama.
 * 2. **Sisipan aman ikut dihitung.** Justru di LANSKAP poni berada di samping, dan pada
 *    ponsel rebah ia bisa memakan 90 px — cukup untuk menjatuhkan satu kolom penuh.
 *    Menghitung dari lebar layar polos akan memberi kolom yang ruangnya tidak ada.
 * 3. **Kelas basis berupa STRING STATIS.** Tailwind memindai berkas, bukan nilai runtime:
 *    `basis-1/${n}` menghasilkan kelas yang tidak pernah ikut ter-compile, dan akibatnya
 *    bukan galat melainkan kisi yang diam-diam runtuh jadi satu kolom.
 */

export type VarianLebar = "baca" | "daftar";

/**
 * Dua batas, dan bedanya bukan selera.
 *
 * `baca` (768) untuk teks & form: baris teks yang membentang lebih lebar harus dibaca
 * dengan menggerakkan kepala, dan isian form yang melar selebar tablet membuat label dan
 * nilainya terpisah sejauh mata harus melompat.
 *
 * `daftar` (1024) untuk layar yang isinya KOLOM: yang melebar di sana adalah jumlah
 * kolomnya, bukan panjang satu barisnya, jadi batas kenyamanan membaca tidak berlaku.
 */
export const LEBAR_MAKS: Record<VarianLebar, number> = {
  baca: 768,
  daftar: 1024,
};

/** Kelas Tailwind yang PERSIS sepadan dengan `LEBAR_MAKS`. Statis, sekali lagi. */
export const KELAS_LEBAR_MAKS: Record<VarianLebar, string> = {
  baca: "max-w-3xl",
  daftar: "max-w-5xl",
};

/** Padding tepi `Screen`. Dipakai di sini untuk menghitung lebar isi yang sebenarnya. */
export const PADDING_TEPI = 16;

/** Kelas basis per jumlah kolom. STRING STATIS — lihat catatan (3) di kepala berkas. */
const BASIS_KOLOM: Record<number, string> = {
  1: "basis-full",
  2: "basis-1/2",
  3: "basis-1/3",
  4: "basis-1/4",
};

/**
 * Lebar minimum satu sel, diturunkan dari apa yang masih TERBACA di sana — bukan dari
 * daftar ukuran perangkat, yang akan usang begitu ada ponsel dengan rasio lain.
 *
 * KPI: satu kartu memuat lencana ikon, label, dan angka rupiah. "Rp 12.345.678" pada
 * ukuran `lg` menuntut ±150 px; di bawah 170 px (termasuk padding kartu) ia membungkus
 * jadi tiga baris, dan memotongnya BUKAN pilihan — angka rupiah yang terpangkas adalah
 * angka yang salah.
 *
 * Daftar: satu baris memuat lencana 40 px, judul, keterangan, dan penanda di kanan. Di
 * bawah 340 px judul outlet ("Toko Berkah Jaya Simpang Empat") membungkus dua baris dan
 * daftar berhenti bisa dipindai sekilas — yang justru satu-satunya alasan ia berkolom.
 */
const MIN_LEBAR_KPI = 170;
const MIN_LEBAR_DAFTAR = 340;

/**
 * KPI tidak pernah turun ke SATU kolom, bahkan di ponsel tersempit: kartu KPI selebar
 * layar penuh membuat empat angka menuntut satu layar penuh gulir, dan yang dicari di
 * layar ringkasan justru perbandingan sekilas antar-angka.
 */
const KOLOM_KPI_MIN = 2;
const KOLOM_KPI_MAKS = 4;

/**
 * Daftar berhenti di DUA kolom meski ruangnya cukup untuk tiga. Daftar dipindai dari atas
 * ke bawah; kolom ketiga memaksa mata bergerak zig-zag dan urutan barisnya (nomor urut
 * kunjungan, misalnya) berhenti terbaca sebagai urutan.
 */
const KOLOM_DAFTAR_MIN = 1;
const KOLOM_DAFTAR_MAKS = 2;

/**
 * Ambang tablet memakai sisi TERPENDEK layar, bukan lebarnya: ponsel rebah 800×360 punya
 * lebar tablet tetapi tinggi yang jauh lebih sempit, dan menyebutnya tablet akan
 * memberinya tata letak yang tidak muat tingginya.
 */
const SISI_PENDEK_TABLET = 600;

export interface Responsive {
  /** Lebar isi yang benar-benar tersedia, setelah batas maksimum, padding, dan sisipan. */
  lebarIsi: number;
  /** Perangkat sedang REBAH (lanskap). */
  rebah: boolean;
  /** Sisi terpendek layar setara tablet — berlaku di kedua orientasi. */
  tablet: boolean;
  /** Jumlah kolom kisi KPI (2–4). */
  kolomKpi: number;
  /** Jumlah kolom daftar yang dipindai (1–2). */
  kolomDaftar: number;
  /** Kelas basis siap pakai untuk kisi KPI. */
  basisKpi: string;
  /** Kelas basis siap pakai untuk kisi daftar. */
  basisDaftar: string;
}

/**
 * `varian` WAJIB sama dengan prop `lebar` pada `Screen` layar itu. Keduanya menghitung
 * kotak yang sama: memberi hook ini `daftar` sementara `Screen`-nya `baca` menghasilkan
 * kolom yang lebih banyak daripada ruang yang benar-benar ada.
 */
export function useResponsive(varian: VarianLebar = "baca"): Responsive {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const lebarIsi = Math.max(
    0,
    Math.min(width - PADDING_TEPI * 2 - insets.left - insets.right, LEBAR_MAKS[varian]),
  );

  const kolomKpi = batasi(Math.floor(lebarIsi / MIN_LEBAR_KPI), KOLOM_KPI_MIN, KOLOM_KPI_MAKS);
  const kolomDaftar = batasi(
    Math.floor(lebarIsi / MIN_LEBAR_DAFTAR),
    KOLOM_DAFTAR_MIN,
    KOLOM_DAFTAR_MAKS,
  );

  return {
    lebarIsi,
    rebah: width > height,
    tablet: Math.min(width, height) >= SISI_PENDEK_TABLET,
    kolomKpi,
    kolomDaftar,
    basisKpi: BASIS_KOLOM[kolomKpi] ?? "basis-1/2",
    basisDaftar: BASIS_KOLOM[kolomDaftar] ?? "basis-full",
  };
}

function batasi(nilai: number, min: number, maks: number): number {
  return Math.min(Math.max(nilai, min), maks);
}
