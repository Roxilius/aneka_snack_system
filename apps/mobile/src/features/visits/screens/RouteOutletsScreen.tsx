import { RefreshControl, View } from "react-native";
import { router } from "expo-router";
import { formatNumber } from "@anekasnack/format";
import type { Outlet, UUID } from "@anekasnack/types";
import { useCurrentPosition } from "@/src/shared/hooks/use-current-position";
import type { PenyegaranLapangan } from "@/src/shared/lib/field-refresh";
import type { TitikKoordinat } from "@/src/shared/lib/geo";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { SectionTitle } from "@/src/shared/ui/Card";
import { Kisi } from "@/src/shared/ui/Kisi";
import { useResponsive } from "@/src/shared/lib/responsive";
import { EmptyState } from "@/src/shared/ui/EmptyState";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import { RouteOutletRow } from "../components/RouteOutletRow";
import { useCurrentTrip, useOutletVisits, useRouteOutlets } from "../hooks";
import type { VisitStatus } from "../visit-status";

/**
 * Rencana kunjungan — susunan outlet pada rute trip yang sedang berjalan.
 *
 * Lima aturan yang membentuk layar ini:
 *
 * 1. **Kunjungan sudah bisa DIBACA, meski belum bisa DICATAT.** Penandanya datang dari
 *    `GET /activities?tripId=` (§7.5) — endpoint yang sudah ada dan berizin `activity:read`
 *    yang memang dipegang sales. Yang belum ada hanyalah sisi TULIS-nya (`POST /activities`
 *    dan `/checkout`, TECH_DEBT T-2). Keterangan di layar ini pernah berbunyi "tidak ada
 *    tanda sudah/belum dikunjungi di sini"; itu tidak lagi benar, dan membiarkannya
 *    membuat sales tidak mempercayai tanda yang justru sudah tepat.
 * 2. **Penandanya dihitung dengan cara yang SAMA dengan Beranda** (`visit-status.ts`).
 *    "Outlet dikunjungi" di kartu Beranda dan tanda hijau di sini menjawab pertanyaan yang
 *    sama; dua cara menghitung berarti dua angka yang berselisih tanpa ada yang tampak salah.
 * 3. **Jarak adalah keterangan tambahan, bukan syarat.** Izin lokasi yang ditolak atau
 *    belum diberikan TIDAK mematikan layar ini — daftar tetap lengkap, hanya tanpa jarak,
 *    dan layar MENGATAKAN sebabnya. Outlet tanpa koordinat menyebut "koordinat belum
 *    diisi"; di database sekarang mayoritas outlet memang begitu.
 * 4. **Urutannya urutan SERVER.** `outletsInRoute` sudah dalam `sequenceOrder`; nomor di
 *    tiap baris hanyalah posisi dalam daftar itu. Mengurutkan ulang menurut jarak akan
 *    memajang rencana yang tak pernah dibuat siapa pun — dan justru rute itulah yang
 *    disepakati dengan kantor.
 * 5. **Tiga kekosongan yang berbeda dibedakan.** "Belum ada trip", "trip ada tetapi rutenya
 *    kosong", dan "outletnya belum pernah tersalin ke perangkat" hanya terlihat sama dari
 *    jauh: yang ketiga bisa diperbaiki sales sendiri lewat tab Sinkron, dua yang pertama
 *    tidak.
 *
 * Tarik-untuk-segarkan menyegarkan SELURUH data lapangan, bukan hanya catatan kunjungan —
 * dan orkestratornya (`src/sync/field.ts`) mengimpor fitur, jadi layar ini tidak boleh
 * menunjuk balik ke sana. Ia menerimanya sebagai PROP dari route `app/(app)/trip/
 * outlets.tsx`, pola yang sama dengan tab Beranda dan tab Trip.
 */

/**
 * Pintu masuk penjualan WALK-IN (26 Agu 2026) — tombol LENGKET di dasar layar ini.
 *
 * <b>Kenapa di sini, bukan di tab Trip bersama menu lapangan lain</b> (keputusan pemilik
 * proyek). Pembeli perorangan mendatangi van yang sedang berhenti di sebuah rute, dan yang
 * dibuka sales saat itu adalah daftar outlet — bukan papan menu. Menaruhnya di tab Trip
 * menuntut dua ketukan mundur di tengah transaksi yang berlangsung satu menit.
 *
 * <b>Mati saat trip belum `IN_PROGRESS`, dan sebabnya DIKATAKAN.</b> Slip yang lahir sebelum
 * van dimuat pasti ditolak server (`TRIP_NOT_ACTIVE`), dan aksi yang pasti gagal tidak
 * ditawarkan — aturan yang sama dengan keempat pintu di tab Trip.
 */
