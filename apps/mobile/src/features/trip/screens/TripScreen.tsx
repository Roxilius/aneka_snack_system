import { RefreshControl, View } from "react-native";
import { Link } from "expo-router";
import { formatDate, formatNumber } from "@anekasnack/format";
import type { TripStatus } from "@anekasnack/types";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import { useResponsive } from "@/src/shared/lib/responsive";
import { Banner } from "@/src/shared/ui/Banner";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { Kisi } from "@/src/shared/ui/Kisi";
import { ListRow } from "@/src/shared/ui/ListRow";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import type { Tone } from "@/src/shared/ui/tone";
import { useCurrentTrip } from "../hooks";

/**
 * Tab Trip — pintu masuk seluruh pekerjaan lapangan sales (§6, §12).
 *
 * Tiga aturan yang membentuk layar ini:
 *
 * 1. **Status trip disebutkan, dan aksi yang pasti ditolak server tidak ditawarkan.**
 *    Biaya, ambil cargo, dan titip semuanya menuntut `IN_PROGRESS` (`TripLookup
 *    .ensureInProgress`), jadi selama trip masih `PLANNED` keempat pintu itu ditutup dan
 *    layar MENJELASKAN sebabnya — menunggu gudang memuat van. Menawarkan tombol yang pasti
 *    gagal membuat sales mengira aplikasinya yang rusak.
 * 2. **"Rencana kunjungan" adalah pengecualian yang disengaja: ia tetap terbuka saat trip
 *    masih `PLANNED`.** Ia tidak mengirim apa pun ke server, jadi tidak ada yang bisa
 *    ditolak — dan justru sebelum berangkatlah susunan rute paling ingin dilihat. Aturan
 *    (1) menutup pintu yang PASTI GAGAL, bukan pintu yang kebetulan bertetangga dengannya.
 * 3. **Pekerjaan yang menunggu DIDATANGKAN**, bukan disembunyikan di balik ketukan (pola
 *    banner antrean `owner/outlets` di web). Cargo yang belum diambil dan titipan yang masih
 *    bersisa muncul sebagai angka di barisnya masing-masing.
 *
 * **Angka pada keenam baris datang sebagai PROP, bukan dari hook milik layar ini.** Muatan
 * van, cargo, top-up, titipan, dan susunan rute masing-masing milik fitur tersendiri, dan
 * `features/*` dilarang saling impor — jadi route `app/(app)/(tabs)/trip.tsx` yang
 * mempertemukannya, pola yang sama dengan tab Beranda. Penyegarnya pun demikian: yang
 * menyegarkan SELURUH data lapangan tinggal di `src/sync/field.ts`, dan modul itu
 * mengimpor fitur — jadi layar ini tidak boleh menunjuk balik ke sana.
 */

const LABEL_STATUS: Record<TripStatus, string> = {
  PLANNED: "Direncanakan",
  IN_PROGRESS: "Berjalan",
  CLOSED: "Selesai",
};

const TONE_STATUS: Record<TripStatus, Tone> = {
  PLANNED: "warning",
  IN_PROGRESS: "success",
  CLOSED: "netral",
};

/** Angka yang dirakit route dari fitur-fitur lain — lihat catatan di kepala berkas ini. */
export interface RingkasanPekerjaan {
  /** Cacah outlet pada rute trip ini (`features/visits`). */
  outletRute: number;
  /** Outlet yang masih punya tagihan beredar (`features/payment`). */
  outletBerpiutang: number;
  /** Muatan van siap jual (`features/van-stock`). */
  muatan: { skuLayakJual: number; pcsLayakJual: number };
  /** Top-up berstatus `PENDING` (`features/topup`). */
  topupTertunda: number;
  /** Cargo `IN_TRANSIT` yang belum diambil (`features/cargo`). */
  cargoMenunggu: number;
  /** Titipan yang masih bersisa di tempat orang (`features/titip`). */
  titipanBersisa: number;
}

