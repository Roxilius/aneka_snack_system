import { useLocalSearchParams } from "expo-router";
import { BalanceStockScreen } from "@/src/features/balance-stock";
import { useOutletDocuments } from "@/src/sync/hooks";

/**
 * Route tipis. Outlet DAN kunjungan sama-sama di URL: dokumen balance menempel pada
 * kunjungan (`activityId`), sedangkan slip yang dihitung dicari lewat outletnya — dan
 * keduanya harus selamat bila aplikasi dimatikan sistem di tengah penghitungan rak.
 *
 * Slip terbukanya ditarik ulang saat layar dibuka: sales bisa sampai ke sini langsung dari
 * riwayat, tanpa melewati layar kunjungan yang biasanya menariknya.
 */
export default function BalanceRoute() {
  const { outletId, activityId, ringkas } = useLocalSearchParams<{
    outletId: string;
    activityId: string;
    ringkas?: string;
  }>();
  useOutletDocuments(outletId);
  /* Penanda langkah ringkasan — lihat catatan di route Stock in slip. */
  return (
    <BalanceStockScreen outletId={outletId} activityId={activityId} ringkas={ringkas === "1"} />
  );
}
