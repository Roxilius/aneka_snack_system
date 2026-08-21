import { View } from "react-native";
import { cn } from "@/src/shared/lib/cn";
import { Text } from "./Text";
import { TONE_BG, TONE_FG, type Tone } from "./tone";

/**
 * Chip status (trip, outlet, top-up). Satu komponen supaya pasangan `*-soft`/`*-strong`
 * tidak diketik ulang di tiap layar — sebelumnya tiap layar memegang peta `TONE_STATUS`
 * berisi kelas mentah, dan nilainya sudah mulai berselisih (`rounded-sm` vs `rounded-full`,
 * `py-0.5` vs `py-1`).
 *
 * Pembungkusnya `View`, bukan `Text` berpadding: label panjang yang membungkus di dalam
 * `Text` berpadding menghasilkan pil yang sudutnya terpotong di baris kedua.
 *
 * PEMETAAN status → `tone` tetap milik masing-masing fitur. Chip tidak boleh tahu ada enum
 * bernama `TripStatus`; ia hanya tahu warna.
 */
export function Chip({
  label,
  tone = "netral",
  className,
}: {
  label: string;
  tone?: Tone;
  className?: string;
}) {
  return (
    <View className={cn("shrink rounded-full px-2.5 py-1", TONE_BG[tone], className)}>
      <Text size="xs" className={cn("font-semibold", TONE_FG[tone])}>
        {label}
      </Text>
    </View>
  );
}