export function TripScreen({
  pekerjaan,
  penyegaran,
}: {
  pekerjaan: RingkasanPekerjaan;
  penyegaran: PenyegaranLapangan;
}) {
  const { data: trip } = useCurrentTrip();
  const { refreshing, error, refresh } = penyegaran;
  /**
   * Daftar pekerjaan di bawah DIPINDAI, bukan dibaca baris demi baris — jadi ia berkolom
   * dua begitu lebar isinya memungkinkan (ponsel rebah, tablet). Variannya `daftar`, sama
   * dengan prop `lebar` pada `Screen` di bawah: keduanya menghitung kotak yang sama.
   */
  const { basisDaftar } = useResponsive("daftar");

  const berjalan = trip?.status === "IN_PROGRESS";
  /**
   * Baris trip yang datang dari `/sync/pull` berbentuk SEMPIT (§15.1: id, routeId,
   * outletsInRoute) — tanpa nama rute, status, maupun tanggal. Bentuk penuhnya menyusul
   * dari `GET /trips/current`. Selama itu belum tiba, mapper menjatuhkan status ke
   * `PLANNED` karena tipe `Trip.status` tidak mengenal "belum tahu" — dan layar yang
   * memajangnya sebagai "Direncanakan" berbohong dua kali: statusnya ditebak, dan keempat
   * aksi ditutup dengan alasan "menunggu muat van" yang belum tentu benar.
   */
  const belumLengkap = Boolean(trip) && !trip?.routeName && !trip?.plannedStartDate;

  return (
    <Screen
      withTabBar
      lebar="daftar"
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
          <Card>
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1 gap-1">
                <Text size="2xl" className="font-bold text-foreground">
                  {trip.routeName ?? (belumLengkap ? "Trip berjalan" : "Rute tanpa nama")}
                </Text>
                <Text size="sm" className="text-muted-foreground">
                  {belumLengkap
                    ? "Rincian trip belum tersalin ke perangkat ini."
                    : `Mulai ${trip.plannedStartDate ? formatDate(trip.plannedStartDate) : "—"}${
                        trip.plannedEndDate ? ` – ${formatDate(trip.plannedEndDate)}` : ""
                      }`}
                </Text>
              </View>
              {belumLengkap ? null : (
                <Chip label={LABEL_STATUS[trip.status]} tone={TONE_STATUS[trip.status]} />
              )}
            </View>
            {trip.notes ? (
              <Text size="sm" className="text-muted-foreground">
                {trip.notes}
              </Text>
            ) : null}
          </Card>

          {belumLengkap ? (
            <Banner
              tone="info"
              icon="download-cloud"
              title="Rincian trip sedang disalin"
              message="Yang sudah ada baru daftar outlet rutenya. Nama rute, status, dan tanggal menyusul dari server — tarik layar ini ke bawah bila belum berubah setelah ada jaringan."
            />
          ) : !berjalan ? (
            <Banner
              tone="warning"
              icon="clock"
              title="Menunggu muat van"
              message="Trip berpindah ke Berjalan sendirinya begitu gudang selesai memuat van. Pencatatan biaya, pengambilan cargo, dan penitipan terbuka setelah itu."
            />
          ) : null}

          <View className="gap-2">
            <SectionTitle judul="Pekerjaan lapangan" />
            <Kisi basis={basisDaftar}>
              <Aksi
                href="/trip/outlets"
                icon="map-pin"
                tone="info"
                label="Rencana kunjungan"
                keterangan={`${formatNumber(pekerjaan.outletRute)} outlet pada rute trip ini`}
              />
              {/* Pembayaran DI LUAR kunjungan (§8.5, J12) — menyapu piutang lama tanpa
                  singgah resmi. Yang di DALAM kunjungan punya tempatnya sendiri sebagai
                  langkah 5 rantai kunjungan; keduanya memanggil usecase yang sama.

                  Badge-nya mencacah OUTLET, bukan tagihan: yang diputuskan sales saat
                  membuka menu ini adalah "ke siapa saya harus menagih", dan jumlah lembar
                  tagihannya baru berarti sesudah outletnya dipilih. */}
              {/* Outlet baru TIDAK dimatikan saat trip masih `PLANNED`, aturan yang sama
                  dengan Rencana kunjungan: `POST /outlets` tak menuntut trip, dan kedai yang
                  belum terdaftar bisa ditemukan kapan saja. Yang berbeda saat trip belum
                  berjalan hanya satu — outletnya belum menempel ke rencana kunjungan mana
                  pun, dan layarnya yang mengatakan itu. */}
              <Aksi
                href="/trip/outlet-baru"
                icon="home"
                tone="info"
                label="Outlet baru"
                keterangan="Daftarkan kedai yang belum ada di sistem"
              />
              <Aksi
                href="/trip/payments"
                icon="credit-card"
                label="Pembayaran"
                keterangan="Terima uang dari outlet yang masih menunggak"
                nonaktif={!berjalan}
                badge={pekerjaan.outletBerpiutang}
              />
              {/* Muatan van TIDAK dimatikan saat trip masih `PLANNED`, aturan yang sama
                  dengan Rencana kunjungan: ia hanya MEMBACA saldo, tak ada yang bisa
                  ditolak server. Vannya memang masih kosong sebelum gudang memuat, dan
                  layarnya mengatakan itu — jauh lebih berguna daripada baris mati yang
                  terbaca seperti aplikasi yang rusak. */}
              <Aksi
                href="/trip/van-stock"
                icon="package"
                tone="success"
                label="Muatan van"
                keterangan={`${formatNumber(pekerjaan.muatan.skuLayakJual)} jenis · ${formatNumber(pekerjaan.muatan.pcsLayakJual)} pcs siap dijual`}
              />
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
                badge={pekerjaan.topupTertunda}
              />
              <Aksi
                href="/trip/cargo"
                icon="truck"
                label="Ambil cargo"
                keterangan="Terima kiriman di loket ekspedisi"
                nonaktif={!berjalan}
                badge={pekerjaan.cargoMenunggu}
              />
              <Aksi
                href="/trip/titip"
                icon="archive"
                label="Titipan"
                keterangan="Titipkan sisa muatan & ambil kembali"
                nonaktif={!berjalan}
                badge={pekerjaan.titipanBersisa}
              />
            </Kisi>
          </View>
        </>
      )}
    </Screen>
  );
}

