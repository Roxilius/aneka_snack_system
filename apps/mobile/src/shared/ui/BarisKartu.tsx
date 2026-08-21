import type { ReactNode } from "react";
import {
  Pressable,
  View,
  type AccessibilityRole,
  type AccessibilityState,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { IconBadge } from "./IconBadge";
import { Text } from "./Text";
import type { Tone } from "./tone";

/**
 * Baris ber-ikon DI DALAM sebuah `Card` — bentuk baku "lencana · label · nilai · keterangan".
 *
 * Berbeda dari `ListRow`, yang merupakan kartu berdiri sendiri (punya batas dan latarnya
 * sendiri). Yang ini justru dipakai saat beberapa baris berbagi SATU kartu: keadaan
 * perangkat di Profil, pilihan tema/ukuran teks di Setelan, dan dua keadaan antrean di
 * layar Sinkron. Ketiganya dulu merakit susunan yang sama sendiri-sendiri, dan nilainya
 * sudah berselisih (`py-3` vs `py-3.5`, ada/tidaknya lencana) — bedanya kecil per layar
 * tapi terlihat jelas saat dua layar dibuka berurutan.
 *
 * Tiga hal yang diurusnya:
 *
 * 1. **Nilai duduk sebaris dengan LABEL, bukan dengan keterangan.** Keterangan di layar ini
 *    sering satu-dua kalimat penuh (kenapa printer belum ada, apa akibat antrean belum
 *    kosong); menaruh nilai di sebelah blok teks yang membungkus tiga baris membuat nilainya
 *    melayang di tengah baris entah yang mana.
 * 2. **Tinggi minimum 44** — ambang sentuh, dan berlaku juga pada baris yang tidak bisa
 *    ditekan supaya tinggi baris dalam satu kartu tidak berselang-seling.
 * 3. **`kanan` untuk penanda, bukan untuk nilai.** Radio, chevron, sakelar, atau angka
 *    besar berwarna duduk di luar kolom teks sehingga tepinya sejajar antar-baris.
 */
export function BarisKartu({
  icon,
  teks,
  tone = "netral",
  label,
  keterangan,
  nilai,
  kanan,
  pemisah = true,
  onPress,
  accessibilityRole = "button",
  accessibilityState,
  accessibilityLabel,
}: {
  icon?: keyof typeof Feather.glyphMap;
  /** Pengganti ikon untuk baris bernomor. */
  teks?: string;
  tone?: Tone;
  label: string;
  keterangan?: string;
  /** Nilai ringkas di kanan label (waktu sinkron, versi aplikasi, jumlah antrean). */
  nilai?: string;
  /** Penanda di ujung kanan baris: radio, sakelar, chevron, angka besar. */
  kanan?: ReactNode;
  /** Baris pertama dalam satu kartu tidak butuh garis di atasnya. */
  pemisah?: boolean;
  onPress?: () => void;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  accessibilityLabel?: string;
}) {
  const isi = (
    <View
      style={{ minHeight: 44 }}
      className={cn(
        "flex-row items-center gap-3.5 py-3",
        pemisah && "border-border border-t",
      )}
    >
      <IconBadge icon={icon} teks={teks} tone={tone} size="sm" />

      <View className="flex-1 gap-0.5">
        <View className="flex-row items-start justify-between gap-3">
          <Text size="base" className="flex-1 font-semibold text-foreground">
            {label}
          </Text>
          {/* Angka & tanggal sengaja tidak dipotong `numberOfLines`: nilai yang terpangkas
              adalah nilai yang SALAH, bukan nilai yang ringkas. Ia dibiarkan membungkus. */}
          {nilai ? (
            <Text size="base" className="shrink font-semibold text-foreground">
              {nilai}
            </Text>
          ) : null}
        </View>
        {keterangan ? (
          <Text size="xs" className="text-muted-foreground">
            {keterangan}
          </Text>
        ) : null}
      </View>

      {kanan}
    </View>
  );

  return onPress ? (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
    >
      {isi}
    </Pressable>
  ) : (
    isi
  );
}
