import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { formatDateTime } from "@anekasnack/format";
import type { CargoShipment } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Input } from "@/src/shared/ui/Input";
import { useCargoShipments } from "../hooks";
import { ambilCargo, FieldMutationError } from "../mutations";

/**
 * Ambil cargo di loket (§6.2).
 *
 * Tiga hal yang membentuk layar ini:
 *
 * 1. **Tidak ada status "tiba".** `CARGO_STATUSES` hanya `IN_TRANSIT` → `PICKED_UP`
 *    (`ARRIVED` dibuang 19 Jul 2026): tak seorang pun punya cara mengetahui kapan barang
 *    sampai di loket, jadi status itu akan selalu diisi tebakan.
 * 2. **Jumlah diterima BOLEH berbeda dari yang dikirim.** Itu sebabnya setiap baris punya
 *    isian sendiri yang diisi awal dengan angka packing list: yang dicatat adalah apa yang
 *    benar-benar naik van, bukan apa yang tertulis di surat jalan.
 * 3. **Sisa yang tak muat BUKAN urusan layar ini** — ia dokumen titip tersendiri (tab
 *    Titipan, `sourceLocationId` = lokasi transit cargo). Satu dokumen yang memindahkan
 *    stok ke dua arah tak bisa lagi menjawab berapa yang benar-benar naik van.
 */
export function CargoScreen() {
  const { data: semua, menunggu } = useCargoShipments();
  const riwayat = semua.filter((c) => c.status !== "IN_TRANSIT");

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-4 p-4">
      {menunggu.length === 0 ? (
        <Banner
          tone="info"
          message="Tidak ada kiriman yang menunggu diambil. Tarik-segarkan dari tab Trip bila gudang baru saja mengirim."
        />
      ) : (
        menunggu.map((c) => <KartuAmbil key={c.id} shipment={c} />)
      )}

      {riwayat.length > 0 ? (
        <>
          <Text className="px-1 font-semibold text-base text-foreground">Sudah diambil</Text>
          {riwayat.map((c) => (
            <View key={c.id} className="rounded-lg border border-border bg-card p-3.5">
              <Text className="font-semibold text-foreground text-sm">{c.docNo}</Text>
              <Text className="mt-0.5 text-muted-foreground text-xs">
                {c.expedition ?? "Ekspedisi tidak dicatat"}
                {c.destinationCity ? ` · ${c.destinationCity}` : ""}
              </Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

function KartuAmbil({ shipment }: { shipment: CargoShipment }) {
  // Diisi awal dari packing list: paling sering benar, dan sales cukup mengoreksi yang
  // meleset alih-alih mengetik ulang seluruh kiriman di depan petugas loket.
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(shipment.items.map((i) => [i.id ?? i.productId, String(i.qty)])),
  );
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  const terima = () => {
    setError(null);
    setSukses(null);
    const receivedItems = shipment.items
      .map((item) => ({
        productId: item.productId,
        qty: Number(qty[item.id ?? item.productId] ?? 0),
        condition: item.condition,
      }))
      // Baris bernilai nol DIBUANG, bukan dikirim: `@Positive` di backend menolaknya, dan
      // "tidak diterima sama sekali" memang paling jujur dinyatakan dengan ketiadaan baris.
      .filter((item) => Number.isInteger(item.qty) && item.qty > 0);

    try {
      ambilCargo({ shipmentId: shipment.id, receivedItems });
      setSukses("Penerimaan tercatat. Stok van bertambah begitu terkirim.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Penerimaan gagal dicatat. Coba lagi.",
      );
    }
  };

  return (
    <View className="gap-3 rounded-lg border border-border bg-card p-4">
      <View>
        <Text className="font-semibold text-base text-foreground">{shipment.docNo}</Text>
        <Text className="mt-0.5 text-muted-foreground text-xs">
          {shipment.expedition ?? "Ekspedisi tidak dicatat"}
          {shipment.trackingNo ? ` · ${shipment.trackingNo}` : ""}
        </Text>
        {shipment.shippedAt ? (
          <Text className="text-muted-foreground text-xs">
            Dikirim {formatDateTime(shipment.shippedAt, shipment.createdTz)}
          </Text>
        ) : null}
      </View>

      <View className="gap-3">
        {shipment.items.map((item) => {
          const key = item.id ?? item.productId;
          return (
            <View key={key} className="gap-1.5">
              <Text className="text-foreground text-sm">
                {item.packageLabel ? `${item.packageLabel} · ` : ""}
                {item.qty} pcs dikirim
              </Text>
              <Input
                label="Diterima (pcs)"
                icon="hash"
                keyboardType="number-pad"
                value={qty[key] ?? ""}
                onChangeText={(t) => setQty((lama) => ({ ...lama, [key]: t }))}
              />
            </View>
          );
        })}
      </View>

      {error ? <Banner tone="danger" message={error} /> : null}
      {sukses ? <Banner tone="success" message={sukses} /> : null}

      <Button label="Terima kiriman" iconLeft="download" onPress={terima} />
      <Text className="text-muted-foreground text-xs">
        Barang yang tidak muat di van dititipkan lewat tab Titipan sebagai dokumen tersendiri.
      </Text>
    </View>
  );
}
