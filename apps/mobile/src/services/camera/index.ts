import { CameraView, type CameraCapturedPicture } from "expo-camera";

/**
 * Titik isolasi kamera (barcode/foto, §3 stack). Fitur (foto kunjungan, FOC, swap, bukti
 * transfer, struk biaya) mengakses kamera lewat modul ini, bukan `expo-camera` langsung —
 * mempermudah penggantian implementasinya kelak.
 */
export { CameraView, useCameraPermissions } from "expo-camera";
export type { CameraCapturedPicture } from "expo-camera";

/**
 * Ambil foto dari komponen kamera (kualitas ringan untuk unggahan lapangan).
 *
 * <b>Menerima instance `CameraView`, bukan `CameraViewRef`</b> (diperbaiki 21 Agu 2026, saat
 * pemakai pertamanya lahir). `CameraViewRef` adalah bentuk INTERNAL yang tidak pernah cocok
 * dengan `ref` komponennya — kodenya tidak pernah gagal kompilasi sebelum ini hanya karena
 * belum ada satu pun layar yang memakainya.
 *
 * `quality: 0.6` bukan angka sembarang: batas server 5 MB (§17.1), dan foto penuh dari
 * kamera ponsel modern kerap melewatinya — sedangkan yang dicari owner di foto bukti adalah
 * "toko ini, barang ini", bukan ketajaman cetak.
 */
export async function capturePhoto(
  camera: CameraView | null,
): Promise<CameraCapturedPicture | null> {
  if (!camera) return null;
  return camera.takePictureAsync({ quality: 0.6 });
}
