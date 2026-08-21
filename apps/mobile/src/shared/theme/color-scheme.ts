import { useEffect, useState } from "react";
import { useColorScheme as useNativewindColorScheme } from "nativewind";
import { PREFERENCE_KEYS } from "@/src/services/preferences";
import { createPersistedPreference } from "@/src/shared/lib/persisted-preference";

/**
 * Mode terang/gelap mobile di atas NativeWind (`darkMode: "class"`).
 * Pilihan user **persist antar-restart** lewat `services/preferences`.
 *
 * Tiga nilai yang mungkin:
 * - `"light"` / `"dark"` → dipilih manual user (menang atas setelan sistem)
 * - `"system"` → ikut setelan Android (default; `app.json` → `userInterfaceStyle: "automatic"`)
 *
 * NativeWind hanya tahu mode yang SEDANG BERLAKU (terang atau gelap) — ia tak bisa
 * membedakan "gelap karena dipilih" dari "gelap karena sistem sedang gelap". Karena itu
 * PILIHANNYA disimpan terpisah di `themePreference`; layar Setelan menandai baris "Ikut
 * sistem" dari sana, bukan dari `colorScheme`. Tanpa pemisahan itu, memilih "Ikut sistem"
 * di perangkat bermode gelap akan langsung tampak menandai "Gelap".
 */
export type ThemePreference = "light" | "dark" | "system";

const THEME_PREFERENCES: readonly ThemePreference[] = ["light", "dark", "system"] as const;

const themePreference = createPersistedPreference<ThemePreference>(
  PREFERENCE_KEYS.colorScheme,
  "system",
  THEME_PREFERENCES,
);

/**
 * Dipanggil SEKALI di `app/_layout.tsx`. Membaca preferensi tersimpan lalu menerapkannya
 * sebelum layar pertama tampil, sehingga tidak ada kedip terang→gelap.
 * Kembaliannya `false` selama masih memuat — gabungkan dengan gate migrasi/huruf.
 */
export function useThemeBootstrap(): boolean {
  const { setColorScheme } = useNativewindColorScheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void themePreference.load().then((saved) => {
      if (!alive) return;
      setColorScheme(saved);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [setColorScheme]);

  return ready;
}

/** Dipakai ThemeToggle (Login) dan layar Setelan. Setiap perubahan langsung disimpan. */
export function useTheme(): {
  isDark: boolean;
  scheme: "light" | "dark";
  preference: ThemePreference;
  setScheme: (next: ThemePreference) => void;
  toggle: () => void;
} {
  const { colorScheme, setColorScheme } = useNativewindColorScheme();
  const preference = themePreference.use();
  const isDark = colorScheme === "dark";

  const setScheme = (next: ThemePreference) => {
    setColorScheme(next);
    themePreference.set(next);
  };

  return {
    isDark,
    /** Mode yang sedang dipakai setelah resolusi `system`. */
    scheme: colorScheme ?? "light",
    /** Yang DIPILIH user — termasuk `"system"`, yang tak terbaca dari `scheme`. */
    preference,
    setScheme,
    /** Toggle eksplisit terang ⇄ gelap (keluar dari mode `system`). */
    toggle: () => setScheme(isDark ? "light" : "dark"),
  };
}
