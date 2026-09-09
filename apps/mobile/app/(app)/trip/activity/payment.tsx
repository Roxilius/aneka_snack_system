import { useLocalSearchParams } from "expo-router";
import { PaymentScreen } from "@/src/features/payment";
import { useFieldRefresh } from "@/src/sync/hooks";

/**
 * Route tipis + titik rakit — langkah PEMBAYARAN di dalam kunjungan (§8.5).
 *
 * Outlet DAN kunjungan sama-sama di URL: kuitansi menempel pada kunjungan (`activityId`)
 * sedangkan daftar tagihannya dicari lewat outletnya, dan keduanya harus selamat bila
 * aplikasi dimatikan sistem di tengah pengisian.
 *
 * `useFieldRefresh` menyegarkan seluruh data lapangan saat layar dibuka — termasuk daftar
 * tagihan beredar, yang justru angka yang dipakai layar ini untuk menolak nominal yang
 * melebihi sisa.
 *
 * <b>`outletId` boleh ABSEN</b> (26 Agu 2026): itulah penanda rantai WALK-IN, yang tagihannya
 * ditelusuri lewat kunjungannya alih-alih lewat outlet.
 */
export default function PaymentRoute() {
  const { outletId, activityId, ringkas } = useLocalSearchParams<{
    outletId?: string;
    activityId: string;
    ringkas?: string;
  }>();
  return (
    <PaymentScreen
      outletId={outletId ?? null}
      activityId={activityId}
      ringkas={ringkas === "1"}
      penyegaran={useFieldRefresh()}
    />
  );
}
