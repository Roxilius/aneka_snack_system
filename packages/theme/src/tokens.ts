/**
 * Design tokens Aneka Snack — arah visual final **1b “Karak Kaliang”**.
 * Sumber kebenaran tunggal: ubah brand HANYA di file ini, lalu sinkronkan mirror-nya
 * di `apps/web/src/app/globals.css` dan `apps/mobile/global.css` (nama var identik).
 * JANGAN hardcode hex di komponen — pakai kelas semantik (bg-primary, text-muted-foreground, …).
 *
 * Palet: hijau pandan-tua di atas netral kehijauan. Radius kecil (4–8px) dan IBM Plex
 * membuat tabel padat Gudang terasa rapi seperti spreadsheet yang sudah mereka kenal.
 */

export const palette = {
  white: "#ffffff",
  black: "#000000",

  /** Hijau pandan — aksi utama & identitas. */
  primary: {
    DEFAULT: "#0e7a6b",
    50: "#eff7f5",
    100: "#d7ece8",
    200: "#afdad3",
    300: "#7fc3b9",
    400: "#46a597",
    500: "#178b7c",
    600: "#0e7a6b",
    700: "#0b655a",
    800: "#0a5049",
    900: "#093f3a",
  },

  /** Aksen emas kunyit — dipakai SANGAT sedikit sebagai penanda perhatian. */
  accent: { DEFAULT: "#c2871a", soft: "#f7ebd2", strong: "#8a5e0c" },

  /** Netral kehijauan (teks, garis, latar) — bukan slate; menjaga nuansa pandan. */
  neutral: {
    50: "#f6f8f7",
    100: "#edf2f0",
    200: "#dae4e1",
    300: "#c0cfcb",
    400: "#9bb0ab",
    500: "#7c918c",
    550: "#6b807b",
    575: "#5a6d68",
    600: "#5c716c",
    700: "#3e524d",
    800: "#2c3f3a",
    850: "#21332f",
    875: "#172824",
    900: "#101e1b",
    925: "#0e1f1b",
    950: "#0a1412",
  },

  /**
   * Feedback. `soft` = latar chip/banner, `DEFAULT` = ikon/garis, `strong` = teks di atas soft
   * (rasio kontras ≥ 4.5:1 pada mode terang).
   */
  success: { DEFAULT: "#1c7f4e", soft: "#dff0e7", strong: "#155f3b" },
  warning: { DEFAULT: "#c2871a", soft: "#f7ebd2", strong: "#8a5e0c" },
  danger: { DEFAULT: "#b3372c", soft: "#f8e1de", strong: "#8b2a21" },
  info: { DEFAULT: "#26658f", soft: "#e0ebf3", strong: "#1f5478" },

  /** Varian feedback untuk mode gelap (soft = latar redup, strong = teks terang). */
  successDark: { DEFAULT: "#4fb37b", soft: "#152e20", strong: "#4fb37b" },
  warningDark: { DEFAULT: "#e0b155", soft: "#332813", strong: "#e0b155" },
  dangerDark: { DEFAULT: "#e96b5c", soft: "#33201c", strong: "#efa097" },
  infoDark: { DEFAULT: "#5fa8d6", soft: "#152634", strong: "#5fa8d6" },
} as const;

/** Radius kecil — karakter “rapi & presisi” arah 1b. */
export const radii = {
  none: 0,
  sm: 4,
  md: 6,
  lg: 8,
  xl: 10,
  "2xl": 14,
  full: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 48,
} as const;

export const fontSizes = {
  xs: 12,
  sm: 13,
  base: 15,
  lg: 17,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
} as const;

export const fontWeights = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

/**
 * Keluarga huruf. `display` untuk judul, `body` untuk UI,
 * `mono` WAJIB untuk `doc_no` dan nominal Rupiah (angka rata kolom).
 */
export const fonts = {
  display: "Sora",
  body: "IBM Plex Sans",
  mono: "IBM Plex Mono",
} as const;

