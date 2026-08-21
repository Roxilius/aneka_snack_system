/**
 * TITIK RAKIT lintas-fitur (bukan route tipis, dan itu disengaja).
 *
 * Beranda memajang dua hal yang pemiliknya berbeda: angka dashboard (`features/dashboard`)
 * dan keadaan lapangan — muatan van (`van-stock`), cargo yang menunggu diambil (`cargo`),
 * top-up yang menunggu ditanggapi (`topup`), titipan yang masih di loket (`titip`).
 * `features/*` DILARANG saling impor, jadi semuanya dipertemukan DI SINI, di lapisan `app`
 * — pola yang sama dengan `logoutSlot` pada AppShell web dan dengan route Profil.
 *
 * Penyegarnya juga dirakit di sini, dan bukan sekadar demi kerapian: tarik-untuk-segarkan
 * harus memperbarui KEDUANYA sekaligus (kartu muatan van yang memajang isi kemarin di
 * sebelah angka baru adalah dua cerita dari saat berbeda tanpa satu pun tanda di layar),
 * dan orkestratornya di `src/sync/field.ts` MENGIMPOR fitur — jadi tak satu pun fitur
 * boleh memanggilnya sendiri tanpa melahirkan siklus.
 *
 * Aturan "produk hampir habis" TIDAK dihitung di sini: ia menilai muatan van, jadi ia
 * hidup satu tempat saja di `features/van-stock` (`useProdukHampirHabis`). Menyalinnya ke
 * route berarti dua tempat yang bisa menyimpang, dan kartu peringatan yang berselisih
 * dengan layar Muatan van membuat sales berhenti mempercayai keduanya.
 */
import { useCargoShipments } from "@/src/features/cargo";
import { DashboardScreen } from "@/src/features/dashboard";
import { useStockTitips } from "@/src/features/titip";
import { useTopupRequests } from "@/src/features/topup";
import { useProdukHampirHabis, useVanStock } from "@/src/features/van-stock";
import { refreshFieldData } from "@/src/sync/field";

export default function BerandaRoute() {
  const { produk, ringkasan, belumPernahTersinkron } = useVanStock();
  const hampirHabis = useProdukHampirHabis(produk);
  const { menunggu } = useCargoShipments();
  const { tertunda } = useTopupRequests();
  const { bersisa } = useStockTitips();

  return (
    <DashboardScreen
      lapangan={{
        van: ringkasan,
        vanBelumTersinkron: belumPernahTersinkron,
        hampirHabis,
        cargoMenunggu: menunggu.length,
        topupPending: tertunda.length,
        titipanBersisa: bersisa.length,
      }}
      onRefreshLapangan={refreshFieldData}
    />
  );
}
