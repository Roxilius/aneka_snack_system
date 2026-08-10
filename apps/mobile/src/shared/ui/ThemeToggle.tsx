import { Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useTheme } from "@/src/shared/theme/color-scheme";
import { cn } from "@/src/shared/lib/cn";

/**
 * Switch mode terang/gelap — **ikon saja** (tanpa teks), bentuk tombol bulat.
 * Dipakai di layar Login dan menu Setting.
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function ThemeToggle({ className }: { className?: string }) {
  const { isDark, toggle } = useTheme();
  const rotate = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotate.value}deg` }] }));

  return (
    <AnimatedPressable
      accessibilityRole="switch"
      accessibilityState={{ checked: isDark }}
      accessibilityLabel={isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
      hitSlop={8}
      onPress={() => {
        rotate.value = withSpring(rotate.value + 180, { damping: 14, stiffness: 160 });
        toggle();
      }}
      style={style}
      className={cn(
        "h-11 w-11 items-center justify-center rounded-lg border border-border bg-muted",
        className,
      )}
    >
      <Feather name={isDark ? "sun" : "moon"} size={19} className="text-muted-foreground" />
    </AnimatedPressable>
  );
}
