import { useCurrentTrip } from "@/src/features/trip";
import { NewOutletScreen } from "@/src/features/outlet";

/**
 * Route pendaftaran outlet baru dari lapangan (UC-S-05).
 *
 * Status trip DIRAKIT DI SINI lalu diserahkan sebagai prop: `features/*` dilarang saling
 * impor, dan trip yang sedang berjalan milik `features/trip`. Layarnya memakainya untuk dua
 * hal — mengatakan bila outletnya belum masuk rencana kunjungan mana pun, dan memutuskan
 * apakah sesudah menyimpan sales langsung dibawa ke hub kunjungan toko itu.
 *
 * Tidak digerbang `berjalan`: mendaftarkan outlet tak menuntut trip (`POST /outlets` memang
 * tak punya `tripId` wajib), dan kedai baru bisa ditemukan kapan saja.
 */
export default function OutletBaruRoute() {
  const { data: trip } = useCurrentTrip();
  return <NewOutletScreen tripBerjalan={trip?.status === "IN_PROGRESS"} />;
}
