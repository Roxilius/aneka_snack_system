import { RefreshControl, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { formatCurrency, formatNumber, formatTime } from "@anekasnack/format";
import type { SalesDashboard, TripStatus } from "@anekasnack/types";
import { useResponsive } from "@/src/shared/lib/responsive";
import { Banner } from "@/src/shared/ui/Banner";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Kisi } from "@/src/shared/ui/Kisi";
import { Screen } from "@/src/shared/ui/Screen";
import { Text, type TextSize } from "@/src/shared/ui/Text";
import type { Tone } from "@/src/shared/ui/tone";
import { useSalesDashboard, usePendingOutboxCount } from "../hooks";

/**
 * Tab Beranda — dashboard sales (UC-S-04, §14.3). Layar PERTAMA aplikasi lapangan.
 *
 * Lima aturan yang membentuknya:
 *
 * 1. **Ia POTRET TRIP YANG SEDANG DIJALANI, bukan laporan periode.** Pemilih periode
 *    dicabut 19 Agu 2026 bersama `?period=`: seluruh angkanya berlingkup trip, dan pemilih
 *    di atasnya membuat layar terbaca sebagai laporan. Yang tersisa berbeda lingkup hanya
 *    dua, dan keduanya MENGATAKAN lingkupnya sendiri — piutang (saldo lintas trip) dan
 *    kunjungan hari ini.
 * 2. **Hanya ada SATU pecahan di layar ini**, yaitu kunjungan `outletsVisited` /
 *    `routeOutletCount` — keduanya berlingkup trip. Angka harian ditulis sebagai angka
 *    POLOS tanpa penyebut: "3 dari 30" yang pembilangnya harian terbaca sebagai capaian
 *    se-trip, dan sales yang sudah mendatangi 15 outlet akan membaca dirinya baru 3.
 * 3. **Kekosongan menjelaskan SEBABNYA.** Tanpa trip berjalan (Exception E1) layar berkata
 *    trip belum dimulai alih-alih memajang deretan nol; selama sisi tulis penjualan belum
 *    ada (TECH_DEBT T-2) layar berkata begitu, dan keterangan itu hilang SENDIRI begitu
 *    salah satu angkanya terisi (pola kartu KPI `owner/trips` di web).
 * 4. **Data lama tetap tampil saat sinyal hilang, dengan pengakuan** (Alt Flow A):
 *    "Data per <jam> · belum tersinkron". Layar yang diam-diam memajang angka kemarin lebih
 *    berbahaya daripada layar kosong — itu angka yang dipakai sales menghitung setorannya.
 * 5. **Keadaan lapangan datang sebagai PROP, angka dashboard dari endpoint.** Muatan van,
 *    cargo, top-up, dan titipan masing-masing milik fitur tersendiri (`van-stock`, `cargo`,
 *    `topup`, `titip`); `features/*` dilarang saling impor, jadi route
 *    `app/(app)/(tabs)/index.tsx` yang mempertemukannya. Penyegarnya pun keduanya sekaligus
 *    — kartu van yang memajang isi kemarin di sebelah angka baru adalah dua cerita dari
 *    waktu berbeda tanpa satu pun tanda di layar.
 */

export interface RingkasanLapangan {
  van: { skuLayakJual: number; pcsLayakJual: number; pcsGood: number; pcsObbf: number; pcsSpoiled: number };
  vanBelumTersinkron: boolean;
  hampirHabis: number;
  cargoMenunggu: number;
  topupPending: number;
  titipanBersisa: number;
}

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

