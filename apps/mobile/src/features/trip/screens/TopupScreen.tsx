import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { formatDateTime } from "@anekasnack/format";
import type { Product, TopupRequest, TopupStatus } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Input } from "@/src/shared/ui/Input";
import { ProductPicker } from "../components/ProductPicker";
import { useTopupRequests } from "../hooks";
import { ajukanTopup, FieldMutationError } from "../mutations";

/**
 * Ajukan top-up (§6.3).
 *
 * **Tidak ada aksi "Penuhi" di sini, dan tidak akan pernah ada.** Pemenuhan ADALAH
 * pengiriman cargo: gudang menerbitkan `POST /cargo/shipments` yang menyebut permintaan ini,
 * dan statusnya bergerak SENDIRI ke `FULFILLED`/`PARTIALLY_FULFILLED` (UC-W-13 Alt-A). Aksi
 * yang mengubah status tanpa memindahkan barang hanya melahirkan status yang berbohong.
 *
 * `destination` juga bukan keputusan melainkan USULAN — gudang yang menetapkan loket
 * sebenarnya, karena gudanglah yang tahu ekspedisi mana yang melayani rute itu hari ini.
 */

const LABEL_STATUS: Record<TopupStatus, string> = {
  PENDING: "Menunggu",
  FULFILLED: "Dikirim penuh",
  PARTIALLY_FULFILLED: "Dikirim sebagian",
  REJECTED: "Ditolak",
};

const TONE_STATUS: Record<TopupStatus, string> = {
  PENDING: "bg-warning-soft text-warning-strong",
  FULFILLED: "bg-success-soft text-success-strong",
  PARTIALLY_FULFILLED: "bg-info-soft text-info-strong",
  REJECTED: "bg-danger-soft text-danger-strong",
};

interface BarisDraf {
  productId: string;
  productName: string;
  qty: number;
}

export function TopupScreen() {
  const { data: requests } = useTopupRequests();
  const [baris, setBaris] = useState<BarisDraf[]>([]);
  const [produk, setProduk] = useState<Product | null>(null);
  const [qty, setQty] = useState("");
  const [tujuan, setTujuan] = useState("");
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  const tambahBaris = () => {
    const jumlah = Number(qty);
    if (!produk || !Number.isInteger(jumlah) || jumlah <= 0) {
      setError("Pilih produk dan isi jumlah (bilangan bulat lebih dari nol).");
      return;
    }
    setError(null);
    // Produk yang sama DIGABUNG di sini — berbeda dari packing list titip, permintaan
    // top-up tidak punya kemasan. Dua baris "sanjai 60" pada satu permintaan hanya membuat
    // gudang menebak apakah itu 60 atau 120.
    setBaris((lama) => {
      const ada = lama.find((b) => b.productId === produk.id);
      return ada
        ? lama.map((b) => (b.productId === produk.id ? { ...b, qty: b.qty + jumlah } : b))
        : [...lama, { productId: produk.id, productName: produk.name, qty: jumlah }];
    });
    setQty("");
    setProduk(null);
  };

  const kirim = () => {
    setError(null);
    setSukses(null);
    try {
      ajukanTopup({
        destination: tujuan,
        notes: catatan,
        items: baris.map(({ productId, qty: q }) => ({ productId, qty: q })),
      });
      setBaris([]);
      setTujuan("");
      setCatatan("");
      setSukses("Permintaan terkirim ke antrean. Gudang melihatnya begitu ada jaringan.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Permintaan gagal diajukan. Coba lagi.",
      );
    }
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-4 p-4">
      <View className="gap-3 rounded-lg border border-border bg-card p-4">
        <Text className="font-semibold text-base text-foreground">Permintaan baru</Text>

        <ProductPicker onPilih={setProduk} terpilihId={produk?.id} />
        <Input
          label="Jumlah (pcs)"
          icon="hash"
          keyboardType="number-pad"
          placeholder="0"
          value={qty}
          onChangeText={setQty}
        />
        <Button label="Tambah ke permintaan" variant="outline" iconLeft="plus" onPress={tambahBaris} />

        {baris.length > 0 ? (
          <View className="gap-2 rounded-md border border-border p-3">
            {baris.map((b) => (
              <View key={b.productId} className="flex-row items-center justify-between gap-3">
                <Text className="flex-1 text-foreground text-sm">{b.productName}</Text>
                <Text className="font-semibold text-foreground text-sm">{b.qty} pcs</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus ${b.productName}`}
                  hitSlop={10}
                  onPress={() =>
                    setBaris((lama) => lama.filter((x) => x.productId !== b.productId))
                  }
                >
                  <Text className="font-semibold text-danger-strong text-sm">Hapus</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <Input
          label="Usulan loket tujuan (opsional)"
          icon="map-pin"
          placeholder="mis. Loket Sentral Bireuen"
          value={tujuan}
          onChangeText={setTujuan}
        />
        <Input
          label="Catatan (opsional)"
          icon="edit-3"
          value={catatan}
          onChangeText={setCatatan}
        />

        {error ? <Banner tone="danger" message={error} /> : null}
        {sukses ? <Banner tone="success" message={sukses} /> : null}

        <Button
          label={baris.length === 0 ? "Ajukan top-up" : `Ajukan ${baris.length} produk`}
          iconLeft="send"
          disabled={baris.length === 0}
          onPress={kirim}
        />
        <Text className="text-muted-foreground text-xs">
          Tujuan hanya usulan — gudang yang menetapkan loket pengiriman sebenarnya.
        </Text>
      </View>

      <Text className="px-1 font-semibold text-base text-foreground">Permintaan saya</Text>
      {requests.length === 0 ? (
        <Text className="p-4 text-center text-muted-foreground text-sm">
          Belum ada permintaan top-up pada trip ini.
        </Text>
      ) : (
        requests.map((r) => <KartuTopup key={r.id} request={r} />)
      )}
    </ScrollView>
  );
}

function KartuTopup({ request }: { request: TopupRequest }) {
  return (
    <View className="gap-2 rounded-lg border border-border bg-card p-3.5">
      <View className="flex-row items-start justify-between gap-3">
        <Text className="flex-1 text-muted-foreground text-xs">
          {formatDateTime(request.requestedAt, request.createdTz)}
          {request.destination ? ` · ${request.destination}` : ""}
        </Text>
        <Text
          className={`rounded-sm px-2 py-0.5 font-semibold text-xs ${TONE_STATUS[request.status]}`}
        >
          {LABEL_STATUS[request.status]}
        </Text>
      </View>

      {request.items.map((item) => (
        <View key={item.id ?? item.productId} className="flex-row justify-between gap-3">
          <Text className="flex-1 text-foreground text-sm">
            {item.productName ?? item.productId}
          </Text>
          {/* `fulfilledQty` dipajang berdampingan dengan `qty` supaya "terpenuhi sebagian"
              terbaca sebagai ANGKA, bukan hanya sebagai label status. */}
          <Text className="text-muted-foreground text-sm">
            {item.fulfilledQty} dari {item.qty} pcs
          </Text>
        </View>
      ))}

      {request.rejectReason ? (
        <Banner tone="danger" title="Alasan penolakan" message={request.rejectReason} />
      ) : null}
    </View>
  );
}
