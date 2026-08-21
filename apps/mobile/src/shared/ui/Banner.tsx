import { View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { Text } from "./Text";

/**
 * Banner status bertoken — dipakai untuk error login, konfirmasi, dan indikator offline.
 * Satu komponen agar warna/ikon per tone konsisten di semua layar.
 */
type Tone = "danger" | "success" | "warning" | "info";

const TONE: Record<Tone, { box: string; title: string; body: string; icon: keyof typeof Feather.glyphMap; iconClass: string }> = {
  danger: {
    box: "bg-danger-soft border-danger/40",
    title: "text-danger-strong",
    body: "text-danger-strong",
    icon: "alert-circle",
    iconClass: "text-danger",
  },
  success: {
    box: "bg-success-soft border-success/40",
    title: "text-success-strong",
    body: "text-success-strong",
    icon: "check-circle",
    iconClass: "text-success",
  },
  warning: {
    box: "bg-warning-soft border-warning/40",
    title: "text-warning-strong",
    body: "text-warning-strong",
    icon: "wifi-off",
    iconClass: "text-warning",
  },
  info: {
    box: "bg-info-soft border-info/40",
    title: "text-info-strong",
    body: "text-info-strong",
    icon: "info",
    iconClass: "text-info",
  },
};

export function Banner({
  tone,
  title,
  message,
  icon,
  className,
}: {
  tone: Tone;
  title?: string;
  message: string;
  icon?: keyof typeof Feather.glyphMap;
  className?: string;
}) {
  const t = TONE[tone];
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOut.duration(140)}
      accessibilityRole={tone === "danger" ? "alert" : undefined}
      accessibilityLiveRegion={tone === "danger" ? "assertive" : "polite"}
      className={cn("flex-row gap-3 rounded-lg border p-3.5", t.box, className)}
    >
      <Feather name={icon ?? t.icon} size={19} className={cn("mt-0.5", t.iconClass)} />
      <View className="flex-1">
        {title ? (
          <Text size="sm" className={cn("font-semibold", t.title)}>
            {title}
          </Text>
        ) : null}
        {/* Tanpa `leading-*`: tinggi baris ikut diskalakan `Text`, dan mengunci angkanya
            kembali membuat kalimat dua baris saling menindih pada mode teks Besar. */}
        <Text size="sm" className={cn(t.body, title && "mt-0.5")}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}
