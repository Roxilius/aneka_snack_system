import { useLocalSearchParams } from "expo-router";
import { CheckInScreen } from "@/src/features/check-in";
import { useOutletDocuments } from "@/src/sync/hooks";

/**
 * Route tipis — langkah CHECK-IN, langkah pertama sebuah kunjungan.
 *
 * Keduanya di URL, bukan di state global: sales berpindah antar-outlet sepanjang hari, dan
 * konteks "sedang mengisi check-in untuk siapa" yang disimpan di memori akan tertinggal
 * begitu aplikasi dimatikan sistem di tengah jalan.
 *
 * `activityId` kosong berarti kunjungan BARU (form); terisi berarti rincian kunjungan itu,
 * baca-saja.
 */
export default function CheckInRoute() {
  const { outletId, activityId } = useLocalSearchParams<{
    /**
     * ABSEN = membuka penjualan WALK-IN di depan van (26 Agu 2026).
     *
     * `paramLangkah` menghilangkan parameternya alih-alih mengisinya string kosong: expo-router
     * MENGGABUNGKAN parameter pada rute yang sama, dan nilai kosong yang tertinggal akan
     * dibaca layar sebagai outlet yang ada tapi tak dikenal.
     */
    outletId?: string;
    activityId?: string;
  }>();
  /*
   * Slip terbuka ditarik DI SINI, bukan di dalam fitur: orkestratornya (`src/sync/field`)
   * mengimpor `features/*`, jadi fitur tidak boleh menunjuk balik ke sana. Pola yang sama
   * dengan `penyegaran` pada tab Trip dan Rencana kunjungan.
   *
   * Walk-in melewatinya tanpa biaya: tak ada outlet yang slipnya bisa ditarik.
   */
  useOutletDocuments(outletId ?? null);
  return <CheckInScreen outletId={outletId ?? null} activityId={activityId} />;
}
