import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { useTextScaleFactor } from "@/src/shared/theme/text-scale";

/**
 * Teks UI yang MENGIKUTI setelan "Ukuran teks" (Profil → Setelan).
 *
 * **Ukuran datang dari prop `size`, bukan dari kelas `text-*`.** NativeWind mengompilasi
 * `text-sm` menjadi piksel tetap saat build, jadi kelas itu mustahil digeser saat aplikasi
 * berjalan. Karena itu jangan menggabungkan keduanya: `<Text size="sm" className="text-lg">`
 * akan mengunci ukurannya kembali dan setelan pengguna berhenti bekerja tanpa satu pun
 * pesan kesalahan. `className` di sini untuk WARNA, TEBAL, dan tata letak saja.
 *
 * **SELURUH teks UI melewati komponen ini** — termasuk label di dalam `Button`, `Input`,
 * dan `Banner`, dan termasuk layar Login. Keempatnya dulu dikecualikan, dan akibatnya satu
 * layar bisa memuat dua ukuran huruf untuk teks yang setara: judul bagian ikut membesar
 * sementara label `Input` tepat di sebelahnya tidak. Yang dilihat pengguna bukan
 * pengecualian yang disengaja, melainkan setelan yang setengah bekerja. Jadi jangan
 * menambah `<Text>` React Native mentah berkelas `text-*` di primitif mana pun.
 *
 * Angka di bawah MENCERMINKAN `theme.fontSize` di `tailwind.config.js`. Keduanya memang
 * duplikat — nilai Tailwind hidup di berkas konfigurasi JS yang tak bisa dibaca dari
 * runtime bundel. Bila skala di sana diubah, ubah juga di sini.
 */
export const TEXT_SIZE: Record<TextSize, number> = {
  xs: 12,
  sm: 13,
  base: 15,
  lg: 17,
  xl: 20,
  "2xl": 24,
  "3xl": 29,
};

export type TextSize = "xs" | "sm" | "base" | "lg" | "xl" | "2xl" | "3xl";

/**
 * Tinggi baris ikut diskalakan. Kalau hanya `fontSize` yang naik sementara `lineHeight`
 * tetap milik ukuran bawaan, huruf pada mode Besar akan saling menindih di paragraf
 * dua baris — dan yang terlihat pengguna adalah teks rusak, bukan teks besar.
 */
const LINE_HEIGHT_RATIO = 1.4;

export interface TextProps extends RNTextProps {
  size?: TextSize;
}

export function Text({ size = "base", style, ...props }: TextProps) {
  const factor = useTextScaleFactor();
  const fontSize = Math.round(TEXT_SIZE[size] * factor);

  return (
    <RNText
      style={[{ fontSize, lineHeight: Math.round(fontSize * LINE_HEIGHT_RATIO) }, style]}
      {...props}
    />
  );
}

/**
 * Ukuran huruf terskala untuk komponen yang BUKAN `<Text>` — yaitu `TextInput`.
 *
 * Isian tidak bisa memakai `Text` (ia merender `RNText`), padahal teks yang DIKETIK
 * pengguna adalah teks yang paling ingin dibaca orang yang menyalakan setelan ini. Tanpa
 * hook ini, mode Besar menghasilkan layar ganjil: label "Password" membesar sementara
 * alamat email yang diketik di bawahnya tidak.
 *
 * Pemanggilnya WAJIB memakai `minHeight`, bukan `height` tetap, pada kotak isiannya —
 * huruf yang membesar di dalam kotak berukuran mati akan terpotong, dan yang terpotong
 * justru bagian yang sedang diketik.
 */
export function useUkuranTeks(size: TextSize = "base"): { fontSize: number; lineHeight: number } {
  const factor = useTextScaleFactor();
  const fontSize = Math.round(TEXT_SIZE[size] * factor);
  return { fontSize, lineHeight: Math.round(fontSize * LINE_HEIGHT_RATIO) };
}
