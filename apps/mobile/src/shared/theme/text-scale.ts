import { useEffect, useState } from "react";
import { PREFERENCE_KEYS } from "@/src/services/preferences";
import { createPersistedPreference } from "@/src/shared/lib/persisted-preference";

/**
 * Ukuran teks UI — Kecil / Normal / Besar, persist antar-restart.
 *
 * **Kenapa ini ada dan kenapa bentuknya pengali, bukan kelas Tailwind.** NativeWind
 * mengompilasi `text-sm` dkk menjadi piksel TETAP saat build; tidak ada variabel CSS yang
 * bisa digeser saat aplikasi berjalan. Satu-satunya jalan mengubah seluruh ukuran teks
 * tanpa menulis ulang tiap kelas adalah menghitung `fontSize` di runtime — dan itulah yang
 * dilakukan `shared/ui/Text`.
 *
 * **Kenapa bukan `allowFontScaling` bawaan React Native.** Yang itu mengikuti setelan
 * huruf sistem Android; ia tidak bisa disetel dari dalam aplikasi, sedangkan yang diminta
 * adalah setelan milik aplikasi ini sendiri. Keduanya bisa hidup berdampingan: pengali di
 * sini dikalikan DI ATAS hasil penskalaan sistem.
 */
export type TextScale = "kecil" | "normal" | "besar";

const TEXT_SCALES: readonly TextScale[] = ["kecil", "normal", "besar"] as const;

/**
 * Rentangnya sengaja sempit (0,92–1,15). Tata letak lapangan penuh angka rupiah dan label
 * berdampingan; pengali 1,4 akan membuat baris "Rp 12.345.678" membungkus di hampir setiap
 * kartu, dan yang didapat pengguna bukan teks yang lebih terbaca melainkan layar yang
 * kacau. Yang butuh pembesaran ekstrem punya zoom sistem Android.
 */
const FACTOR: Record<TextScale, number> = {
  kecil: 0.92,
  normal: 1,
  besar: 1.15,
};

export const TEXT_SCALE_LABEL: Record<TextScale, string> = {
  kecil: "Kecil",
  normal: "Normal",
  besar: "Besar",
};

export const TEXT_SCALE_OPTIONS = TEXT_SCALES;

const textScale = createPersistedPreference<TextScale>(
  PREFERENCE_KEYS.textScale,
  "normal",
  TEXT_SCALES,
);

/**
 * Dipanggil SEKALI di `app/_layout.tsx` bersama gate tema/huruf. Tanpa ini teks tampil
 * pada ukuran bawaan lebih dulu lalu melompat begitu preferensi selesai dibaca.
 */
export function useTextScaleBootstrap(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void textScale.load().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return ready;
}

/** Pilihan user + penggantinya. Dipakai layar Setelan. */
export function useTextScale(): {
  value: TextScale;
  setValue: (next: TextScale) => void;
} {
  return { value: textScale.use(), setValue: textScale.set };
}

/** Pengali yang dipakai `shared/ui/Text` untuk menghitung `fontSize`. */
export function useTextScaleFactor(): number {
  return FACTOR[textScale.use()];
}
