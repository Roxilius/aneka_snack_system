import { IBM_Plex_Mono, IBM_Plex_Sans, Sora } from "next/font/google";

/**
 * Huruf arah visual 1b "Karak Kaliang" (nilainya di @anekasnack/theme → `fonts`).
 * Variabel CSS di-konsumsi globals.css: --font-display / --font-sans / --font-mono.
 */
export const fontDisplay = Sora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-sora",
  display: "swap",
});

export const fontBody = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

export const fontMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const fontVariables = [fontDisplay.variable, fontBody.variable, fontMono.variable].join(" ");
