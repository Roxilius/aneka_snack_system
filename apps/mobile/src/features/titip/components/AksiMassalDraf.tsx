import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { formatNumber } from "@anekasnack/format";
import type { StockCondition } from "@anekasnack/types";
import { LABEL_KONDISI, URUTAN_KONDISI } from "@/src/shared/lib/stock-condition";
import { Text } from "@/src/shared/ui/Text";

/**
 * Aksi yang berlaku untuk SELURUH baris draf penitipan.
 *
 * **Hanya dipasang saat draf berisi lebih dari satu baris.** Kendali massal di atas satu
 * baris tidak menghemat satu ketukan pun — ia hanya menggandakan pemilih kondisi yang sudah
 * berdiri tepat di bawahnya, dan dua kendali serupa yang bertumpuk membuat pengguna menebak
 * mana yang sebenarnya berlaku.
 *
 * **Menyetel kondisi di sini MENIMPA pilihan tiap baris**, dan itu memang gunanya: penitipan
 * yang seluruhnya rusak (van dikosongkan di loket) kini satu ketukan, bukan satu ketukan per
 * kardus. Kondisi per baris tetap ada dan tetap berkuasa sesudahnya — yang ini pintasan,
 * bukan pengganti.
 *
 * **Tombol kondisi ditandai terpilih hanya bila SELURUH baris sudah berkondisi itu.** Draf
 * campuran tidak menyalakan satu pun: menyalakan kondisi baris pertama akan mengaku
 * mewakili baris yang tidak diwakilinya, dan campuran memang bentuk yang sah di layar ini.
 *
 * "Kosongkan draf" ada di sini, bukan sebagai tombol × per baris (itu sudah ada): membuang
 * sepuluh baris satu per satu adalah sepuluh kesempatan menghapus baris yang salah.
 */
export function AksiMassalDraf({
  jumlahBaris,
  kondisiSeragam,
  onSetelKondisi,
  onKosongkan,
}: {
  jumlahBaris: number;
  /** Kondisi yang dipakai SEMUA baris, atau `null` bila draf campuran. */
  kondisiSeragam: StockCondition | null;
  onSetelKondisi: (kondisi: StockCondition) => void;
  onKosongkan: () => void;
}) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        <Text size="xs" className="flex-1 text-hint">
          Setel kondisi {formatNumber(jumlahBaris)} kemasan sekaligus
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kosongkan draf, ${formatNumber(jumlahBaris)} kemasan`}
          hitSlop={8}
          onPress={onKosongkan}
          className="flex-row items-center gap-1.5"
        >
          <Feather name="trash-2" size={14} className="text-danger-strong" />
          <Text size="xs" className="font-semibold text-danger-strong">
            Kosongkan draf
          </Text>
        </Pressable>
      </View>

      <View className="flex-row gap-2">
        {URUTAN_KONDISI.map((k) => {
          const seluruhnya = k === kondisiSeragam;
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityState={{ selected: seluruhnya }}
              accessibilityLabel={`Setel semua kemasan menjadi ${LABEL_KONDISI[k]}`}
              onPress={() => onSetelKondisi(k)}
              // Lebih pendek dan BERGARIS, bukan berlatar pekat seperti pemilih per baris:
              // dua deret tombol yang identik bentuknya akan terbaca sebagai kendali yang
              // sama dipajang dua kali. Warnanya memakai pasangan `*-soft`/`*-strong` yang
              // sudah jadi kosakata aplikasi ini (`shared/ui/tone`), bukan `bg-primary`
              // yang kontras teksnya pecah di tema gelap. Tetap ≥ 40px supaya masih bisa
              // ditekan sambil berdiri di loket.
              style={{ minHeight: 40 }}
              className={`flex-1 items-center justify-center rounded-xl border px-2 py-1.5 ${
                seluruhnya ? "border-primary bg-primary-soft" : "border-border bg-transparent"
              }`}
            >
              <Text
                size="xs"
                className={`text-center font-semibold ${
                  seluruhnya ? "text-primary-strong" : "text-muted-foreground"
                }`}
              >
                {LABEL_KONDISI[k]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