function TombolWalkIn({ berjalan }: { berjalan: boolean }) {
  return (
    <>
      {berjalan ? null : (
        <Text size="xs" className="text-hint">
          Penjualan di van terbuka setelah gudang selesai memuat van.
        </Text>
      )}
      <Button
        label="Jual ke pembeli di van"
        iconLeft="shopping-bag"
        variant="outline"
        disabled={!berjalan}
        onPress={() => router.push("/trip/walk-in")}
      />
    </>
  );
}

export function RouteOutletsScreen({ penyegaran }: { penyegaran: PenyegaranLapangan }) {
  const { data: trip } = useCurrentTrip();
  const { outletIds, outlets, hilang, cacheKosong } = useRouteOutlets();
  const { status, dikunjungi, tutup, belumAdaData } = useOutletVisits();
  const { koordinat, izin, memuat: memuatPosisi, minta } = useCurrentPosition();
  const { refreshing, error, refresh } = penyegaran;

  /** Outlet yang lembar aksinya sedang terbuka; `null` = tertutup. */

  return (
    // `lebar="daftar"`: isinya berkolom, jadi yang melebar adalah kolomnya — bukan panjang
    // baris teks yang justru melelahkan dibaca di atas 768 px.
    <Screen
      lebar="daftar"
      /*
        Tombol walk-in hanya muncul bila ADA tripnya. Tanpa trip tak ada van yang bisa
        dijualkan isinya, dan tombol yang berdiri di atas banner "Belum ada trip" menawarkan
        pekerjaan yang layar itu sendiri baru saja nyatakan tak mungkin.
      */
      aksi={trip ? <TombolWalkIn berjalan={trip.status === "IN_PROGRESS"} /> : undefined}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      {error ? <Banner tone="warning" message={error} /> : null}

      {!trip ? (
        <Banner
          tone="info"
          title="Belum ada trip"
          message="Anda belum dijadwalkan menjalani trip, jadi belum ada rute yang bisa direncanakan. Tarik layar ini ke bawah untuk menyegarkan."
        />
      ) : (
        <>

          {belumAdaData ? (
            <Banner
              tone="warning"
              icon="download-cloud"
              message="Catatan kunjungan trip ini belum pernah tertarik ke perangkat ini, jadi semua baris tampak “Belum dikunjungi”. Tarik layar ini ke bawah selagi ada jaringan sebelum memakainya sebagai pegangan."
            />
          ) : null}

          <IzinLokasi izin={izin} memuat={memuatPosisi} onMinta={() => void minta()} />

          <View className="gap-2">
            {/* Nama rute TIDAK dipakai sebagai `judul`: kepala bagian dirender huruf besar
                semua, dan itu bentuk yang boleh untuk label tetap ("SUSUNAN RUTE") tetapi
                bukan untuk DATA — "Rute Bireuen–Lhokseumawe" bukan nama yang ditulis
                pemiliknya begitu. */}
            <SectionTitle
              judul="Susunan rute"
              keterangan={`${trip.routeName ?? "Rute tanpa nama"} · ${formatNumber(outletIds.length)} outlet, urut sesuai susunan dari server · ${formatNumber(dikunjungi)} sudah dikunjungi${tutup > 0 ? `, ${formatNumber(tutup)} tutup` : ""}`}
            />
            <Isi
              outletIds={outletIds}
              outlets={outlets}
              hilang={hilang}
              cacheKosong={cacheKosong}
              status={status}
              posisi={koordinat}
            />
          </View>
        </>
      )}
    </Screen>
  );
}

/**
 * Keadaan izin lokasi — dikatakan, bukan didiamkan.
 *
 * Yang sudah diizinkan tidak memunculkan apa pun: baris-barisnya sudah menyebut jarak, dan
 * banner "lokasi aktif" hanya menumpuk kalimat di atas daftar yang justru ingin dilihat.
 * Yang DITOLAK juga tidak menawarkan tombol minta-ulang — di Android penolakan kedua
 * membuat dialognya tidak muncul lagi sama sekali, dan tombol yang ditekan tanpa reaksi
 * apa pun terbaca sebagai aplikasi yang rusak.
 */
