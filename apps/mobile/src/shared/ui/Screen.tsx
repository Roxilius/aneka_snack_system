import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/src/shared/lib/cn";
import { KELAS_LEBAR_MAKS, PADDING_TEPI, type VarianLebar } from "@/src/shared/lib/responsive";

/**
 * Bingkai isi satu layar — dipakai seluruh layar lapangan supaya tepi, lebar, dan ruang
 * bawahnya tidak diputuskan ulang (dan berbeda-beda) di tiap berkas.
 *
 * Empat hal yang diurusnya, semuanya masalah nyata yang berulang:
 *
 * 1. **Lebar isi dibatasi lalu dipusatkan — dan batasnya DUA, dipilih lewat prop `lebar`.**
 *    `baca` (768 px, BAKU) untuk teks & form: baris yang lebih lebar dari itu harus dibaca
 *    dengan menggerakkan kepala, dan isian form selebar tablet memisahkan label dari
 *    nilainya. `daftar` (1024 px) untuk layar yang isinya berkolom — di sana yang melebar
 *    adalah jumlah kolomnya, bukan panjang satu barisnya. Bakunya sengaja `baca` supaya
 *    layar yang tidak menyebut apa-apa tidak ikut berubah diam-diam. Angka & kelasnya
 *    tinggal di `shared/lib/responsive.ts` bersama penghitung kolom yang memakainya —
 *    dua tempat yang memegang batas yang sama pasti berselisih saat salah satunya diubah.
 * 2. **Safe area lewat `style`, bukan kelas.** Nilainya datang dari perangkat (poni,
 *    bilah gestur, orientasi) dan tak bisa menjadi konstanta Tailwind. Tepi kiri/kanan
 *    penting justru di LANSKAP, saat poni berada di samping.
 * 3. **Ruang di bawah.** `withTabBar` menambah tinggi bar tab; tanpa itu baris terakhir
 *    bersembunyi di baliknya dan tak ada yang tahu masih ada isi di sana. Layar di dalam
 *    stack (`/trip/*`, `/profile/*`) tidak punya bar tab, jadi ia opsional.
 * 4. **Isian tidak tertimbun papan ketik.** Isian jumlah pada baris TERAKHIR form (top-up,
 *    titip, biaya) berada persis di tempat papan ketik muncul: begitu disentuh, kolomnya
 *    hilang di baliknya dan sales mengetik angka yang tidak bisa dilihatnya. Ditangani di
 *    sini, sekali, bukan ditambal per form — setiap form baru akan mewarisi cacat yang sama
 *    kalau aturannya tinggal di layar masing-masing. Ini paling terasa di LANSKAP, saat
 *    papan ketik memakan lebih dari separuh tinggi layar.
 *
 * Angkanya sengaja tidak diambil dari `useBottomTabBarHeight()`: hook itu melempar di
 * layar yang BUKAN keturunan navigator tab, dan komponen ini dipakai di kedua tempat.
 */
const TINGGI_BAR_TAB = 56;