export function DashboardScreen({
  lapangan,
  onRefreshLapangan,
}: {
  lapangan: RingkasanLapangan;
  onRefreshLapangan: () => Promise<void>;
}) {
  const { data, fetchedAt, refreshing, error, refresh } = useSalesDashboard();
  const antre = usePendingOutboxCount();

  /**
   * Ambang lebar tidak lagi dihitung di sini. Ia hidup di `shared/lib/responsive.ts`
   * bersama batas lebar yang dipakai `Screen`, sebab keduanya menghitung KOTAK YANG SAMA —
   * dan konstanta kembar di dua berkas selalu berakhir berselisih begitu salah satunya
   * diubah. Variannya `baca` karena `Screen` di bawah juga `baca` (bakunya).
   */
  const { kolomKpi, basisKpi, basisDaftar } = useResponsive("baca");

  /**
   * Angka mengecil satu tingkat pada kisi dua kolom. Di layar 320 px satu sel hanya selebar
   * ~90 px, dan "Rp 12.345.678" pada ukuran `xl` di sana membungkus jadi empat baris — jauh
   * lebih sulit dibaca daripada versi yang sedikit lebih kecil. Memotongnya BUKAN pilihan:
   * angka rupiah yang terpangkas adalah angka yang salah.
   */
  const ukuranNilai: TextSize = kolomKpi === 2 ? "lg" : "xl";

  const trip = data?.activeTrip ?? null;

  /**
   * Satu tarikan menyegarkan KEDUA sumber. `allSettled`, bukan `all`: kegagalan salah
   * satunya tidak boleh membatalkan yang lain — dan keduanya sudah menangani galatnya
   * sendiri (dashboard jadi pesan, data lapangan tetap memakai cache).
   */
  const segarkan = async () => {
    await Promise.allSettled([refresh(), onRefreshLapangan()]);
  };

  return (
    <Screen
      withTabBar
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void segarkan()} />}
    >
      <PenandaKesegaran error={error} fetchedAt={fetchedAt} />

      {!data ? (
        <Text size="sm" className="px-1 text-muted-foreground">
          {refreshing ? "Memuat…" : "Belum ada data. Tarik layar ini ke bawah untuk menyegarkan."}
        </Text>
      ) : (
        <>
          {trip ? <KartuTrip trip={trip} /> : <BannerTanpaTrip />}

          <KeteranganT2 data={data} aktif={Boolean(trip)} />

          {trip ? (
            <>
              <BagianUang data={data} basis={basisKpi} ukuranNilai={ukuranNilai} />
              <BagianKunjungan data={data} basis={basisKpi} ukuranNilai={ukuranNilai} />
            </>
          ) : null}

          <BagianTagihan data={data} basis={basisKpi} ukuranNilai={ukuranNilai} />
        </>
      )}

      <BagianMuatanVan lapangan={lapangan} adaTrip={Boolean(trip)} />
      <BagianPekerjaanMenunggu lapangan={lapangan} basis={basisDaftar} />
      <BarisAntrean jumlah={antre} />
    </Screen>
  );
}

/**
 * Alt Flow A: cache tampil, penyegaran terakhir gagal → layar MENGAKU tidak yakin.
 *
 * Dua keadaan berbeda, sengaja tidak digabung: bila belum pernah ada cache, menyebut jam
 * akan mengarang kesegaran yang tak pernah ada. `fetchedAt` waktu PERANGKAT (bukan waktu
 * dokumen), jadi ditampilkan WIB tanpa label.
 */
function PenandaKesegaran({ error, fetchedAt }: { error: string | null; fetchedAt: string | null }) {
  if (!error) return null;
  return fetchedAt ? (
    <Banner
      tone="warning"
      icon="wifi-off"
      message={`Data per ${formatTime(fetchedAt)} · belum tersinkron. ${error}`}
    />
  ) : (
    <Banner tone="warning" icon="wifi-off" message={error} />
  );
}

