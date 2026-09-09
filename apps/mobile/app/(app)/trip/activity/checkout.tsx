import { useLocalSearchParams } from "expo-router";
import { CheckoutScreen } from "@/src/features/checkout";
import { useFieldRefresh } from "@/src/sync/hooks";

/**
 * Route tipis + titik rakit — langkah TERAKHIR kunjungan (§10.A.1).
 *
 * Outlet DAN kunjungan sama-sama di URL: barang gratis menempel pada kunjungan
 * (`activityId`) sedangkan pagar "kunjungan ini milik outlet yang benar" butuh outletnya, dan
 * keduanya harus selamat bila aplikasi dimatikan sistem di tengah pengisian — yang di layar
 * ini justru paling mungkin terjadi, sebab kamera dibuka di sini.
 *
 * <b>Tanpa `ringkas`</b>, berbeda dari tiga route langkah lain: checkout tak punya pasangan
 * ringkasan (keputusan pemilik proyek). Sesudahnya sales kembali ke hub, jadi tak ada pil
 * yang perlu dibuka lagi.
 */
export default function CheckoutRoute() {
  const { outletId, activityId } = useLocalSearchParams<{
    /** ABSEN pada rantai WALK-IN (26 Agu 2026) — penjualan di van tak menempel pada toko. */
    outletId?: string;
    activityId: string;
  }>();
  return (
    <CheckoutScreen
      outletId={outletId ?? null}
      activityId={activityId}
      penyegaran={useFieldRefresh()}
    />
  );
}
