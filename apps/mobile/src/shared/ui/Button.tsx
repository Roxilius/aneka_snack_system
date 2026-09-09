import { useEffect } from "react";
import { Pressable, type PressableProps } from "react-native";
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
import { Text, type TextSize } from "./Text";

/**
 * Button rnr-style (NativeWind + cva) dengan umpan-balik tekan Reanimated.
 * Target sentuh ≥ 44px (default 56px) — Sales memakai satu tangan di dalam van.
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedFeather = Animated.createAnimatedComponent(Feather);

const box = cva("flex-row items-center justify-center gap-2.5 rounded-xl px-5", {
  variants: {
    variant: {
      default: "bg-primary",
      /**
       * Aksi yang MENGHILANGKAN data. Varian tersendiri, bukan `className="bg-danger"`
       * di pemanggil: tambalan itu hanya mengganti LATAR dan membiarkan warna teksnya
       * tetap milik varian `default`, sehingga keterbacaannya bergantung pada kebetulan
       * bahwa warna teks hijau juga cocok di atas merah — kebetulan yang paling mudah
       * patah di tema gelap, tempat `danger` justru salmon TERANG.
       */
      danger: "bg-danger",
      /**
       * Aksi merusak yang BUKAN aksi utama layar — pembatalan kunjungan (§7.4) yang
       * berdampingan dengan "Lanjutkan kunjungan".
       *
       * Ada karena dua bentuk yang sudah ada sama-sama salah di tempat itu: `danger` yang
       * berlatar penuh berdiri sebesar tombol yang paling sering ditekan, sedangkan `ghost`
       * biasa memakai warna primer sehingga tak ada satu pun tanda bahwa yang ditekan tidak
       * bisa dikembalikan. Varian tersendiri, bukan `className="text-danger"` di pemanggil:
       * `className` menempel pada KOTAKNYA, sementara warna label dan ikon datang dari
       * {@link tint} — tambalan itu tak akan mengubah apa pun yang terlihat.
       */
      ghostDanger: "bg-transparent",
      outline: "border-[1.5px] border-primary bg-transparent",
      ghost: "bg-transparent",
      muted: "bg-muted",
    },
    /**
     * Tinggi dinaikkan 21 Agu 2026 (56/52/44 → 64/60/48 px) atas permintaan owner: pada
     * perangkat sungguhan tombol yang lama terbaca tipis, bukan sekadar ramping.
     *
     * Angka-angka ini BUKAN sekadar selera. Penggunanya memakai satu tangan sambil
     * berdiri di loket atau duduk di van yang bergoyang, kerap dengan tangan berkeringat
     * — keadaan yang membuat ketepatan sentuh jauh di bawah keadaan meja. 44 px hanyalah
     * BATAS BAWAH aksesibilitas, bukan ukuran yang nyaman; `sm` karena itu naik ke 48
     * agar batas itu tetap terpenuhi bahkan saat sentuhannya meleset sedikit.
     */
    size: { default: "h-16", md: "h-15", sm: "h-12" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const tint = cva("", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      danger: "text-danger-foreground",
      // Warna BAHAYA itu sendiri, bukan `danger-foreground`: yang di belakangnya latar layar,
      // bukan bidang merah.
      ghostDanger: "text-danger",
      outline: "text-primary",
      ghost: "text-primary",
      muted: "text-muted-foreground",
    },
  },
  defaultVariants: { variant: "default" },
});

/**
 * Ukuran label lewat prop `size` milik `shared/ui/Text`, BUKAN kelas `text-*`: kelas
 * NativeWind terkunci pada piksel saat build, dan label tombol yang tidak ikut setelan
 * "Ukuran teks" membuat satu layar memuat dua ukuran huruf untuk teks yang setara.
 */
const LABEL_SIZE: Record<NonNullable<VariantProps<typeof box>["size"]>, TextSize> = {
  default: "lg",
  // Ikut naik bersama tingginya: label 15 px di dalam kotak 60 px meninggalkan ruang
  // kosong yang justru membuat tombolnya terbaca lebih ringan daripada sebelum
  // dibesarkan — tinggi dan bobot huruf harus naik bersama, bukan sendiri-sendiri.
  md: "lg",
  sm: "base",
};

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
      {/* `text-center` untuk saat labelnya MEMBUNGKUS: sejak dialog menaruh dua tombol
          berdampingan, tiap tombol hanya selebar separuh sheet, dan label seperti
          "Kosongkan draf" turun ke baris kedua. Rata kiri di situ terbaca miring. */}
      <Text size={LABEL_SIZE[size ?? "default"]} className={cn("text-center font-semibold", fg)}>
        {loading ? loadingLabel : label}
      </Text>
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