function KartuTrip({ trip }: { trip: NonNullable<SalesDashboard["activeTrip"]> }) {
  /**
   * `currentDay === 0` BUKAN data hilang dan bukan "hari ke-1": hari ini masih sebelum
   * tanggal berangkat. `totalDays === null` berarti trip memang tanpa rencana selesai —
   * "Hari ke-3 dari 0" adalah kalimat yang mustahil, sedangkan "Hari ke-3" tanpa penyebut
   * adalah kenyataannya. Jangan mengarang totalnya.
   */
  const hari =
    trip.currentDay === 0
      ? "Belum berangkat · menunggu muat van"
      : trip.totalDays !== null
        ? `Hari ke-${trip.currentDay} dari ${trip.totalDays}`
        : `Hari ke-${trip.currentDay}`;

  return (
    <Card className="flex-row items-start justify-between gap-3">
      <View className="flex-1 gap-1">
        <Text size="2xl" className="font-bold text-foreground">
          {trip.routeName}
        </Text>
        <Text size="sm" className="text-muted-foreground">
          {hari}
        </Text>
      </View>
      <Chip label={LABEL_STATUS[trip.status]} tone={TONE_STATUS[trip.status]} />
    </Card>
  );
}

/** Exception E1 — keadaan SAH, bukan gagal muat, dan layar mengatakannya begitu. */
function BannerTanpaTrip() {
  return (
    <Banner
      tone="info"
      title="Belum ada trip berjalan"
      message="Anda sedang tidak menjalani trip, jadi angka penjualan, penagihan, biaya, dan kunjungan belum ada isinya. Piutang tetap ditampilkan karena ia saldo — tidak ikut berhenti saat trip selesai."
    />
  );
}

/**
 * TECH_DEBT T-2. Muncul hanya selama KETIGANYA kosong, dan hilang SENDIRI begitu salah
 * satu terisi — keterangan yang menetap setelah datanya masuk berubah menjadi kebohongan
 * yang tak ada yang menghapusnya.
 */
function KeteranganT2({ data, aktif }: { data: SalesDashboard; aktif: boolean }) {
  const kosong = data.totalSales === 0 && data.totalCollected === 0 && data.newDebt === 0;
  if (!aktif || !kosong) return null;
  return (
    <Banner
      tone="info"
      icon="info"
      title="Penjualan belum tercatat"
      message="Pencatatan penjualan lewat aplikasi ini belum tersedia, jadi penjualan, penagihan, dan utang baru masih kosong — bukan berarti trip ini tidak menjual. Keterangan ini hilang sendiri begitu salah satu angkanya terisi."
    />
  );
}

/**
 * Uang yang bergerak SEPANJANG TRIP INI.
 *
 * `cashOnHand` berdiri sendiri di sebelah `totalCollected`, dan catatannya menyebut bahwa
 * ia BAGIAN dari penagihan — bukan tambahan. Transfer tidak pernah singgah di tangan
 * sales, jadi yang harus disetor saat tutup trip hanya angka tunai ini; dua angka
 * bersebelahan yang saling memuat akan dijumlahkan pembacanya bila tidak dikatakan.
 */
function BagianUang({
  data,
  basis,
  ukuranNilai,
}: {
  data: SalesDashboard;
  basis: string;
  ukuranNilai: TextSize;
}) {
  return (
    <View className="gap-2">
      <SectionTitle judul="Uang trip ini" />
      <Kisi basis={basis}>
        {/* Ikon menggambarkan PERISTIWANYA, bukan mata uangnya — `dollar-sign` dilarang di
            aplikasi ini (alasan lengkapnya di `shared/ui/IconBadge`). */}
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="trending-up"
          tone="primary"
          label="Penjualan"
          nilai={formatCurrency(data.totalSales)}
          catatan="Barang keluar ke outlet"
        />
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="inbox"
          tone="success"
          label="Penagihan"
          nilai={formatCurrency(data.totalCollected)}
          catatan="Tunai + transfer"
        />
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="briefcase"
          tone="warning"
          label="Kas di tangan"
          nilai={formatCurrency(data.cashOnHand)}
          catatan="Bagian tunai, disetor saat tutup trip"
        />
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="credit-card"
          tone="info"
          label="Biaya"
          nilai={formatCurrency(data.totalExpense)}
        />
      </Kisi>
    </View>
  );
}