export function Screen({
  children,
  lekat,
  aksi,
  refreshControl,
  withTabBar = false,
  lebar = "baca",
  className,
}: {
  children: ReactNode;
  /**
   * Isi yang LENGKET tepat di bawah header — di luar daerah gulir.
   *
   * Ada untuk bilah langkah kunjungan (23 Agu 2026). Sebelumnya bilah itu ikut tergulung
   * bersama isi, dan pada layar berkartu panjang ia tersapu hilang begitu sales menggulung
   * ke bawah — penunjuk "sedang di langkah mana" yang justru dibutuhkan saat isian panjang
   * membuat orang kehilangan tempat. Lebih buruk lagi di layar yang punya kartu di atasnya:
   * bilahnya tampak melayang di TENGAH layar, seakan bagian dari isi.
   *
   * Ia berdiri di luar `ScrollView`, bukan sekadar di baris pertamanya, sebab "lengket"
   * dalam ScrollView React Native menuntut `stickyHeaderIndices` yang mengunci urutan anak —
   * dan urutan itu berbeda di tiap layar.
   */
  lekat?: ReactNode;
  /**
   * Tombol aksi yang LENGKET di dasar layar — di luar daerah gulir.
   *
   * Ada karena layar isian di sini panjang: daftar produk bisa belasan kartu, dan tombol
   * yang ikut tergulung menuntut sales menggulung sampai dasar hanya untuk melanjutkan.
   * Lebih buruk lagi, ia tak terlihat selama mengisi — sehingga tak ada satu pun tanda
   * bahwa langkah ini punya penutup.
   *
   * Dipisah dari `lekat` (yang di ATAS) karena keduanya menjawab hal berbeda: yang di atas
   * memberi tahu SEDANG DI MANA, yang di bawah memberi tahu APA BERIKUTNYA.
   */
  aksi?: ReactNode;
  refreshControl?: React.ComponentProps<typeof ScrollView>["refreshControl"];
  /** Layar tab → sisakan ruang setinggi bar tab di bawah isi. */
  withTabBar?: boolean;
  /**
   * Batas lebar isi. `daftar` HANYA untuk layar yang benar-benar berkolom — dan layar itu
   * wajib memanggil `useResponsive("daftar")` dengan varian yang sama, sebab keduanya
   * menghitung kotak yang sama.
   */
  lebar?: VarianLebar;
  className?: string;
}) {
  const insets = useSafeAreaInsets();

  /*
   * Dua mekanisme, karena keduanya menyelesaikan setengah masalah yang berbeda.
   *
   * `automaticallyAdjustKeyboardInsets` (iOS) menambah sisipan bawah pada ScrollView dan
   * MENGGULIRKAN isian yang sedang fokus ke atas papan ketik — inilah yang membuat baris
   * terakhir tetap terlihat. Ia tidak ada di Android.
   *
   * `KeyboardAvoidingView` mengangkat seluruh bingkai. Di Android `height` bekerja bersama
   * `windowSoftInputMode` bawaan Expo, sementara di iOS ia justru BENTROK dengan sisipan
   * otomatis di atas (isinya terangkat dua kali dan bagian atas terpotong) — karena itu di
   * iOS perilakunya sengaja dimatikan dengan `behavior={undefined}`.
   *
   * `keyboardShouldPersistTaps="handled"` menahan ketukan pertama agar langsung mengenai
   * tombol, bukan sekadar menutup papan ketik: tanpa itu "Simpan" di bawah form menuntut
   * dua ketukan, dan yang pertama terlihat seperti tombol yang tidak merespons.
   */
  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? undefined : "height"}
    >
      {/*
        Sisipan kiri/kanan diberikan DI SINI juga, bukan diwarisi dari ScrollView: isi lekat
        berada di luar daerah gulir, jadi tanpa ini ia menempel ke tepi layar pada ponsel
        berponi lanskap sementara isi di bawahnya menjorok masuk.
      */}
      {lekat ? (
        <View
          style={{ paddingLeft: PADDING_TEPI + insets.left, paddingRight: PADDING_TEPI + insets.right }}
          className="bg-background"
        >
          {lekat}
        </View>
      ) : null}

      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingTop: PADDING_TEPI,
          paddingLeft: PADDING_TEPI + insets.left,
          paddingRight: PADDING_TEPI + insets.right,
          paddingBottom: PADDING_TEPI * 2 + insets.bottom + (withTabBar ? TINGGI_BAR_TAB : 0),
        }}
        refreshControl={refreshControl}
      >
        <View className={cn("w-full gap-4 self-center", KELAS_LEBAR_MAKS[lebar], className)}>
          {children}
        </View>
      </ScrollView>

      {/*
        Bilah aksi. `borderTop` memisahkannya dari isi yang bergulir di belakangnya — tanpa
        garis itu, kartu terakhir tampak menyatu dengan tombol dan sales membaca keduanya
        sebagai satu blok.

        Sisipan bawah mengikuti `insets` DAN bar tab bila ada: tombol yang tertutup bar tab
        adalah tombol yang tak bisa ditekan sama sekali.
      */}
      {aksi ? (
        <View
          style={{
            paddingLeft: PADDING_TEPI + insets.left,
            paddingRight: PADDING_TEPI + insets.right,
            paddingTop: 12,
            paddingBottom: 12 + insets.bottom + (withTabBar ? TINGGI_BAR_TAB : 0),
          }}
          className="border-border border-t bg-background"
        >
          <View className={cn("w-full gap-2 self-center", KELAS_LEBAR_MAKS[lebar])}>{aksi}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
