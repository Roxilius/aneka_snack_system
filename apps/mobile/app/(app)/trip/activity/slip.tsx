import { useLocalSearchParams } from "expo-router";
import { SlipScreen } from "@/src/features/slip";
import { useFieldRefresh } from "@/src/sync/hooks";

/**
 * Route tipis + titik rakit. Outlet DAN kunjungan sama-sama di URL: slip menempel pada
 * kunjungan (`activityId`) sedangkan harga & sisa van dicari lewat outletnya, dan keduanya
 * harus selamat bila aplikasi dimatikan sistem di tengah pengisian.
 *
 * `useFieldRefresh` menyegarkan SELURUH data lapangan saat layar dibuka — termasuk muatan
 * van, yang justru angka yang dipakai layar ini untuk menolak jumlah yang melebihi isi van.
 */
export default function SlipRoute() {
  const { outletId, activityId, ringkas } = useLocalSearchParams<{
    outletId: string;
    activityId: string;
    ringkas?: string;
  }>();
  /*
   * Langkah RINGKASAN berbagi rute dengan layar isiannya dan dibedakan penanda ini.
   * Alamat, bukan state: itu yang membuat pil roadmap bisa menunjuk langsung ke ringkasan,
   * dan yang membuat langkah tempat sales berada selamat dari aplikasi yang dimatikan.
   */
  return (
    <SlipScreen
      outletId={outletId}
      activityId={activityId}
      ringkas={ringkas === "1"}
      penyegaran={useFieldRefresh()}
    />
  );
}
