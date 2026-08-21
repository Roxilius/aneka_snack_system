import { View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { Text } from "./Text";
import { TONE_BG, TONE_FG, type Tone } from "./tone";

/**
 * Penanda kecil di kepala sebuah baris atau kartu: ikon (atau angka urut) di dalam kotak
 * bersudut membulat berlatar warna lembut.
 *
 * **Bukan hiasan.** Ikon telanjang di sebelah teks punya lebar yang berbeda-beda per
 * glyph, sehingga judul di baris kedua tidak pernah sejajar dengan judul di baris pertama
 * — dan daftar yang tepinya bergeser sedikit-sedikit terbaca berantakan tanpa ada yang
 * bisa menunjuk apa yang salah. Kotak berukuran tetap mengunci titik mulai teksnya.
 *
 * **Ukurannya TIDAK ikut setelan "Ukuran teks".** Ikon bukan teks yang dibaca; yang
 * membesar hanyalah kalimat di sebelahnya. Ini sengaja sama dengan seluruh `Feather` lain
 * di aplikasi ini, yang juga memakai `size` tetap.
 *
 * **`dollar-sign` DILARANG di seluruh aplikasi ini** (keputusan owner proyek). Penggunanya
 * orang Indonesia dan mata uangnya Rupiah; lambang dolar di kartu penjualan, biaya, atau
 * penagihan menyebut mata uang yang tidak dipakai siapa pun di sini. Yang dipakai sebagai
 * gantinya, konsisten di semua layar, adalah ikon yang menggambarkan PERISTIWANYA —
 * `trending-up` (penjualan), `inbox` (uang masuk), `credit-card` (pengeluaran),
 * `file-text` (tagihan yang belum lunas). Bila kelak sebuah tempat memang butuh lencana
 * bertuliskan "Rp", pakai prop `teks` di bawah — JANGAN menempelkan `<Text>` mentah di
 * pemanggil, sebab lencana uang harus tampil identik di mana pun ia muncul.
 *
 * **`hash` DILARANG untuk KUANTITAS**, satu keluarga dengan larangan di atas. Pagar terbaca
 * sebagai "nomor", dan layar-layar ini penuh nomor sungguhan (`docNo`, label kardus, nomor
 * urut kunjungan) — memakainya di sebelah "40 pcs" menyebut angka itu sebagai nomor, bukan
 * banyaknya. Untuk jumlah barang/kemasan pakai `package`; untuk yang ditambahkan ke muatan
 * `plus-square`; bila benar-benar butuh yang netral, prop `teks` di bawah bisa memuat
 * satuannya (`pcs`). Yang dilarang hanya pemakaian untuk kuantitas — `hash` yang menandai
 * NOMOR sungguhan tetap boleh.
 */
const UKURAN = {
  sm: { kotak: 32, radius: "rounded-lg", ikon: 16 },
  md: { kotak: 40, radius: "rounded-xl", ikon: 19 },
} as const;

export function IconBadge({
  icon,
  teks,
  tone = "primary",
  size = "md",
  className,
}: {
  /** Salah satu dari `icon` atau `teks`. `teks` untuk nomor urut (mis. urutan kunjungan). */
  icon?: keyof typeof Feather.glyphMap;
  teks?: string;
  tone?: Tone;
  size?: keyof typeof UKURAN;
  className?: string;
}) {
  const u = UKURAN[size];

  return (
    <View
      // Ukuran lewat `style`, bukan kelas: ia harus PERSIS persegi, dan nilainya dipakai
      // dua kali (lebar & tinggi) sehingga menuliskannya dua kali di kelas mengundang
      // keduanya menyimpang saat salah satu diubah.
      style={{ width: u.kotak, height: u.kotak }}
      className={cn("items-center justify-center", u.radius, TONE_BG[tone], className)}
    >
      {icon ? (
        <Feather name={icon} size={u.ikon} className={TONE_FG[tone]} />
      ) : (
        <Text size={size === "sm" ? "xs" : "sm"} className={cn("font-semibold", TONE_FG[tone])}>
          {teks}
        </Text>
      )}
    </View>
  );
}
