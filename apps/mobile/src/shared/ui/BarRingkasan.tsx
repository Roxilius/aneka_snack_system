import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { IconBadge } from "./IconBadge";
import { Text } from "./Text";
import { TONE_BG, type Tone } from "./tone";

/**
 * Bar ringkasan tepat di ATAS tombol simpan/kirim — menyebut BERAPA yang belum tersimpan.
 *
 * Pola yang sama dengan bar aksi lengket `owner/pricing/[id]` dan
 * `warehouse/trips/[id]/van-loadings` di web, dan alasannya sama: draf yang dirakit
 * baris demi baris kehilangan jejak jumlahnya sendiri. Sales yang menambahkan tujuh kemasan
 * satu per satu tidak lagi tahu totalnya, dan satu-satunya cara memeriksanya sebelum bar ini
 * ada adalah menghitung ulang kartu di layar dengan jari.
 *
 * Ia diletakkan sebelum tombolnya, bukan sesudah: yang dibaca terakhir sebelum menekan
 * kirim harus angka yang akan terkirim.
 *
 * `judul` menyebut ANGKA-nya ("3 kemasan · 240 pcs belum tersimpan"), `keterangan` menyebut
 * akibatnya bila memang ada yang perlu diketahui. Kalimat yang menjelaskan SEBAB sebuah
 * keadaan (mis. kenapa sesuatu belum bisa dikirim) tetap milik `Banner`, bukan bar ini.
 */
export function BarRingkasan({
  icon = "layers",
  judul,
  keterangan,
  tone = "netral",
  className,
}: {
  icon?: keyof typeof Feather.glyphMap;
  judul: string;
  keterangan?: string;
  tone?: Tone;
  className?: string;
}) {
  return (
    <View
      className={cn(
        "flex-row items-center gap-3 rounded-xl border border-border p-3",
        TONE_BG[tone],
        className,
      )}
    >
      <IconBadge icon={icon} tone={tone} size="sm" className="bg-card" />
      <View className="flex-1 gap-0.5">
        <Text size="base" className="font-semibold text-foreground">
          {judul}
        </Text>
        {keterangan ? (
          <Text size="xs" className="text-muted-foreground">
            {keterangan}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
