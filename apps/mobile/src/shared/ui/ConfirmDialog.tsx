import { useEffect, useRef } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
// `scheduleOnRN`, bukan `runOnJS` milik Reanimated: yang itu sudah ditandai usang di
// Reanimated 4 dan diteruskan ke sini juga. Perannya sama — memanggil balik fungsi JS
// dari callback animasi yang berjalan di UI thread.
import { scheduleOnRN } from "react-native-worklets";
import { Button } from "./Button";
import { IconBadge } from "./IconBadge";
import { Text } from "./Text";

/**
 * Dialog konfirmasi untuk aksi berkonsekuensi — berbentuk SHEET dari tepi bawah.
 *
 * Sengaja BUKAN `Alert.alert` bawaan: tampilannya ditentukan OS, tidak mengikuti token
 * tema, dan tidak bisa memuat penjelasan berformat — padahal justru penjelasan itulah
 * alasan dialognya ada. Pengguna yang menekan "Hapus" harus membaca apa yang hilang
 * sebelum memutuskan, bukan setelah.
 *
 * `pesan` menyebut AKIBATNYA, bukan mengulang nama tombol. "Yakin?" tidak menambah apa
 * pun yang belum diketahui orang yang baru saja menekan tombolnya.
 *
 * **Kenapa sheet, bukan kotak di tengah layar** (21 Agu 2026). Penggunanya sales yang
 * memakai satu tangan sambil berdiri di loket atau duduk di van — alasan yang sama yang
 * membuat `Button` bertarget sentuh 56 px. Kotak di tengah menaruh tombolnya di paruh
 * atas layar, tempat jempol harus melepas genggaman untuk sampai. Sheet menaruh keputusan
 * di tempat tangannya sudah berada.
 *
 * **Tingginya dibatasi dan pesannya bergulir** — perkara LANSKAP, bukan hiasan. Pada ponsel
 * rebah (±360 px tinggi) judul, penjelasan empat baris, dan dua tombol setinggi 52 px
 * menuntut lebih dari seluruh tinggi layar: tanpa batas ini kedua tombol jatuh di luar
 * layar, dan dialog yang tak bisa dijawab hanya bisa ditinggalkan lewat tombol kembali.
 * Yang bergulir sengaja hanya penjelasannya; tombolnya tetap menempel di bawah sheet,
 * sebab tombol yang harus dicari dengan menggulir sama saja dengan tombol yang hilang.
 *
 * **Tiga jalan keluar, semuanya menuju `onBatal`**: seret ke bawah, ketuk latar, tombol
 * kembali Android. Ketiganya ditutup selama `sedangJalan` — aksi yang sudah dikirim tidak
 * bisa dibatalkan dengan menutup layarnya, dan sheet yang menghilang di tengah proses
 * membuat pengguna menebak apakah tindakannya jadi atau tidak.
 */

/** Seret sejauh ini (px) ATAU lempar secepat ini (px/s) = tutup. */
const AMBANG_TUTUP = 96;
const AMBANG_KECEPATAN = 800;
const PEGAS = { damping: 22, stiffness: 260 } as const;

/**
 * Posisi awal sebelum tinggi sheet terukur. Cukup besar untuk menaruhnya di luar layar
 * ponsel mana pun: tanpa ini sheet sempat tergambar di tempatnya sesaat sebelum melompat
 * ke bawah untuk memulai animasi, dan lompatan itu terlihat sebagai kedipan.
 */
