import { View } from "react-native";
import { formatNumber } from "@anekasnack/format";
import type { StockTitipItem } from "@anekasnack/types";
import { sisaTitipItem } from "@/src/db/mappers/field-docs.mapper";
import { labelProduk } from "@/src/shared/lib/product-label";
import { LABEL_KONDISI } from "@/src/shared/lib/stock-condition";
import { Chip } from "@/src/shared/ui/Chip";
import { Text } from "@/src/shared/ui/Text";

/**
 * ISI sebuah dokumen titipan, dipajang apa adanya.
 *
 * **Dokumen titipan tanpa isinya adalah nomor tanpa arti.** Kartu riwayat sebelumnya hanya
 * menyebut tempat dan tanggalnya, dan itu menjawab "pernahkah saya menitip di sini" —
 * pertanyaan yang tidak pernah ditanyakan siapa pun. Yang ditanyakan sales saat melewati
 * loket adalah "barang apa yang masih di sana, berapa, dan yang mana yang sudah saya
 * ambil". Ketiganya ada di `items[]` yang memang sudah ikut terbawa di cache; yang kurang
 * hanya menampilkannya.
 *
 * Dipakai dua tempat di layar Titip — daftar yang masih bersisa dan daftar yang sudah
 * diambil — sehingga bentuk kalimat jumlahnya tidak bisa berselisih antara keduanya.
 */

/** Kondisi hanya disebut bila ia menuntut perhatian; "Bagus" di setiap baris justru
 *  menenggelamkan kata yang penting. Pemetaan warnanya milik fitur, bukan `Chip`. */
export function ChipKondisi({ item }: { item: StockTitipItem }) {
  if (item.condition === "GOOD") return null;
  return (
    <Chip
      label={LABEL_KONDISI[item.condition]}
      tone={item.condition === "SPOILED" ? "danger" : "warning"}
    />
  );
}

/** Label kemasan mendahului nama produk: di packing list, kardus itulah yang dicari
 *  lebih dulu — dan dua kardus produk yang sama hanya bisa dibedakan lewatnya. */
export function judulIsiTitipan(item: StockTitipItem): string {
  const label = item.packageLabel?.trim();
  return label ? `${label} · ${labelProduk(item.productName)}` : labelProduk(item.productName);
}

/**
 * Kalimat jumlah satu baris — SELALU menyebut berapa yang sudah diambil.
 *
 * Sisa saja tidak cukup: "sisa 60 pcs" tidak bisa dibedakan antara titipan 60 pcs yang
 * belum tersentuh dan titipan 100 pcs yang sudah diambil 40. Yang kedua menuntut sales
 * mengingat ia pernah kembali ke sini, yang pertama tidak.
 */
export function ringkasJumlahTitip(item: StockTitipItem): string {
  const sisa = Math.max(0, sisaTitipItem(item));
  const diambil = Math.max(0, item.qty - sisa);
  if (sisa <= 0) return `Diambil seluruhnya · ${formatNumber(item.qty)} pcs`;
  if (diambil > 0) {
    return `Sisa ${formatNumber(sisa)} pcs dari ${formatNumber(item.qty)} pcs · ${formatNumber(diambil)} pcs sudah diambil`;
  }
  return `${formatNumber(item.qty)} pcs · belum ada yang diambil`;
}

/**
 * Daftar isi BACA-SAJA. Dipakai untuk dokumen yang sudah tertutup, dan untuk baris yang
 * sudah habis di dokumen yang masih terbuka — baris habis yang dihilangkan sama sekali
 * membuat dokumen tampak tidak pernah memuat barang itu.
 */
export function IsiTitipan({ items }: { items: StockTitipItem[] }) {
  return (
    <View className="gap-2.5">
      {items.map((item, i) => (
        <View key={item.id ?? `${item.productId}-${i}`} className="gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text size="sm" className="flex-1 text-foreground">
              {judulIsiTitipan(item)}
            </Text>
            <ChipKondisi item={item} />
          </View>
          <Text size="xs" className="text-muted-foreground">
            {ringkasJumlahTitip(item)}
          </Text>
        </View>
      ))}
    </View>
  );
}