/** Dua angka yang saling memuat — labelnya yang menjaga agar tidak dijumlahkan. */
function BagianTagihan({
  data,
  basis,
  ukuranNilai,
}: {
  data: SalesDashboard;
  basis: string;
  ukuranNilai: TextSize;
}) {
  return (
    <View className="gap-2">
      <SectionTitle judul="Tagihan" />
      <Kisi basis={basis}>
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="file-text"
          tone="danger"
          label="Piutang outlet saya"
          nilai={formatCurrency(data.outstandingReceivablesOutlets)}
          catatan="Saldo lintas trip, bukan angka trip ini"
        />
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="file-plus"
          tone="warning"
          label="Utang baru trip ini"
          nilai={formatCurrency(data.newDebt)}
          catatan="Sudah termasuk di angka sebelah"
        />
      </Kisi>
    </View>
  );
}

/**
 * SATU pecahan, dan hanya satu. Angka harian ditulis polos tanpa penyebut — lihat aturan 2
 * di kepala berkas ini untuk sebabnya.
 */
function BagianKunjungan({
  data,
  basis,
  ukuranNilai,
}: {
  data: SalesDashboard;
  basis: string;
  ukuranNilai: TextSize;
}) {
  return (
    <View className="gap-2">
      <SectionTitle judul="Kunjungan" />
      <Kisi basis={basis}>
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="check-circle"
          tone="success"
          label="Outlet rute didatangi"
          nilai={`${formatNumber(data.outletsVisited)}/${formatNumber(data.routeOutletCount)}`}
          catatan={`${formatNumber(data.outletsVisitedToday)} hari ini`}
        />
        {/* Kartu yang MENUJU ke suatu tempat: "siapa lagi?" dijawab rencana kunjungan.
            Jalurnya berupa ROUTE (string), bukan impor ke `features/visits` — batas antar
            fitur tetap utuh. */}
        <Kartu
          ukuranNilai={ukuranNilai}
          icon="map-pin"
          tone="info"
          label="Sisa outlet"
          nilai={formatNumber(data.outletsToVisit)}
          catatan="Belum didatangi sepanjang trip"
          onPress={() => router.push("/trip/outlets")}
        />
      </Kisi>
    </View>
  );
}

/**
 * Isi van menurut CACHE, bukan panggilan tersendiri dari layar ini.
 *
 * Tiga hal yang dijaga di sini. (a) "Siap dijual" = `GOOD` + `OBBF` (PRD §206: lewat
 * best-before, belum kedaluwarsa — layak konsumsi, hanya perlu didahulukan). Hanya
 * `SPOILED` yang berdiri terpisah dan tidak pernah ikut dijumlahkan; memasukkannya membuat
 * sales menjanjikan barang yang tak boleh dijual, sedangkan MENGELUARKAN `OBBF` membuat ia
 * menolak pesanan yang sebetulnya bisa dilayani. (b) Van yang cache-nya
 * belum pernah tertarik dibedakan dari van yang memang kosong: keduanya menghasilkan nol,
 * tetapi hanya yang kedua berarti "tidak ada barang". (c) "Hampir habis" menautkan langsung
 * ke pengajuan top-up, sebab itulah satu-satunya tindakan yang menjawabnya.
 */
