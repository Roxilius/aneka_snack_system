import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Text } from "./Text";

/**
 * Ubin thumbnail produk — gambar bila ada, ikon + inisial bila tidak.
 *
 * <b>Hari ini `imageUrl` SELALU kosong.</b> `Product` tak punya kolom gambar, di backend
 * maupun di cache perangkat (TECH_DEBT T-19). Prop-nya tetap disediakan SEKARANG, dan itu
 * disengaja: melunasi utang itu kelak cukup mengisi datanya, tanpa menyentuh satu pun layar
 * yang memakai komponen ini. Titik pasang yang disiapkan lebih dulu jauh lebih murah
 * daripada mencari semua pemakainya belakangan.
 *
 * <b>Kenapa inisial, bukan ikon polos.</b> Kartu produk dipindai dengan mata sambil berdiri
 * di depan rak, dan deretan ikon yang seluruhnya sama tidak membantu membedakan barisnya —
 * ia hanya mengisi ruang tempat pembeda seharusnya berada. Inisial memberi tiap baris
 * bentuk yang berbeda walau tanpa foto.
 *
 * <b>Gambar yang gagal dimuat tidak menyisakan kotak kosong.</b> `onError` mengembalikannya
 * ke ubin inisial: layar ini justru dibuka di tempat tanpa sinyal, dan kotak putus yang
 * terpajang di tiap baris terbaca sebagai daftar yang rusak.
 */
export function ProductThumb({
  nama,
  imageUrl,
  ukuran = 44,
}: {
  nama: string;
  /** Selalu kosong sampai T-19 lunas; lihat catatan di atas. */
  imageUrl?: string | null;
  ukuran?: number;
}) {
  const gagal = useGagalMuat(imageUrl);

  if (imageUrl && !gagal.gagal) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        source={{ uri: imageUrl }}
        onError={gagal.tandai}
        style={{ width: ukuran, height: ukuran }}
        className="rounded-xl bg-muted"
      />
    );
  }

  return (
    <View
      style={{ width: ukuran, height: ukuran }}
      className="items-center justify-center gap-0.5 rounded-xl border border-border bg-muted"
    >
      <Feather name="package" size={14} className="text-muted-foreground" />
      <Text size="xs" numberOfLines={1} className="font-bold text-muted-foreground">
        {inisial(nama)}
      </Text>
    </View>
  );
}

/** Ditandai per URL: mengganti produk harus mencoba memuat lagi, bukan mewarisi kegagalan. */
function useGagalMuat(imageUrl?: string | null) {
  const [gagal, setGagal] = useState(false);
  useEffect(() => setGagal(false), [imageUrl]);
  return { gagal, tandai: () => setGagal(true) };
}

/**
 * Dua huruf pertama dari dua kata pertama — "Karak Kaliang 100g" jadi "KK".
 *
 * Angka dan satuan dibuang lebih dulu: "100g" sebagai inisial membuat seluruh produk
 * berukuran sama terlihat identik, padahal justru namanya yang membedakan.
 */
function inisial(nama: string): string {
  const kata = nama
    .split(/\s+/)
    .filter((bagian) => /^[A-Za-z]/.test(bagian))
    .slice(0, 2);
  const huruf = kata.map((bagian) => bagian[0]?.toUpperCase() ?? "").join("");
  return huruf || "?";
}
