import type { CameraCapturedPicture, CameraViewRef } from "expo-camera";

/**
 * Titik isolasi kamera (barcode/foto, §3 stack). Fitur (activity photo, FOC, swap, expense
 * struk) mengakses kamera lewat modul ini, bukan `expo-camera` langsung — mempermudah swap.
 */
export { CameraView, useCameraPermissions } from "expo-camera";
export type { CameraCapturedPicture, CameraViewRef } from "expo-camera";

/** Ambil foto dari ref CameraView (kualitas ringan untuk upload lapangan). */
export async function capturePhoto(
  ref: CameraViewRef | null,
): Promise<CameraCapturedPicture | null> {
  if (!ref) return null;
  return ref.takePicture({ quality: 0.6 });
}
