import { useFonts } from "expo-font";
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  IBMPlexSans_700Bold,
} from "@expo-google-fonts/ibm-plex-sans";

/**
 * Huruf UI mobile = IBM Plex Sans (sama dengan web, arah 1b). Angka uang & `doc_no`
 * memakai monospace sistem (`font-mono`) supaya APK tetap ringan untuk HP entry-level —
 * IBM Plex Mono tidak ikut dibundel.
 * Dipanggil sekali di app/_layout.tsx; render splash sampai `true`.
 */
export function useAppFonts(): boolean {
  const [loaded] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_700Bold,
  });
  return loaded;
}
