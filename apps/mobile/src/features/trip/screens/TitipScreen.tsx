import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { TITIP_PLACE_TYPES } from "@anekasnack/constants";
import { formatDateTime } from "@anekasnack/format";
import type { Product, StockTitip, StockTitipItem, TitipPlaceType } from "@anekasnack/types";
import { sisaTitipItem } from "@/src/db/mappers/field-docs.mapper";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Input } from "@/src/shared/ui/Input";
import { ProductPicker } from "../components/ProductPicker";
import { useCurrentTrip, useStockTitips } from "../hooks";
import { ambilTitipan, FieldMutationError, titipkanBarang } from "../mutations";

/**
 * Titip & ambil titipan (§6.4).
 *
 * **Titip = parkir stok, BUKAN konsinyasi**: barangnya tidak dijual, dan bertahan
 * lintas-trip. Karena itu daftar di bawah TIDAK disaring per trip — titipan yang belum
 * diambil tetap terlihat setelah tripnya ditutup (UC-O-17 Alt-A). Barang perusahaan yang
 * masih berada di tempat orang lain tidak boleh hilang dari layar hanya karena tripnya
 * selesai; justru itu yang perlu diingat sales saat melewati loket yang sama bulan depan.
 *
 * Draf penitipan di sini ber-BARIS seperti packing list gudang: **beberapa baris untuk
 * produk yang SAMA adalah bentuk yang benar** (dua kardus), dan penggabungannya jadi
 * movement per (produk, kondisi) urusan backend. Menggabungkan di layar menghapus label
 * kemasan yang justru jadi alasan packing list ada.
 */

const LABEL_TEMPAT: Record<TitipPlaceType, string> = {
  LOKET: "Loket ekspedisi",
  OUTLET: "Outlet",
  OTHER: "Lainnya",
};

