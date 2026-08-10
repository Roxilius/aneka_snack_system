import { useEffect } from "react";
import { Pressable, Text, type PressableProps } from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";

/**
 * Button rnr-style (NativeWind + cva) dengan umpan-balik tekan Reanimated.
 * Target sentuh ≥ 44px (default 56px) — Sales memakai satu tangan di dalam van.
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedFeather = Animated.createAnimatedComponent(Feather);

const box = cva("flex-row items-center justify-center gap-2.5 rounded-md px-4", {
  variants: {
    variant: {
      default: "bg-primary",
      outline: "border-[1.5px] border-primary bg-transparent",
      ghost: "bg-transparent",
      muted: "bg-muted",
    },
    size: { default: "h-14", md: "h-13", sm: "h-11" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const tint = cva("", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      outline: "text-primary",
      ghost: "text-primary",
      muted: "text-muted-foreground",
    },
  },
  defaultVariants: { variant: "default" },
});

const text = cva("font-semibold", {
  variants: { size: { default: "text-lg", md: "text-base", sm: "text-base" } },
  defaultVariants: { size: "default" },
});

interface ButtonProps extends PressableProps, VariantProps<typeof box> {
  label: string;
  /** Ikon Feather di kanan label (mis. "arrow-right"). */
  icon?: keyof typeof Feather.glyphMap;
  iconLeft?: keyof typeof Feather.glyphMap;
  loading?: boolean;
  loadingLabel?: string;
  className?: string;
}

export function Button({
  label,
  icon,
  iconLeft,
  loading,
  loadingLabel = "Memproses…",
  variant,
  size,
  disabled,
  className,
  ...props
}: ButtonProps) {
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const off = disabled || loading;
  const fg = tint({ variant });

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPressIn={() => {
        scale.value = withSpring(0.97, { damping: 18, stiffness: 320 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 18, stiffness: 320 });
      }}
      style={pressStyle}
      className={cn(box({ variant, size }), off && "opacity-60", className)}
      {...props}
    >
      {loading ? <Spinner className={fg} /> : iconLeft ? <Feather name={iconLeft} size={19} className={fg} /> : null}
      <Text className={cn(text({ size }), fg)}>{loading ? loadingLabel : label}</Text>
      {!loading && icon ? <Feather name={icon} size={19} className={fg} /> : null}
    </AnimatedPressable>
  );
}

function Spinner({ className }: { className?: string }) {
  const deg = useSharedValue(0);
  useEffect(() => {
    deg.value = withRepeat(withTiming(360, { duration: 800, easing: Easing.linear }), -1, false);
  }, [deg]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${deg.value}deg` }] }));
  return <AnimatedFeather name="loader" size={18} style={style} className={className} />;
}