/** Tinggi minimum kontrol — mobile mengikuti target sentuh ≥ 44px (Sales satu tangan). */
export const controlHeight = {
  web: 46,
  webButton: 48,
  mobile: 52,
  mobileButton: 56,
} as const;

/** Skema warna semantik per mode (dipetakan ke CSS vars web & mobile). */
export const semanticColors = {
  light: {
    background: palette.neutral[50],
    foreground: palette.neutral[925],
    card: palette.white,
    cardForeground: palette.neutral[925],
    muted: palette.neutral[100],
    mutedForeground: palette.neutral[600],
    /** Teks petunjuk/instruksi — WAJIB lolos WCAG AA (4.92:1 di atas background). */
    hint: palette.neutral[575],
    /** Teks dekoratif saja (chrome URL, nomor versi, placeholder) — bukan instruksi. */
    decor: palette.neutral[550],
    border: palette.neutral[200],
    input: palette.neutral[200],
    ring: palette.primary.DEFAULT,
    primary: palette.primary.DEFAULT,
    primaryHover: palette.primary[700],
    primaryForeground: palette.white,
    primarySoft: palette.primary[100],
    primaryStrong: palette.primary[700],
    success: palette.success.DEFAULT,
    successSoft: palette.success.soft,
    successStrong: palette.success.strong,
    warning: palette.warning.DEFAULT,
    warningSoft: palette.warning.soft,
    warningStrong: palette.warning.strong,
    danger: palette.danger.DEFAULT,
    dangerSoft: palette.danger.soft,
    dangerStrong: palette.danger.strong,
    /**
     * Teks/ikon DI ATAS `danger` — pasangan yang dirancang, bukan kebetulan.
     *
     * Tanpa token ini tombol merusak terpaksa meminjam `primaryForeground`, dan
     * keterbacaannya lalu bergantung pada kebetulan bahwa warna teks milik hijau
     * kebetulan juga cocok di atas merah. Begitu salah satu brand color digeser,
     * yang pertama patah adalah tombol yang paling tidak boleh salah dibaca.
     * Putih di atas #b3372c = 6,0:1 (lolos WCAG AA).
     */
    dangerForeground: palette.white,
    info: palette.info.DEFAULT,
    infoSoft: palette.info.soft,
    infoStrong: palette.info.strong,
  },
  dark: {
    background: palette.neutral[950],
    foreground: "#e9f2ef",
    card: palette.neutral[900],
    cardForeground: "#e9f2ef",
    muted: palette.neutral[875],
    mutedForeground: "#8aa39d",
    hint: "#7e9a94",
    decor: "#6b8580",
    border: palette.neutral[850],
    input: palette.neutral[850],
    ring: "#35c2ac",
    primary: "#35c2ac",
    primaryHover: "#54d6c1",
    primaryForeground: "#062120",
    primarySoft: "#0f3330",
    primaryStrong: "#35c2ac",
    success: palette.successDark.DEFAULT,
    successSoft: palette.successDark.soft,
    successStrong: palette.successDark.strong,
    warning: palette.warningDark.DEFAULT,
    warningSoft: palette.warningDark.soft,
    warningStrong: palette.warningDark.strong,
    danger: palette.dangerDark.DEFAULT,
    dangerSoft: palette.dangerDark.soft,
    dangerStrong: palette.dangerDark.strong,
    /**
     * GELAP, bukan putih. `danger` tema gelap adalah salmon terang (#e96b5c) — teks putih
     * di atasnya cuma 2,2:1 dan praktis tak terbaca. Nilai ini 5,7:1, dan polanya sama
     * dengan `primaryForeground` gelap yang juga hampir hitam di atas hijau terang.
     */
    dangerForeground: "#2a100c",
    info: palette.infoDark.DEFAULT,
    infoSoft: palette.infoDark.soft,
    infoStrong: palette.infoDark.strong,
  },
} as const;

export type ColorMode = keyof typeof semanticColors;
export type SemanticColorName = keyof (typeof semanticColors)["light"];