export function TitipScreen() {
  const { data: trip } = useCurrentTrip();
  const { bersisa, data: semua } = useStockTitips();
  const [baris, setBaris] = useState<StockTitipItem[]>([]);
  const [produk, setProduk] = useState<Product | null>(null);
  const [qty, setQty] = useState("");
  const [label, setLabel] = useState("");
  const [namaTempat, setNamaTempat] = useState("");
  const [jenisTempat, setJenisTempat] = useState<TitipPlaceType>("LOKET");
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  const totalPcs = baris.reduce((sum, b) => sum + b.qty, 0);
  const sudahDiambil = semua.filter((t) => t.status === "PICKED_UP");

  const tambahBaris = () => {
    const jumlah = Number(qty);
    if (!produk || !Number.isInteger(jumlah) || jumlah <= 0) {
      setError("Pilih produk dan isi jumlah (bilangan bulat lebih dari nol).");
      return;
    }
    setError(null);
    // TIDAK digabung dengan baris produk yang sama — dua kardus tetap dua baris.
    setBaris((lama) => [
      ...lama,
      {
        packageLabel: label.trim() || null,
        packageType: "KARDUS",
        productId: produk.id,
        productName: produk.name,
        condition: "GOOD",
        qty: jumlah,
      },
    ]);
    setQty("");
    setLabel("");
    setProduk(null);
  };

  const titipkan = () => {
    setError(null);
    setSukses(null);
    if (!trip?.vanLocationId) {
      setError("Trip belum punya lokasi van; penitipan belum bisa dicatat.");
      return;
    }
    try {
      titipkanBarang({
        sourceLocationId: trip.vanLocationId,
        titipPlace: { name: namaTempat.trim(), type: jenisTempat },
        items: baris,
      });
      setBaris([]);
      setNamaTempat("");
      setSukses("Penitipan tercatat. Stok van berkurang begitu terkirim.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Penitipan gagal dicatat. Coba lagi.",
      );
    }
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-4 p-4">
      <View className="gap-3 rounded-lg border border-border bg-card p-4">
        <Text className="font-semibold text-base text-foreground">Titipkan barang</Text>

        <Input
          label="Nama tempat"
          icon="map-pin"
          placeholder="mis. Loket Sentral Bireuen"
          value={namaTempat}
          onChangeText={setNamaTempat}
        />
        <Text className="text-muted-foreground text-xs">
          Tempat tak perlu didaftarkan lebih dulu — server membuatkannya dari nama ini.
        </Text>

        <View className="flex-row flex-wrap gap-2">
          {TITIP_PLACE_TYPES.map((t) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityState={{ selected: jenisTempat === t }}
              onPress={() => setJenisTempat(t)}
              className={`rounded-full border px-3.5 py-2 ${
                jenisTempat === t ? "border-primary bg-primary" : "border-border bg-background"
              }`}
            >
              <Text
                className={`font-semibold text-sm ${
                  jenisTempat === t ? "text-primary-foreground" : "text-foreground"
                }`}
              >
                {LABEL_TEMPAT[t]}
              </Text>
            </Pressable>
          ))}
        </View>

        <ProductPicker onPilih={setProduk} terpilihId={produk?.id} />
        <Input
          label="Label kemasan (opsional)"
          icon="tag"
          placeholder="mis. Kardus A-01"
          value={label}
          onChangeText={setLabel}
        />
        <Input
          label="Jumlah (pcs)"
          icon="hash"
          keyboardType="number-pad"
          placeholder="0"
          value={qty}
          onChangeText={setQty}
        />
        <Button label="Tambah kemasan" variant="outline" iconLeft="plus" onPress={tambahBaris} />

        {baris.length > 0 ? (
          <View className="gap-2 rounded-md border border-border p-3">
            {baris.map((b, i) => (
              <View key={`${b.productId}-${i}`} className="flex-row items-center gap-3">
                <View className="flex-1">
                  <Text className="text-foreground text-sm">{b.productName}</Text>
                  {b.packageLabel ? (
                    <Text className="text-muted-foreground text-xs">{b.packageLabel}</Text>
                  ) : null}
                </View>
                <Text className="font-semibold text-foreground text-sm">{b.qty} pcs</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Hapus kemasan"
                  hitSlop={10}
                  onPress={() => setBaris((lama) => lama.filter((_, idx) => idx !== i))}
                >
                  <Text className="font-semibold text-danger-strong text-sm">Hapus</Text>
                </Pressable>
              </View>
            ))}
            {/* Menyebut BERAPA yang belum tersimpan — pola bar aksi lengket layar draf web. */}
            <Text className="text-muted-foreground text-xs">
              {baris.length} kemasan · {totalPcs} pcs belum tersimpan
            </Text>
          </View>
        ) : null}

        {error ? <Banner tone="danger" message={error} /> : null}
        {sukses ? <Banner tone="success" message={sukses} /> : null}

        <Button
          label="Simpan penitipan"
          iconLeft="archive"
          disabled={baris.length === 0}
          onPress={titipkan}
        />
      </View>

      <Text className="px-1 font-semibold text-base text-foreground">Masih dititipkan</Text>
      {bersisa.length === 0 ? (
        <Text className="p-4 text-center text-muted-foreground text-sm">
          Tidak ada titipan yang menunggu diambil.
        </Text>
      ) : (
        bersisa.map((t) => <KartuTitipan key={t.id} titip={t} />)
      )}

      {sudahDiambil.length > 0 ? (
        <>
          <Text className="px-1 font-semibold text-base text-foreground">Sudah diambil</Text>
          {sudahDiambil.map((t) => (
            <View key={t.id} className="rounded-lg border border-border bg-card p-3.5">
              <Text className="font-semibold text-foreground text-sm">
                {t.titipPlaceName ?? "Tempat tidak dicatat"}
              </Text>
              <Text className="mt-0.5 text-muted-foreground text-xs">
                {formatDateTime(t.titipedAt, t.createdTz)}
              </Text>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

/** Pengambilan boleh SEBAGIAN; sisa berapa pun membuat dokumennya tetap terbuka. */
function KartuTitipan({ titip }: { titip: StockTitip }) {
  const [ambil, setAmbil] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  const kirim = () => {
    setError(null);
    setSukses(null);
    const items = titip.items
      .map((item) => ({ titipItemId: item.id ?? "", qty: Number(ambil[item.id ?? ""] ?? 0) }))
      .filter((item) => item.titipItemId && Number.isInteger(item.qty) && item.qty > 0);

    if (items.length === 0) {
      setError("Isi jumlah yang diambil pada minimal satu kemasan.");
      return;
    }
    try {
      ambilTitipan({ titipId: titip.id, items });
      setAmbil({});
      setSukses("Pengambilan tercatat. Stok van bertambah begitu terkirim.");
    } catch (err) {
      setError(
        err instanceof FieldMutationError ? err.message : "Pengambilan gagal dicatat. Coba lagi.",
      );
    }
  };

  return (
    <View className="gap-3 rounded-lg border border-border bg-card p-4">
      <View>
        <Text className="font-semibold text-base text-foreground">
          {titip.titipPlaceName ?? "Tempat tidak dicatat"}
        </Text>
        <Text className="mt-0.5 text-muted-foreground text-xs">
          Dititipkan {formatDateTime(titip.titipedAt, titip.createdTz)}
        </Text>
      </View>

      {titip.items.map((item) => {
        const sisa = sisaTitipItem(item);
        if (sisa <= 0) return null;
        const key = item.id ?? item.productId;
        return (
          <View key={key} className="gap-1.5">
            <Text className="text-foreground text-sm">
              {item.packageLabel ? `${item.packageLabel} · ` : ""}
              {item.productName ?? item.productId}
            </Text>
            {/* Keduanya dipajang — "40 dari 100 sudah diambil" mustahil dibaca dari sisa saja. */}
            <Text className="text-muted-foreground text-xs">
              Sisa {sisa} pcs dari {item.qty} pcs
            </Text>
            <Input
              label="Ambil (pcs)"
              icon="hash"
              keyboardType="number-pad"
              placeholder="0"
              value={ambil[key] ?? ""}
              onChangeText={(t) => setAmbil((lama) => ({ ...lama, [key]: t }))}
            />
          </View>
        );
      })}

      {error ? <Banner tone="danger" message={error} /> : null}
      {sukses ? <Banner tone="success" message={sukses} /> : null}

      <Button label="Ambil titipan" variant="outline" iconLeft="upload" onPress={kirim} />
    </View>
  );
}
