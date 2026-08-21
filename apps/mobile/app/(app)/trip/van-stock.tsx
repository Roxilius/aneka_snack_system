/**
 * Titik rakit kecil, bukan re-export polos: tarik-untuk-segarkan di layar ini menyegarkan
 * SELURUH data lapangan, dan orkestratornya (`src/sync/field.ts`) mengimpor `features/*`.
 * Fitur karena itu tidak boleh menunjuk balik ke sana — route yang menyerahkannya sebagai
 * prop, pola yang sama dengan tab Beranda dan tab Trip.
 */
import { VanStockScreen } from "@/src/features/van-stock";
import { useFieldRefresh } from "@/src/sync/hooks";

export default function VanStockRoute() {
  return <VanStockScreen penyegaran={useFieldRefresh()} />;
}
