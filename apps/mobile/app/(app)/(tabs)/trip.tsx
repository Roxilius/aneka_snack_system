/**
 * TITIK RAKIT lintas-fitur (bukan route tipis, dan itu disengaja).
 *
 * Tab Trip adalah pintu masuk ke tujuh pekerjaan lapangan, dan angka di tiap barisnya
 * dimiliki fitur yang berbeda-beda: susunan rute (`visits`), muatan van (`van-stock`),
 * top-up tertunda (`topup`), cargo yang menunggu (`cargo`), titipan bersisa (`titip`), dan
 * outlet yang masih menunggak (`payment`).
 * `features/*` DILARANG saling impor, jadi semuanya dipertemukan DI SINI, di lapisan
 * `app` — pola yang sama dengan route Beranda dan dengan `logoutSlot` pada AppShell web.
 *
 * Penyegarnya pun dirakit di sini, dan itu bukan pilihan gaya melainkan keharusan arah
 * dependensi: yang menyegarkan SELURUH data lapangan hidup di `src/sync/field.ts`, dan
 * modul itu MENGIMPOR fitur. Kalau `features/trip` memanggilnya sendiri, fitur akan
 * menunjuk balik ke modul yang menunjuk kepadanya — siklus. Route ada di lapisan `app`,
 * yang memang boleh mengimpor keduanya.
 *
 * Isinya tetap tanpa LOGIKA: hanya pemanggilan hook dan penyusunan objek.
 */
import { useCargoShipments } from "@/src/features/cargo";
import { useOutletsWithReceivable } from "@/src/features/payment";
import { useStockTitips } from "@/src/features/titip";
import { useTopupRequests } from "@/src/features/topup";
import { TripScreen } from "@/src/features/trip";
import { useVanStock } from "@/src/features/van-stock";
import { useRouteOutlets } from "@/src/features/visits";
import { useFieldRefresh } from "@/src/sync/hooks";

export default function TripRoute() {
  const { outletIds } = useRouteOutlets();
  const { ringkasan: muatan } = useVanStock();
  const { tertunda: topupTertunda } = useTopupRequests();
  const { menunggu: cargoMenunggu } = useCargoShipments();
  const { bersisa: titipanBersisa } = useStockTitips();
  const { data: outletBerpiutang } = useOutletsWithReceivable();
  const penyegaran = useFieldRefresh();

  return (
    <TripScreen
      pekerjaan={{
        outletRute: outletIds.length,
        muatan,
        topupTertunda: topupTertunda.length,
        cargoMenunggu: cargoMenunggu.length,
        titipanBersisa: titipanBersisa.length,
        outletBerpiutang: outletBerpiutang.length,
      }}
      penyegaran={penyegaran}
    />
  );
}
