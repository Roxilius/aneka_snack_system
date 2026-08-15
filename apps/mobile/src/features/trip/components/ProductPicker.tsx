import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Product } from "@anekasnack/types";
import { catalogDao } from "@/src/db/dao";
import { useLiveQuery } from "@/src/db/reactive";
import { Input } from "@/src/shared/ui/Input";

/**
 * Pemilih produk untuk baris top-up / titip / terima cargo.
 *
 * Membaca katalog LANGSUNG dari DAO, bukan dari `features/catalog`: fitur dilarang saling
 * impor, dan menaikkan komponen ini ke lapisan app hanya untuk berbagi satu daftar akan
 * membuat tiga layar menerimanya sebagai prop tanpa alasan lain.
 *
 * Pencariannya di KLIEN, dan itu memang berbeda dari combobox web yang mencari di server.
 * Alasannya sederhana: seluruh katalog sudah ada di perangkat lewat `/sync/pull` — meminta
 * server untuk sesuatu yang sudah ada di tangan berarti layar mati saat sinyal hilang,
 * padahal justru di sanalah sales bekerja.
 */
export function ProductPicker({
  onPilih,
  terpilihId,
}: {
  onPilih: (product: Product) => void;
  terpilihId?: string | null;
}) {
  const { data } = useLiveQuery(catalogDao.productsQuery());
  const products: Product[] = useMemo(() => catalogDao.toDomain(data), [data]);
  const [cari, setCari] = useState("");

  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const aktif = products.filter((p) => p.isActive);
    if (!q) return aktif.slice(0, 6);
    return aktif
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 6);
  }, [products, cari]);

  return (
    <View className="gap-2">
      <Input
        label="Produk"
        icon="search"
        placeholder="Cari nama atau SKU"
        value={cari}
        onChangeText={setCari}
      />
      {hasil.length === 0 ? (
        <Text className="px-1 text-muted-foreground text-sm">
          Tidak ada produk yang cocok. Katalog tersimpan di perangkat — tarik-segarkan bila
          produknya memang baru.
        </Text>
      ) : (
        hasil.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityState={{ selected: terpilihId === p.id }}
            onPress={() => onPilih(p)}
            className={`flex-row items-center justify-between rounded-md border px-3.5 py-3 ${
              terpilihId === p.id ? "border-primary bg-primary/10" : "border-border bg-card"
            }`}
          >
            <View className="flex-1">
              <Text className="font-semibold text-foreground text-sm">{p.name}</Text>
              <Text className="text-muted-foreground text-xs">{p.sku}</Text>
            </View>
          </Pressable>
        ))
      )}
    </View>
  );
}
