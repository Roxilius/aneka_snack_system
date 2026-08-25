import { OutletPaymentScreen } from "@/src/features/payment";
import { useFieldRefresh } from "@/src/sync/hooks";

/**
 * Route tipis — pintu pembayaran DI LUAR kunjungan (§8.5, J12).
 *
 * Tanpa parameter apa pun: outletnya dipilih di dalam layar, dari daftar outlet yang masih
 * menunggak menurut cache perangkat. Menaruh outlet di URL akan membuat menu ini hanya bisa
 * dibuka oleh yang sudah tahu outlet mana — padahal pertanyaan yang dibawa sales ke sini
 * justru "siapa saja yang masih berutang".
 */
export default function OutletPaymentsRoute() {
  return <OutletPaymentScreen penyegaran={useFieldRefresh()} />;
}