function BagianMuatanVan({
  lapangan,
  adaTrip,
}: {
  lapangan: RingkasanLapangan;
  adaTrip: boolean;
}) {
  if (!adaTrip) return null;
  const { van, vanBelumTersinkron, hampirHabis } = lapangan;
  // OBBF TIDAK lagi disamakan dengan rusak: ia layak jual (PRD §206) dan sudah ikut di
  // angka siap jual. Yang perlu diperingatkan hanya yang benar-benar tak boleh dijual.
  const adaRusak = van.pcsSpoiled > 0;

  return (
    <View className="gap-2">
      <SectionTitle judul="Muatan van" />
      <Card className="gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lihat muatan van"
          onPress={() => router.push("/trip/van-stock")}
          className="flex-row items-center gap-3.5"
        >
          <IconBadge icon="truck" tone="primary" />
          <View className="flex-1 gap-0.5">
            {vanBelumTersinkron ? (
              <Text size="base" className="font-semibold text-foreground">
                Belum pernah ditarik
              </Text>
            ) : (
              <Text size="xl" className="font-bold text-foreground">
                {formatNumber(van.pcsLayakJual)} pcs · {formatNumber(van.skuLayakJual)} produk
              </Text>
            )}
            <Text size="xs" className="text-muted-foreground">
              {vanBelumTersinkron
                ? "Isi van belum tersalin ke perangkat ini. Tarik layar untuk menyegarkan."
                : "Siap dijual (bagus + lewat best-before)"}
            </Text>
          </View>
          <Feather name="chevron-right" size={16} className="text-decor" />
        </Pressable>

        {adaRusak ? (
          <Text size="xs" className="text-warning-strong">
            Tidak termasuk {formatNumber(van.pcsSpoiled)} pcs rusak — hanya kondisi itu yang
            tidak boleh dijual.
          </Text>
        ) : null}

        {hampirHabis > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ajukan top-up"
            onPress={() => router.push("/trip/topup")}
            className="flex-row items-center gap-3.5 border-border border-t pt-3"
          >
            <IconBadge icon="alert-triangle" tone="warning" size="sm" />
            <View className="flex-1 gap-0.5">
              <Text size="base" className="font-semibold text-foreground">
                {formatNumber(hampirHabis)} produk hampir habis
              </Text>
              <Text size="xs" className="text-muted-foreground">
                Sisa di van sudah menyentuh ambangnya — ajukan top-up ke gudang.
              </Text>
            </View>
            <Feather name="chevron-right" size={16} className="text-decor" />
          </Pressable>
        ) : null}
      </Card>
    </View>
  );
}

/**
 * Pekerjaan yang MENDATANGI sales, bukan yang harus ia ingat sendiri (pola banner antrean
 * `warehouse/dashboard` di web). Baris bernilai nol tidak dirender: yang nol bukan
 * pekerjaan, dan daftar yang selalu penuh berhenti dibaca.
 *
 * Daftar ini DIPINDAI (mata mencari "apa yang menunggu saya"), jadi ia berkolom dua begitu
 * lebar isinya memungkinkan — tidak seperti form, yang tetap satu kolom. Tiap pekerjaan
 * karena itu berdiri sebagai KARTU tersendiri, bukan sebagai baris di dalam satu kartu:
 * baris bergaris pemisah yang dipecah ke dua kolom kehilangan arti garisnya.
 */
function BagianPekerjaanMenunggu({
  lapangan,
  basis,
}: {
  lapangan: RingkasanLapangan;
  basis: string;
}) {
  const baris = [
    {
      kunci: "cargo",
      icon: "truck" as const,
      tone: "info" as Tone,
      label: `${formatNumber(lapangan.cargoMenunggu)} cargo menunggu diambil`,
      keterangan: "Sudah dikirim gudang, tinggal diambil di loket ekspedisi.",
      rute: "/trip/cargo" as const,
    },
    {
      kunci: "topup",
      icon: "package" as const,
      tone: "warning" as Tone,
      label: `${formatNumber(lapangan.topupPending)} top-up menunggu ditanggapi`,
      keterangan: "Permintaan stok Anda belum dijawab gudang.",
      rute: "/trip/topup" as const,
    },
    {
      kunci: "titip",
      icon: "archive" as const,
      tone: "info" as Tone,
      label: `${formatNumber(lapangan.titipanBersisa)} titipan masih di loket`,
      keterangan: "Barang perusahaan yang masih dititipkan — ambil sebelum trip ditutup.",
      rute: "/trip/titip" as const,
    },
  ].filter((b) =>
    b.kunci === "cargo"
      ? lapangan.cargoMenunggu > 0
      : b.kunci === "topup"
        ? lapangan.topupPending > 0
        : lapangan.titipanBersisa > 0,
  );

  if (baris.length === 0) return null;

  return (
    <View className="gap-2">
      <SectionTitle judul="Pekerjaan menunggu" />
      <Kisi basis={basis}>
        {baris.map((b) => (
          <Pressable
            key={b.kunci}
            accessibilityRole="button"
            accessibilityLabel={b.label}
            onPress={() => router.push(b.rute)}
            className="flex-1 flex-row items-center gap-3.5 rounded-2xl border border-border bg-card p-4"
          >
            <IconBadge icon={b.icon} tone={b.tone} size="sm" />
            <View className="flex-1 gap-0.5">
              <Text size="base" className="font-semibold text-foreground">
                {b.label}
              </Text>
              <Text size="xs" className="text-muted-foreground">
                {b.keterangan}
              </Text>
            </View>
            <Feather name="chevron-right" size={16} className="text-decor" />
          </Pressable>
        ))}
      </Kisi>
    </View>
  );
}

