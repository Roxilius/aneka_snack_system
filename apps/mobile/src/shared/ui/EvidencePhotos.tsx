import { useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { isPhotoOfflineReady, photoSource } from "@/src/shared/lib/photo-source";
import { Text } from "./Text";

/**
 * Foto bukti sebuah dokumen yang SUDAH tercatat — baca-saja, bukan isian.
 *
 * <b>Kenapa ia di `shared/ui`.</b> Empat layar menampilkannya (check-in, stock in slip,
 * balance stock, checkout) dan `features/*` dilarang saling impor. Sampai 25 Agu 2026 hanya
 * check-in yang punya, sehingga foto slip & balance yang sudah diunggah tak pernah bisa
 * dilihat kembali oleh orang yang memotretnya.
 *
 * <b>Alamatnya lewat `photoSource`</b> (K15): foto yang sudah tersinkron tersimpan di server
 * sebagai URL, dan tanpa jaringan `<Image>` yang menunjuknya gagal DIAM-DIAM. Yang belum
 * tersalin tetap dirender memakai URL-nya — tampil saat online — dan diberi penanda, supaya
 * kotak kosong saat offline tidak terbaca sebagai bukti yang HILANG. Keduanya berbeda jauh
 * bagi sales yang sedang berdebat di depan tokonya.
 */
export function EvidencePhotos({
  urls,
  title = "Foto bukti",
}: {
  urls: readonly string[];
  title?: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  if (urls.length === 0) return null;

  return (
    <View className="gap-2 border-t border-border pt-2">
      <Text size="xs" className="text-hint">
        {title}
      </Text>

      <View className="flex-row flex-wrap gap-2">
        {urls.map((url) => (
          <Pressable
            key={url}
            accessibilityRole="button"
            accessibilityLabel="Perbesar foto"
            onPress={() => setPreview(url)}
            className="overflow-hidden rounded-xl border border-border active:opacity-70"
          >
            <Image
              source={{ uri: photoSource(url) }}
              style={{ width: 80, height: 80 }}
              resizeMode="cover"
            />
            {isPhotoOfflineReady(url) ? null : (
              <View className="absolute bottom-0 left-0 right-0 bg-foreground/70 px-1 py-0.5">
                <Text size="xs" className="text-center text-background">
                  belum tersalin
                </Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      <Modal visible={preview !== null} transparent animationType="fade">
        <Pressable
          onPress={() => setPreview(null)}
          className="flex-1 items-center justify-center bg-foreground/90"
        >
          {preview ? (
            <Image
              source={{ uri: photoSource(preview) }}
              style={{ width: "100%", height: "80%" }}
              resizeMode="contain"
            />
          ) : null}
          <Pressable
            onPress={() => setPreview(null)}
            accessibilityRole="button"
            accessibilityLabel="Tutup"
            className="absolute right-4 top-12 p-3"
          >
            <Feather name="x" size={24} color="#fff" />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