const DI_LUAR_LAYAR = 1000;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function ConfirmDialog({
  visible,
  judul,
  pesan,
  labelKonfirmasi,
  labelBatal = "Batal",
  hideCancel = false,
  merusak = false,
  sedangJalan = false,
  onKonfirmasi,
  onBatal,
}: {
  visible: boolean;
  judul: string;
  pesan: string;
  labelKonfirmasi: string;
  labelBatal?: string;
  /**
   * Sheet yang hanya MEMBERI TAHU, bukan menanyakan — satu tombol saja.
   *
   * Ada karena dialog "belum tersedia" tidak punya dua jawaban: "Batal" di sebelah "Mengerti"
   * menawarkan pilihan yang tidak ada, dan pengguna berhenti untuk memikirkan bedanya. Tiga
   * jalan keluar lain (seret, ketuk latar, tombol kembali) tetap menuju `onBatal`, jadi
   * pemanggil wajib mengisi keduanya dengan penutup yang sama.
   */
  hideCancel?: boolean;
  /** Aksi yang menghilangkan data → tombolnya berwarna bahaya dan berada di bawah. */
  merusak?: boolean;
  sedangJalan?: boolean;
  onKonfirmasi: () => void;
  onBatal: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  /** Geseran sheet dari posisi terbukanya: 0 = terbuka penuh, `tinggi` = tertutup. */
  const geser = useSharedValue(DI_LUAR_LAYAR);
  const tinggi = useSharedValue(DI_LUAR_LAYAR);
  const sudahMasuk = useRef(false);

  // Modal melepas isinya saat tertutup, jadi keadaan animasi harus dikembalikan —
  // kalau tidak, pembukaan KEDUA menemukan `geser` masih 0 dan sheet muncul tanpa
  // bergerak sama sekali.
  useEffect(() => {
    if (!visible) {
      sudahMasuk.current = false;
      geser.value = DI_LUAR_LAYAR;
    }
  }, [visible, geser]);

  const ukur = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    tinggi.value = h;
    // Hanya sekali per pembukaan: `onLayout` juga menyala saat isinya berubah tinggi
    // (mis. tombol berganti ke keadaan memuat), dan menganimasikannya lagi di situ
    // membuat sheet melompat turun-naik di tengah aksi yang sedang berjalan.
    if (!sudahMasuk.current) {
      sudahMasuk.current = true;
      geser.value = h;
      geser.value = withSpring(0, PEGAS);
    }
  };

  const tutup = () => {
    geser.value = withTiming(tinggi.value, { duration: 160 }, (selesai) => {
      if (selesai) scheduleOnRN(onBatal);
    });
  };

  /**
   * Seret hanya ke BAWAH (`Math.max(0, …)`). Menyeret ke atas akan melepas sheet dari
   * tepi layar dan memperlihatkan celah di bawahnya — dan tak ada satu pun tujuan yang
   * dilayani oleh gerakan itu.
   */
  const seret = Gesture.Pan()
    .enabled(!sedangJalan)
    .onUpdate((e) => {
      geser.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > AMBANG_TUTUP || e.velocityY > AMBANG_KECEPATAN) {
        geser.value = withTiming(tinggi.value, { duration: 160 }, (selesai) => {
          if (selesai) scheduleOnRN(onBatal);
        });
      } else {
        geser.value = withSpring(0, PEGAS);
      }
    });

  const gayaSheet = useAnimatedStyle(() => ({ transform: [{ translateY: geser.value }] }));

  // Latar memudar MENGIKUTI seretan, bukan menghilang sekaligus di akhir: itulah yang
  // membuat gerakan menyeret terasa membawa sheet, bukan sekadar memicunya.
  const gayaLatar = useAnimatedStyle(() => ({
    opacity: interpolate(geser.value, [0, tinggi.value], [1, 0], Extrapolation.CLAMP),
  }));

  const tombolKonfirmasi = (
    <Button
      label={labelKonfirmasi}
      variant={merusak ? "danger" : "default"}
      loading={sedangJalan}
      onPress={onKonfirmasi}
      size="md"
      className="flex-1"
    />
  );
  const tombolBatal = (
    <Button
      label={labelBatal}
      variant="muted"
      size="md"
      disabled={sedangJalan}
      onPress={onBatal}
      className="flex-1"
    />
  );

  return (
    <Modal
      visible={visible}
      transparent
      // Animasinya milik komponen ini, bukan milik Modal — dua animasi yang berjalan
      // bersamaan membuat sheet meluncur sambil memudar dan terlihat tersendat.
      animationType="none"
      statusBarTranslucent
      onRequestClose={sedangJalan ? () => undefined : onBatal}
    >
      {/* Modal Android hidup di pohon native TERPISAH dari akar aplikasi, jadi gesture
          di dalamnya tidak sampai ke `GestureHandlerRootView` di `providers/`. Akar
          kedua di sini yang membuat seret-untuk-menutup bekerja di Android. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className="flex-1 justify-end">
          {/* Latar memakai token, bukan `bg-black/50`: di tema gelap hitam pekat di atas
              hitam pekat membuat batas sheet-nya hilang. */}
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={labelBatal}
            disabled={sedangJalan}
            onPress={tutup}
            style={gayaLatar}
            className="absolute inset-0 bg-foreground/40"
          />

          <GestureDetector gesture={seret}>
            <Animated.View
              onLayout={ukur}
              style={[
                gayaSheet,
                {
                  maxHeight: height - insets.top - 24,
                  paddingBottom: 16 + insets.bottom,
                },
              ]}
              className="rounded-t-2xl border-border border-t bg-card px-5 pt-3"
            >
              {/* Gagang: menyatakan bahwa sheet ini bisa diseret. Tanpa penanda itu,
                  satu-satunya jalan keluar yang terlihat adalah tombol Batal. */}
              <View className="items-center pb-3.5">
                <View className="h-1.5 w-10 rounded-full bg-border" />
              </View>

              <View className="flex-row items-start gap-3.5">
                <IconBadge
                  icon={merusak ? "alert-triangle" : "help-circle"}
                  tone={merusak ? "danger" : "info"}
                />
                <Text size="lg" className="flex-1 font-semibold text-foreground">
                  {judul}
                </Text>
              </View>

              {/* `shrink` (bukan `flex-1`): pada layar tegak yang lapang sheet-nya tetap
                  setinggi isinya, dan hanya menyusut saat tingginya memang tidak cukup. */}
              <ScrollView className="mt-3 shrink" contentContainerClassName="grow">
                <Text size="sm" className="text-muted-foreground">
                  {pesan}
                </Text>
              </ScrollView>

              {/* Berdampingan, dan urutannya SAMA untuk dialog merusak maupun tidak:
                  Batal di kiri, aksi di kanan. Keduanya berbagi lebar rata lewat
                  `flex-1` — tombol selebar isinya membuat "Batal" jadi sasaran mungil
                  di sebelah tombol panjang, padahal ia justru yang paling sering ditekan.

                  Aksi tetap yang TERAKHIR dibaca (kiri → kanan), memenuhi maksud yang
                  sama dengan susunan bertumpuk sebelumnya: satu kesempatan membaca
                  akibatnya sebelum tangan sampai ke tombolnya. */}
              <View className="flex-row gap-2.5 pt-4">
                {hideCancel ? null : tombolBatal}
                {tombolKonfirmasi}
              </View>
            </Animated.View>
          </GestureDetector>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
