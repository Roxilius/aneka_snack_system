import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";
import { cn } from "@/src/shared/lib/cn";

/**
 * Sakelar nyala/mati bertoken.
 *
 * Sengaja BUKAN `Switch` bawaan React Native: warnanya disetel lewat prop `trackColor`
 * dan `thumbColor` yang hanya menerima nilai warna literal — memakainya berarti menuliskan
 * hex di dalam layar, dan sakelar itu akan tetap berwarna terang saat tema gelap menyala.
 * Di sini seluruh warnanya kelas token, jadi ia ikut berganti bersama tema.
 */
const LEBAR = 48;
const TINGGI = 28;
const KNOP = 22;
const SELA = (TINGGI - KNOP) / 2;

export function Switch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: withSpring(value ? LEBAR - KNOP - SELA : SELA, { damping: 18, stiffness: 260 }) },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onValueChange(!value)}
      className={cn(disabled && "opacity-50")}
    >
      <View
        className={cn("justify-center rounded-full", value ? "bg-primary" : "bg-muted")}
        style={{ width: LEBAR, height: TINGGI }}
      >
        <Animated.View
          className={cn("rounded-full", value ? "bg-primary-foreground" : "bg-card")}
          style={[{ width: KNOP, height: KNOP }, style]}
        />
      </View>
    </Pressable>
  );
}
