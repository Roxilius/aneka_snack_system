/** @type {import('tailwindcss').Config} */
// Token MIRROR @anekasnack/theme lewat CSS variable di global.css (arah visual 1b "Karak
// Kaliang"). Nilai warna TIDAK ditulis di sini supaya satu sumber kebenaran: ubah brand di
// packages/theme → salin ke global.css (mobile) & globals.css (web).
const withVar = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: withVar("background"),
        foreground: withVar("foreground"),
        card: { DEFAULT: withVar("card"), foreground: withVar("card-foreground") },
        muted: { DEFAULT: withVar("muted"), foreground: withVar("muted-foreground") },
        hint: withVar("hint"),
        decor: withVar("decor"),
        border: withVar("border"),
        input: withVar("input"),
        ring: withVar("ring"),
        primary: {
          DEFAULT: withVar("primary"),
          hover: withVar("primary-hover"),
          foreground: withVar("primary-foreground"),
          soft: withVar("primary-soft"),
          strong: withVar("primary-strong"),
        },
        success: {
          DEFAULT: withVar("success"),
          soft: withVar("success-soft"),
          strong: withVar("success-strong"),
        },
        warning: {
          DEFAULT: withVar("warning"),
          soft: withVar("warning-soft"),
          strong: withVar("warning-strong"),
        },
        danger: {
          DEFAULT: withVar("danger"),
          soft: withVar("danger-soft"),
          strong: withVar("danger-strong"),
          foreground: withVar("danger-foreground"),
        },
        info: { DEFAULT: withVar("info"), soft: withVar("info-soft"), strong: withVar("info-strong") },
      },
      borderRadius: { sm: "4px", md: "6px", lg: "8px", xl: "10px", "2xl": "14px" },
      fontFamily: {
        // Dimuat useAppFonts() (src/shared/theme/fonts.ts). Fallback = huruf sistem Android.
        sans: ["IBMPlexSans_400Regular", "System"],
        medium: ["IBMPlexSans_500Medium", "System"],
        semibold: ["IBMPlexSans_600SemiBold", "System"],
        bold: ["IBMPlexSans_700Bold", "System"],
        // Angka uang & doc_no — monospace sistem (tanpa menambah berkas font di APK).
        mono: ["monospace"],
      },
      fontSize: {
        xs: "12px",
        sm: "13px",
        base: "15px",
        lg: "17px",
        xl: "20px",
        "2xl": "24px",
        "3xl": "29px",
      },
    },
  },
  plugins: [],
};