/**
 * Angka SENGAJA tidak dipotong `numberOfLines`: "Rp 12.345.678" yang terpangkas menjadi
 * "Rp 12.345…" adalah angka yang salah, bukan angka yang ringkas. Ia dibiarkan membungkus.
 */
function Kartu({
  ukuranNilai,
  icon,
  tone,
  label,
  nilai,
  catatan,
  onPress,
}: {
  ukuranNilai: TextSize;
  icon: keyof typeof Feather.glyphMap;
  tone: Tone;
  label: string;
  nilai: string;
  catatan?: string;
  onPress?: () => void;
}) {
  const isi = (
    /*
     * `flex-1`, BUKAN `h-full`.
     *
     * Keduanya dimaksudkan untuk hal yang sama — menyamakan tinggi kartu dalam satu baris
     * kisi, sebab kartu yang berhenti di tengah sel menyisakan tangga yang terbaca sebagai
     * tata letak yang meleset. Tapi di React Native `h-full` berarti `height: 100%`, dan
     * persentase itu diukur terhadap tinggi INDUK; di dalam ScrollView induknya setinggi
     * layar, sehingga satu kartu KPI memanjang memenuhi layar dan sisanya terdorong keluar.
     * `flex-1` mengisi tinggi BARIS-nya, yang memang tinggi yang dimaksud.
     */
    <View className="flex-1 gap-2 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-center justify-between gap-2">
        <IconBadge icon={icon} tone={tone} size="sm" />
        {onPress ? <Feather name="chevron-right" size={16} className="text-decor" /> : null}
      </View>
      <Text size="xs" className="text-muted-foreground">
        {label}
      </Text>
      <Text size={ukuranNilai} className="font-bold text-foreground">
        {nilai}
      </Text>
      {catatan ? (
        <Text size="xs" className="text-hint">
          {catatan}
        </Text>
      ) : null}
    </View>
  );

  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="flex-1"
    >
      {isi}
    </Pressable>
  ) : (
    isi
  );
}

/**
 * Antrean outbox datang dari PERANGKAT, bukan dari respons — server tidak pernah tahu ada
 * berapa mutasi yang belum terkirim, dan justru saat sinyal mati angka itu paling berarti.
 */
function BarisAntrean({ jumlah }: { jumlah: number }) {
  return (
    <Card className="flex-row items-center gap-3.5">
      <IconBadge icon="upload-cloud" tone={jumlah > 0 ? "warning" : "netral"} size="sm" />
      <View className="flex-1 gap-0.5">
        <Text size="base" className="font-semibold text-foreground">
          Antrean belum terkirim: {formatNumber(jumlah)}
        </Text>
        <Text size="xs" className="text-muted-foreground">
          {jumlah > 0
            ? "Terkirim sendiri begitu ada jaringan."
            : "Semua yang dicatat di perangkat ini sudah sampai ke server."}
        </Text>
      </View>
    </Card>
  );
}