function Aksi({
  href,
  icon,
  tone = "primary",
  label,
  keterangan,
  nonaktif,
  badge = 0,
}: {
  href: string;
  icon: React.ComponentProps<typeof ListRow>["icon"];
  tone?: Tone;
  label: string;
  keterangan: string;
  nonaktif?: boolean;
  badge?: number;
}) {
  const isi = (
    <ListRow
      icon={icon}
      tone={tone}
      label={label}
      keterangan={keterangan}
      badge={badge}
      chevron
      nonaktif={nonaktif}
      // Sel kisi setinggi baris terpanjangnya; tanpa ini kartu yang keterangannya satu
      // baris berhenti di tengah sel dan meninggalkan tangga di antara dua kolom.
      className="flex-1"
    />
  );

  // Nonaktif = benar-benar tak bisa diketuk, bukan sekadar diredupkan. Tautan yang tampak
  // mati tapi tetap membuka layar kosong lebih membingungkan daripada tak bisa diketuk.
  //
  // `width: 100%` diberikan lewat `style`: pembungkus `Link` adalah `Text`, dan di dalam
  // sel kisi selebar setengah layar ia menyusut ke lebar isinya kalau tidak diminta
  // memenuhi selnya — kartu jadi lebih sempit daripada kotak yang disediakan untuknya.
  return nonaktif ? (
    isi
  ) : (
    <Link href={href as never} style={{ width: "100%" }}>
      {isi}
    </Link>
  );
}
