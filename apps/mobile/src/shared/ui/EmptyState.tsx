import type { ReactNode } from "react";
import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { IconBadge } from "./IconBadge";
import { Text } from "./Text";
import type { Tone } from "./tone";

/**
 * Keadaan kosong — susunan yang SAMA di seluruh layar: ikon, satu kalimat yang menjelaskan
 * sebabnya, lalu aksi bila memang ada yang bisa dilakukan.
 *
 * Dua hal yang membuatnya bukan sekadar kartu berisi teks:
 *
 * 1. **Batasnya putus-putus.** Kartu kosong bergaris penuh tampak persis seperti kartu yang
 *    gagal mengisi dirinya. Garis putus-putus mengatakan "memang belum ada isinya" tanpa
 *    perlu satu kata pun.
 * 2. **Kalimatnya menyebut SEBAB, bukan ketiadaan.** Itu urusan pemanggil, dan kalimat yang
 *    sudah ditulis di layar-layar ini (trip belum dimulai, penjualan belum tercatat, tidak
 *    ada titipan yang menunggu) tidak boleh diganti menjadi "Tidak ada data" saat sebuah
 *    layar dipoles — justru kalimat itulah isi layarnya.
 */
export function EmptyState({
  icon,
  pesan,
  tone = "netral",
  aksi,
  className,
}: {
  icon: keyof typeof Feather.glyphMap;
  pesan: string;
  tone?: Tone;
  /** Tombol/tautan bila ada yang bisa dilakukan. Tanpa ini, kosong = keadaan yang sah. */
  aksi?: ReactNode;
  className?: string;
}) {
  return (
    <View
      className={cn(
        "items-center gap-3 rounded-2xl border border-border border-dashed bg-card px-5 py-8",
        className,
      )}
    >
      <IconBadge icon={icon} tone={tone} />
      <Text size="sm" className="text-center text-muted-foreground">
        {pesan}
      </Text>
      {aksi}
    </View>
  );
}
