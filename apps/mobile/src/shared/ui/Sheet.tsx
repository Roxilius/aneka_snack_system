import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";

/**
 * Panel dari tepi bawah untuk ISIAN — bukan untuk konfirmasi.
 *
 * <b>Kenapa sheet, bukan layar penuh.</b> Isian yang dibuka dari sebuah baris daftar harus
 * mengembalikan pembacanya ke baris itu juga. Layar penuh melepaskan konteksnya: sales yang
 * selesai menghitung satu produk kembali ke daftar yang tergulung entah di mana, dan harus
 * mencari lagi baris berikutnya. Sheet meninggalkan daftarnya tetap terlihat di belakang.
 *
 * <b>Mekanismenya KEMBAR dengan `ConfirmDialog`, dan itu duplikasi yang disengaja</b>
 * (22 Agu 2026). Idealnya keduanya berbagi satu primitif, tetapi `ConfirmDialog` dipakai
 * setiap dialog destruktif di aplikasi, tidak ada satu pun test yang menjaganya, dan
 * regresi tampilan tak tertangkap `lint`/`typecheck`. Menyatukannya menunggu orang yang
 * bisa memverifikasinya di perangkat. Yang TIDAK ikut disalin adalah seret-untuk-menutup:
 * isian di dalam sheet ini punya stepper dan papan ketik, dan gerakan menyeret ke bawah di
 * atas keduanya terlalu mudah tertukar dengan menggulung — sheet yang tertutup sendiri di
 * tengah pengisian membuang ketikan tanpa diminta.
 *
 * Jalan keluarnya karena itu ada TIGA dan semuanya terlihat: tombol utama di bawah, ketukan
 * pada latar, dan tombol kembali perangkat.
 */
export function Sheet({
  visible,
  judul,
  keterangan,
  onTutup,
  children,
  aksi,
}: {
  visible: boolean;
  judul: string;
  keterangan?: string;
  onTutup: () => void;
  children: ReactNode;
  /** Tombol di dasar sheet — di LUAR daerah bergulir, jadi selalu terjangkau. */
  aksi?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onTutup}
    >
      <View className="flex-1 justify-end">
        {/* Latar memakai token, bukan `bg-black/50`: di tema gelap, hitam pekat di atas
            hitam pekat menghapus batas sheet-nya. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tutup"
          onPress={onTutup}
          className="absolute inset-0 bg-foreground/40"
        />

        <View
          style={{
            maxHeight: height - insets.top - 24,
            paddingBottom: 16 + insets.bottom,
          }}
          className="rounded-t-2xl border-border border-t bg-card px-5 pt-3"
        >
          {/* Gagang: penanda bahwa yang muncul ini panel, bukan layar baru. Ia tidak bisa
              diseret (lihat catatan di atas) — perannya semata memberi tahu bahwa daftar di
              belakangnya masih ada. */}
          <View className="items-center pb-3">
            <View className="h-1.5 w-10 rounded-full bg-border" />
          </View>

          <View className="gap-0.5 pb-3">
            <Text size="lg" className="font-semibold text-foreground">
              {judul}
            </Text>
            {keterangan ? (
              <Text size="xs" className="text-hint">
                {keterangan}
              </Text>
            ) : null}
          </View>

          {/* `shrink`, bukan `flex-1`: pada layar lapang sheet tetap setinggi isinya, dan
              hanya menyusut ketika tingginya memang tidak cukup. */}
          <ScrollView
            className="shrink"
            contentContainerClassName="gap-3 pb-3"
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>

          {aksi ? <View className="pt-1">{aksi}</View> : null}
        </View>
      </View>
    </Modal>
  );
}
