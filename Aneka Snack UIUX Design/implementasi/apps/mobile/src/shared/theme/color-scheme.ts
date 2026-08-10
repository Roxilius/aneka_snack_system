import { useEffect, useState } from "react";
import { useColorScheme as useNativewindColorScheme } from "nativewind";
import { PREFERENCE_KEYS, preferences } from "@/src/services/preferences";

/**
 * Mode terang/gelap mobile di atas NativeWind (`darkMode: "class"`).
 * Pilihan user **persist antar-restart** lewat `services/preferences`.
 *
 * Tiga nilai yang mungkin:
 * - `"light"` / `"dark"` → dipilih manual user (menang atas setelan sistem)
 * - `"system"` → ikut setelan Android (default; `app.json` → `userInterfaceStyle: "automatic"`)
 */
export type ThemePreference = "light" | "dark" | "system";

const VALID: readonly ThemePreference[] = ["light", "dark", "system"] as const;

function isValid(v: string | null): v is ThemePreference {
  return !!v && (VALID as readonly string[]).includes(v);
}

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
    void preferences.get(PREFERENCE_KEYS.colorScheme).then((saved) => {
      if (!alive) return;
      setColorScheme(isValid(saved) ? saved : "system");
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [setColorScheme]);

  return ready;
}

/** Dipakai ThemeToggle (Login) dan menu Setting. Setiap perubahan langsung disimpan. */
export function useTheme() {
  const { colorScheme, setColorScheme } = useNativewindColorScheme();
  const isDark = colorScheme === "dark";

  const setScheme = (next: ThemePreference) => {
    setColorScheme(next);
    void preferences.set(PREFERENCE_KEYS.colorScheme, next);
  };

  return {
    isDark,
    /** Mode yang sedang dipakai setelah resolusi `system`. */
    scheme: colorScheme ?? "light",
    setScheme,
    /** Toggle eksplisit terang ⇄ gelap (keluar dari mode `system`). */
    toggle: () => setScheme(isDark ? "light" : "dark"),
  };
}
