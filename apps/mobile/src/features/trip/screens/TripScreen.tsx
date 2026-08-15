import { RefreshControl, ScrollView, Text, View } from "react-native";
import { Link } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { formatDate } from "@anekasnack/format";
import type { TripStatus } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import {
  useCargoShipments,
  useCurrentTrip,
  useStockTitips,
  useTopupRequests,
  useTripRefresh,
} from "../hooks";

/**
 * Tab Trip — pintu masuk seluruh pekerjaan lapangan sales (§6, §12).
 *
 * Dua aturan yang membentuk layar ini:
 *
 * 1. **Status trip disebutkan, dan aksi yang pasti ditolak server tidak ditawarkan.**
 *    Biaya, ambil cargo, dan titip semuanya menuntut `IN_PROGRESS` (`TripLookup
 *    .ensureInProgress`), jadi selama trip masih `PLANNED` keempat pintu itu ditutup dan
 *    layar MENJELASKAN sebabnya — menunggu gudang memuat van. Menawarkan tombol yang pasti
 *    gagal membuat sales mengira aplikasinya yang rusak.
 * 2. **Pekerjaan yang menunggu DIDATANGKAN**, bukan disembunyikan di balik ketukan (pola
 *    banner antrean `owner/outlets` di web). Cargo yang belum diambil dan titipan yang masih
 *    bersisa muncul sebagai angka di barisnya masing-masing.
 */

const LABEL_STATUS: Record<TripStatus, string> = {
  PLANNED: "Direncanakan",
  IN_PROGRESS: "Berjalan",
  CLOSED: "Selesai",
};

const TONE_STATUS: Record<TripStatus, string> = {
  PLANNED: "bg-warning-soft text-warning-strong",
  IN_PROGRESS: "bg-success-soft text-success-strong",
  CLOSED: "bg-muted text-muted-foreground",
};

export function TripScreen() {
  const { data: trip } = useCurrentTrip();
  const { menunggu } = useCargoShipments();
  const { bersisa } = useStockTitips();
  const { data: topups } = useTopupRequests();
  const { refreshing, error, refresh } = useTripRefresh();

  const berjalan = trip?.status === "IN_PROGRESS";
  const topupTertunda = topups.filter((t) => t.status === "PENDING").length;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-4 p-4"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {error ? <Banner tone="warning" message={error} /> : null}

      {!trip ? (
        /* Antar-trip adalah keadaan NORMAL, bukan kesalahan — layar mengatakannya begitu. */
        <Banner
          tone="info"
          title="Belum ada trip"
          message="Anda belum dijadwalkan menjalani trip. Tarik layar ini ke bawah untuk menyegarkan."
        />
      ) : (
        <>
          <View className="gap-2 rounded-lg border border-border bg-card p-4">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1">
                <Text className="font-semibold text-foreground text-xl">
                  {trip.routeName ?? "Rute tanpa nama"}
                </Text>
                <Text className="mt-0.5 text-muted-foreground text-sm">
                  Mulai {trip.plannedStartDate ? formatDate(trip.plannedStartDate) : "—"}
                  {trip.plannedEndDate ? ` – ${formatDate(trip.plannedEndDate)}` : ""}
                </Text>
              </View>
              <Text
                className={`rounded-sm px-2.5 py-1 font-semibold text-xs ${TONE_STATUS[trip.status]}`}
              >
                {LABEL_STATUS[trip.status]}
              </Text>
            </View>
            {trip.notes ? (
              <Text className="text-muted-foreground text-sm">{trip.notes}</Text>
            ) : null}
          </View>

          {!berjalan ? (
            <Banner
              tone="warning"
              icon="clock"
              title="Menunggu muat van"
              message="Trip berpindah ke Berjalan sendirinya begitu gudang selesai memuat van. Pencatatan biaya, pengambilan cargo, dan penitipan terbuka setelah itu."
            />
          ) : null}

          <View className="gap-2">
            <Aksi
              href="/trip/expenses"
              icon="credit-card"
              label="Biaya trip"
              keterangan="Catat bensin, makan, tol, penginapan"
              nonaktif={!berjalan}
            />
            <Aksi
              href="/trip/topup"
              icon="package"
              label="Ajukan top-up"
              keterangan="Minta tambahan stok ke gudang"
              nonaktif={!berjalan}
              badge={topupTertunda}
            />
            <Aksi
              href="/trip/cargo"
              icon="truck"
              label="Ambil cargo"
              keterangan="Terima kiriman di loket ekspedisi"
              nonaktif={!berjalan}
              badge={menunggu.length}
            />
            <Aksi
              href="/trip/titip"
              icon="archive"
              label="Titipan"
              keterangan="Titipkan sisa muatan & ambil kembali"
              nonaktif={!berjalan}
              badge={bersisa.length}
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}

/**
 * `badge` menampilkan pekerjaan yang MENUNGGU. Nol disembunyikan alih-alih ditulis "0":
 * angka nol yang terpajang menarik mata ke tempat yang tidak butuh perhatian.
 */
function Aksi({
  href,
  icon,
  label,
  keterangan,
  nonaktif,
  badge = 0,
}: {
  href: string;
  icon: keyof typeof Feather.glyphMap;
  label: string;
  keterangan: string;
  nonaktif?: boolean;
  badge?: number;
}) {
  const isi = (
    <View
      className={`flex-row items-center gap-3.5 rounded-lg border border-border bg-card p-4 ${
        nonaktif ? "opacity-50" : ""
      }`}
    >
      <Feather name={icon} size={22} className="text-primary" />
      <View className="flex-1">
        <Text className="font-semibold text-base text-foreground">{label}</Text>
        <Text className="mt-0.5 text-muted-foreground text-xs">{keterangan}</Text>
      </View>
      {badge > 0 ? (
        <Text className="rounded-full bg-primary px-2.5 py-1 font-semibold text-primary-foreground text-xs">
          {badge}
        </Text>
      ) : null}
      {!nonaktif ? <Feather name="chevron-right" size={20} className="text-decor" /> : null}
    </View>
  );

  // Nonaktif = benar-benar tak bisa diketuk, bukan sekadar diredupkan. Tautan yang tampak
  // mati tapi tetap membuka layar kosong lebih membingungkan daripada tak bisa diketuk.
  return nonaktif ? isi : <Link href={href as never}>{isi}</Link>;
}
