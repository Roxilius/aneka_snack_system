import type { ReactNode } from "react";
import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { formatNumber } from "@anekasnack/format";
import { cn } from "@/src/shared/lib/cn";
import { IconBadge } from "./IconBadge";
import { Text } from "./Text";
import type { Tone } from "./tone";

/**
 * Baris daftar berpenanda — bentuk baku "ikon berkotak · judul · keterangan · aksi kanan".
 *
 * Dipakai daftar pekerjaan lapangan (tab Trip), menu Profil, dan rencana kunjungan. Ketiga
 * tempat itu dulu merakit susunan yang sama sendiri-sendiri, dan nilainya sudah berselisih
 * (`gap-3.5` vs `gap-3`, ada/tidaknya chevron pada baris yang bisa diketuk).
 *
 * `badge` menampilkan pekerjaan yang MENUNGGU. Nol disembunyikan alih-alih ditulis "0":
 * angka nol yang terpajang menarik mata ke tempat yang tidak butuh perhatian.
 */
export function ListRow({
  icon,
  teks,
  tone = "primary",
  label,
  keterangan,
  badge = 0,
  kanan,
  chevron = false,
  nonaktif = false,
  className,
}: {
  icon?: keyof typeof Feather.glyphMap;
  /** Pengganti ikon untuk baris bernomor (mis. urutan kunjungan). */
  teks?: string;
  tone?: Tone;
  label: string;
  keterangan?: string;
  badge?: number;
  /** Isi bebas di sisi kanan (chip status, nilai rupiah). */
  kanan?: ReactNode;
  chevron?: boolean;
  nonaktif?: boolean;
  className?: string;
}) {
  return (
    <View
      className={cn(
        "flex-row items-center gap-3.5 rounded-2xl border border-border bg-card p-4",
        nonaktif && "opacity-50",
        className,
      )}
    >
      <IconBadge icon={icon} teks={teks} tone={tone} />

      <View className="flex-1 gap-0.5">
        <Text size="base" className="font-semibold text-foreground">
          {label}
        </Text>
        {keterangan ? (
          <Text size="xs" className="text-muted-foreground">
            {keterangan}
          </Text>
        ) : null}
      </View>

      {kanan}

      {badge > 0 ? (
        <View className="rounded-full bg-primary px-2.5 py-1">
          <Text size="xs" className="font-semibold text-primary-foreground">
            {formatNumber(badge)}
          </Text>
        </View>
      ) : null}

      {/* Chevron hanya pada baris yang benar-benar bisa diketuk — panah pada baris mati
          menjanjikan halaman yang tidak akan terbuka. */}
      {chevron && !nonaktif ? (
        <Feather name="chevron-right" size={20} className="text-decor" />
      ) : null}
    </View>
  );
}
