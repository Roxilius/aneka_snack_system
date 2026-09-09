import { useLocalSearchParams } from "expo-router";
import { SwapScreen } from "@/src/features/swap";
import { useFieldRefresh, useOutletDocuments } from "@/src/sync/hooks";

/**
 * Route tipis + titik rakit — langkah TUKAR BARANG di dalam kunjungan (§11.5).
 *
 * Outlet DAN kunjungan sama-sama di URL: dokumen swap menempel pada kunjungan
 * (`activityId`), sedangkan slip asal barangnya dicari lewat outletnya — dan keduanya harus
 * selamat bila aplikasi dimatikan sistem di tengah pengisian.
 *
 * Slip outletnya ditarik ulang saat layar dibuka (`useOutletDocuments`): sales bisa sampai ke
 * sini langsung dari bilah roadmap, tanpa melewati layar kunjungan yang biasanya menariknya —
 * dan tanpa slip, layar ini tak punya apa pun untuk ditunjuk.
 *
 * <b>`outletId` WAJIB</b>, berbeda dari route Pembayaran: penjualan walk-in tak punya rak
 * siapa pun, jadi langkah ini memang tidak berdiri di rantainya sama sekali.
 */
export default function SwapRoute() {
  const { outletId, activityId, ringkas } = useLocalSearchParams<{
    outletId: string;
    activityId: string;
    ringkas?: string;
  }>();
  useOutletDocuments(outletId);
  return (
    <SwapScreen
      outletId={outletId}
      activityId={activityId}
      ringkas={ringkas === "1"}
      penyegaran={useFieldRefresh()}
    />
  );
}
