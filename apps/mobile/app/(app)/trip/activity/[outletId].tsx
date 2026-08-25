import { useLocalSearchParams } from "expo-router";
import { ActivityScreen } from "@/src/features/activity";
import { useOutletDocuments } from "@/src/sync/hooks";

/**
 * Route tipis — layar kunjungan (HUB) untuk SATU outlet.
 *
 * Outlet yang dituju ada di URL, bukan di state global: sales berpindah antar-outlet
 * sepanjang hari, dan konteks "sedang di outlet mana" yang disimpan di memori akan
 * tertinggal begitu aplikasi dimatikan sistem di tengah jalan.
 *
 * Ia tidak lagi menerima `activityId` maupun `lihat` (23 Agu 2026): sebuah kunjungan tertentu
 * dibuka lewat `/trip/activity/check-in`, dan hub selalu memajang keadaan outletnya. Keduanya
 * dulu ada karena satu berkas memikul hub, form, dan layar keadaan sekaligus.
 */
export default function ActivityRoute() {
  const { outletId } = useLocalSearchParams<{ outletId: string }>();
  /*
   * Slip terbuka ditarik DI SINI, bukan di dalam fitur: orkestratornya (`src/sync/field`)
   * mengimpor `features/*`, jadi fitur tidak boleh menunjuk balik ke sana. Pola yang sama
   * dengan `penyegaran` pada tab Trip dan Rencana kunjungan.
   */
  useOutletDocuments(outletId);
  return <ActivityScreen outletId={outletId} />;
}