function IzinLokasi({
  izin,
  memuat,
  onMinta,
}: {
  izin: "diizinkan" | "belum-ditanya" | "ditolak" | "mati" | null;
  memuat: boolean;
  onMinta: () => void;
}) {
  if (izin === null || izin === "diizinkan") return null;

  if (izin === "belum-ditanya") {
    return (
      <View className="gap-2">
        <Banner
          tone="info"
          icon="map-pin"
          message="Beri izin lokasi untuk melihat jarak dari posisi Anda ke tiap outlet. Tanpa itu daftarnya tetap lengkap — hanya jaraknya yang tidak ditampilkan."
        />
        <Button
          label="Izinkan lokasi"
          iconLeft="map-pin"
          variant="outline"
          size="sm"
          loading={memuat}
          onPress={onMinta}
        />
      </View>
    );
  }

  return (
    <Banner
      tone="info"
      icon="map-pin"
      message={
        izin === "ditolak"
          ? "Izin lokasi belum diberikan, jadi jarak ke outlet tidak ditampilkan. Anda bisa mengubahnya di setelan aplikasi pada ponsel; sisanya tetap bekerja seperti biasa."
          : "Layanan lokasi ponsel sedang mati, jadi jarak ke outlet tidak ditampilkan. Nyalakan GPS lalu tarik layar ini ke bawah."
      }
    />
  );
}

/**
 * Ketiga kekosongan dipisah di sini alih-alih di badan layar supaya urutan pemeriksaannya
 * terbaca sekaligus: rute kosong lebih dulu, baru cache kosong. Terbalik, perangkat yang
 * belum pernah sinkron akan dilaporkan sebagai rute tanpa outlet.
 */
function Isi({
  outletIds,
  outlets,
  hilang,
  cacheKosong,
  status,
  posisi,
}: {
  outletIds: string[];
  outlets: Outlet[];
  hilang: number;
  cacheKosong: boolean;
  status: Map<UUID, VisitStatus>;
  posisi: TitikKoordinat | null;
}) {
  // Kolomnya dihitung di sini, bukan dioper dari layar: `Isi` yang memilikinya, dan nilai
  // yang dioper lewat dua lapis hanya menambah tempat yang bisa tertinggal saat berubah.
  const { basisDaftar } = useResponsive("daftar");

  if (outletIds.length === 0) {
    return (
      <EmptyState
        icon="map"
        pesan="Rute trip ini belum punya satu pun outlet. Susunan kunjungan ditetapkan owner di rutenya, jadi tidak ada yang bisa ditambahkan dari sini — hubungi kantor bila rutenya seharusnya sudah terisi."
      />
    );
  }

  if (outlets.length === 0) {
    /**
     * Dua sebab yang berbeda, dan `cacheKosong` satu-satunya yang bisa membedakannya:
     * perangkat yang belum pernah menyinkron sama sekali, versus perangkat yang punya
     * outlet lain tetapi tak satu pun milik rute ini. Yang pertama diperbaiki sales
     * sendiri; yang kedua berarti penugasan rutenya belum sampai, dan menyuruh sinkron
     * berulang-ulang untuk itu hanya membuang waktu di pinggir jalan.
     */
    return (
      <EmptyState
        icon="download-cloud"
        tone="warning"
        pesan={
          cacheKosong
            ? `Rute ini berisi ${formatNumber(outletIds.length)} outlet, tetapi perangkat ini belum pernah menarik data outlet. Buka tab Sinkron dan tekan Sinkron sekarang selagi ada jaringan.`
            : `Rute ini berisi ${formatNumber(outletIds.length)} outlet, tetapi tak satu pun di antaranya ada di perangkat ini — outlet rute ini tampaknya belum di-assign ke Anda. Coba sinkronkan sekali lagi; bila tetap kosong, hubungi kantor.`
        }
      />
    );
  }

  return (
    <>
      {hilang > 0 ? (
        <Banner
          tone="warning"
          icon="download-cloud"
          message={`${formatNumber(hilang)} outlet pada rute ini belum tersalin ke perangkat, jadi barisnya belum bisa ditampilkan. Sinkronkan lewat tab Sinkron selagi ada jaringan.`}
        />
      ) : null}

      {/* Daftar ini DIPINDAI ("outlet mana lagi?"), jadi ia berkolom dua begitu lebarnya
          cukup. Tiap outlet berdiri sebagai kartu sendiri — bukan baris bersekat garis —
          sebab sekat horizontal kehilangan artinya begitu ada dua kolom bersebelahan. */}
      <Kisi basis={basisDaftar}>
        {outlets.map((outlet, i) => (
          <RouteOutletRow
            key={outlet.id}
            outlet={outlet}
            urutan={i + 1}
            penanda={status.get(outlet.id) ?? "BELUM"}
            posisi={posisi}
          />
        ))}
      </Kisi>
    </>
  );
}
