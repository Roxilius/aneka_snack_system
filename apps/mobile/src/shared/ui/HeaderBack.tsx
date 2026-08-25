import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useNavigationColors } from "@/src/shared/theme/navigation";
import { Text } from "./Text";

/**
 * Tombol kembali untuk header stack — dipasang lewat `screenOptions.headerLeft`.
 *
 * <b>Kenapa tombolnya harus dibuat sendiri</b> (22 Agu 2026). React Navigation hanya
 * menggambar panah kembali bila layar itu punya PENDAHULU di navigator yang sama. Seluruh
 * layar pekerjaan lapangan dimasuki LANGSUNG dari tab — `/trip/outlets` dari kartu di tab
 * Trip, `/trip/van-stock` dan `/trip/topup` dari pintasan di Beranda, `/profile/settings`
 * dari tab Profil — sehingga masing-masing menjadi layar pertama stack-nya dan tak
 * mendapat panah apa pun. Yang kebagian hanya `activity/[outletId]`, satu-satunya yang
 * selalu didorong di atas layar lain.
 *
 * Akibatnya di lapangan: satu-satunya jalan keluar adalah tombol kembali PERANGKAT
 * (Android) atau geser dari tepi (iOS) — dua hal yang tak terlihat di layar, dan yang
 * kedua kerap tidak ditemukan orang yang memakai ponsel dengan casing tebal atau sarung
 * tangan. Layar tanpa jalan keluar yang terlihat adalah layar yang terasa macet.
 *
 * <b>Dipasang SERAGAM, bukan hanya pada layar yang kekurangan.</b> Memasangnya selektif
 * berarti dua bentuk tombol kembali yang berbeda di aplikasi yang sama — bawaan iOS pada
 * sebagian layar, buatan sendiri pada sebagian lain — dan bedanya paling terlihat justru
 * saat berpindah antar keduanya.
 *
 * `router.canGoBack()` membaca riwayat SELURUH navigasi, bukan hanya stack ini, jadi ia
 * benar juga untuk layar pertama sebuah stack: yang ditinggalkan adalah tab-nya, dan tab
 * itu ada di riwayat. Bila memang tak ada tujuan kembali, tombolnya TIDAK dirender —
 * tombol yang tidak melakukan apa pun lebih membingungkan daripada tombol yang absen.
 */
export function HeaderBack() {
  const router = useRouter();
  const { headerTintColor } = useNavigationColors();

  if (!router.canGoBack()) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Kembali"
      onPress={() => router.back()}
      /*
       * Sasaran sentuh diperbesar lewat `hitSlop`, bukan lewat padding: padding menggeser
       * ikonnya menjauh dari tepi dan membuatnya tak lagi sejajar dengan judul header.
       * Aplikasi ini dipakai sambil berdiri di depan toko, kerap satu tangan.
       */
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      className="flex-row items-center active:opacity-60"
    >
      <Feather name="chevron-left" size={26} color={headerTintColor} />
      {/*
       * Kata "Kembali" dipajang di KEDUA platform, bukan hanya iOS. Aturan platform bilang
       * Android cukup panah polos, tetapi aplikasi ini dipakai satu orang yang sama di satu
       * perangkat sepanjang hari — kelaziman lintas-platform tak pernah ia bandingkan,
       * sedangkan panah tanpa kata adalah sasaran sentuh yang lebih kecil dan lebih mudah
       * meleset saat mengetuk sambil berdiri.
       */}
      <View className="-ml-1">
        <Text size="base" style={{ color: headerTintColor }}>
          Kembali
        </Text>
      </View>
    </Pressable>
  );
}
