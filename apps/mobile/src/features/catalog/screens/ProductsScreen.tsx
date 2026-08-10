import { View, Text, FlatList } from "react-native";
import { formatCurrency } from "@anekasnack/format";
import { useProducts } from "../hooks";

/**
 * Layar daftar produk (UI netral) — slice referensi mobile: data dari cache SQLite
 * reaktif (useLiveQuery). Mode mock = seed @anekasnack/mock; mode real = hasil /sync/pull.
 */
export function ProductsScreen() {
  const { data } = useProducts();
  return (
    <View className="flex-1 bg-background p-4">
      <Text className="mb-3 text-lg font-semibold text-foreground">Produk ({data.length})</Text>
      <FlatList
        data={data}
        keyExtractor={(p) => p.id}
        ItemSeparatorComponent={() => <View className="h-px bg-border" />}
        renderItem={({ item }) => (
          <View className="flex-row items-center justify-between py-3">
            <View>
              <Text className="text-foreground">{item.name}</Text>
              <Text className="text-xs text-muted-foreground">{item.sku}</Text>
            </View>
            <Text className="text-foreground">{formatCurrency(item.basePrice)}</Text>
          </View>
        )}
        ListEmptyComponent={<Text className="text-muted-foreground">Belum ada produk.</Text>}
      />
    </View>
  );
}
