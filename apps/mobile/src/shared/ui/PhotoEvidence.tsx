import { useRef, useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { CameraView, capturePhoto, useCameraPermissions } from "@/src/services/camera";
import { deleteLocalPhotos, fileSize, savePhotoLocally } from "@/src/services/files";
import { Banner } from "@/src/shared/ui/Banner";
import { Text } from "@/src/shared/ui/Text";
import { cn } from "@/src/shared/lib/cn";

/**
 * Pengambil foto bukti lapangan — kunjungan, FOC, bukti transfer, swap, struk biaya.
 *
 * <b>Turun ke `shared/ui` sejak lahir, bukan setelah dipakai fitur kedua.</b> Kelima
 * pemakainya ada di fitur yang berbeda dan `features/*` dilarang saling impor; menaruhnya
 * di salah satu fitur berarti yang berikutnya akan menyalinnya, dan salinan pertama yang
 * menyimpang adalah tempat foto berhenti tersimpan.
 *
 * <b>Yang dipegangnya URI LOKAL, bukan URL.</b> Foto disalin ke penyimpanan yang aman dari
 * pembersihan sistem lalu diserahkan apa adanya ke pemanggil; yang mengunggahnya adalah
 * mesin sinkron, saat dokumennya benar-benar dikirim (§17.3). Itulah yang membuat sales
 * bisa memotret di daerah tanpa sinyal tanpa kehilangan apa pun.
 *
 * <b>Menghapus foto ikut menghapus berkasnya.</b> Kalau tidak, setiap percobaan yang
 * dibatalkan meninggalkan berkas yang tak pernah ditunjuk siapa pun — dan penyimpanan
 * ponsel lapangan habis oleh gambar yang tak seorang pun tahu asalnya.
 */

/** Batas server (§17.1). Ditegakkan di sini supaya penolakannya terjadi SEBELUM mengantre. */
const MAX_BYTES = 5 * 1024 * 1024;

export function PhotoEvidence({
  value,
  onChange,
  max = 3,
  title = "Foto bukti",
  hint,
  required = false,
}: {
  /** URI berkas lokal yang sudah diambil. */
  value: string[];
  onChange: (uris: string[]) => void;
  max?: number;
  title?: string;
  hint?: string;
  /** Hanya mengubah nada keterangan; pemanggil yang menegakkan aturannya. */
  required?: boolean;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = value.length >= max;

  async function openCamera() {
    setError(null);
    if (!permission?.granted) {
      const granted = await requestPermission();
      if (!granted.granted) {
        setError(
          "Izin kamera belum diberikan. Anda bisa mengubahnya di setelan aplikasi pada ponsel; sisanya tetap bisa dikerjakan tanpa foto.",
        );
        return;
      }
    }
    setCameraOpen(true);
  }

  function addPhoto(uri: string) {
    setCameraOpen(false);
    if (fileSize(uri) > MAX_BYTES) {
      // Dibuang seketika: berkas yang pasti ditolak server tidak boleh ikut mengantre
      // berhari-hari lalu gagal di ujung, jauh dari orang yang bisa memotret ulang.
      deleteLocalPhotos([uri]);
      setError("Foto terlalu besar (batas 5 MB). Coba ambil ulang dari jarak sedikit lebih jauh.");
      return;
    }
    onChange([...value, uri]);
  }

  function removePhoto(uri: string) {
    deleteLocalPhotos([uri]);
    onChange(value.filter((item) => item !== uri));
  }

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text size="sm" className="font-semibold text-foreground">
          {title}
          {required ? <Text className="text-danger-strong"> *</Text> : null}
        </Text>
        <Text size="xs" className="text-hint">
          {value.length}/{max}
        </Text>
      </View>

      {hint ? (
        <Text size="xs" className="text-hint">
          {hint}
        </Text>
      ) : null}

      {error ? <Banner tone="warning" message={error} /> : null}

      <View className="flex-row flex-wrap gap-2">
        {value.map((uri) => (
          <View key={uri} className="overflow-hidden rounded-xl border border-border">
            <Image source={{ uri }} style={{ width: 88, height: 88 }} resizeMode="cover" />
            <Pressable
              onPress={() => removePhoto(uri)}
              accessibilityLabel="Hapus foto"
              hitSlop={8}
              className="absolute right-1 top-1 rounded-full bg-foreground/70 p-1.5"
            >
              <Feather name="x" size={12} color="#fff" />
            </Pressable>
          </View>
        ))}

        {!full ? (
          <Pressable
            onPress={() => void openCamera()}
            accessibilityLabel="Ambil foto"
            className={cn(
              "h-[88px] w-[88px] items-center justify-center gap-1 rounded-xl",
              "border border-dashed border-border bg-muted active:opacity-70",
            )}
          >
            <Feather name="camera" size={18} color="#94a3b8" />
            <Text size="xs" className="text-hint">
              Ambil
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Modal
        visible={cameraOpen}
        animationType="slide"
        onRequestClose={() => setCameraOpen(false)}
      >
        <CameraSheet onClose={() => setCameraOpen(false)} onCapture={addPhoto} />
      </Modal>
    </View>
  );
}

/**
 * Jendela kamera penuh layar.
 *
 * Dipisah menjadi komponen sendiri supaya `CameraView` benar-benar DILEPAS saat modalnya
 * tertutup — kamera yang tetap hidup di balik layar menghabiskan baterai ponsel yang
 * dipakai seharian di jalan, dan itu tak terlihat sebagai kerusakan apa pun.
 */
function CameraSheet({
  onClose,
  onCapture,
}: {
  onClose: () => void;
  onCapture: (uri: string) => void;
}) {
  const cameraRef = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);

  async function takeShot() {
    if (busy) return;
    setBusy(true);
    try {
      const shot = await capturePhoto(cameraRef.current);
      if (!shot?.uri) return;
      // Disalin ke penyimpanan tetap SEBELUM diserahkan: yang dikembalikan kamera ada di
      // direktori cache, yang boleh dibuang sistem kapan saja — termasuk selagi fotonya
      // menunggu berjam-jam sampai ada sinyal.
      onCapture(savePhotoLocally(shot.uri, `${Date.now()}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-black">
      <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back" />
      <View className="absolute inset-x-0 bottom-0 flex-row items-center justify-between p-6 pb-10">
        <Pressable onPress={onClose} accessibilityLabel="Tutup kamera" hitSlop={12} className="p-3">
          <Feather name="x" size={24} color="#fff" />
        </Pressable>

        <Pressable
          onPress={() => void takeShot()}
          accessibilityLabel="Jepret"
          disabled={busy}
          className={cn(
            "h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-white",
            busy ? "bg-white/40" : "bg-white/90 active:bg-white/70",
          )}
        >
          <Feather name="camera" size={26} color="#0f172a" />
        </Pressable>

        {/* Penyeimbang lebar tombol tutup — tanpa ini tombol jepret tidak duduk di tengah. */}
        <View className="w-12" />
      </View>
    </View>
  );
}
