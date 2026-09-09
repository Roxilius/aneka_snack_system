import { useRef } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import { Feather } from "@expo/vector-icons";
import type { Outlet } from "@anekasnack/types";
import { formatJarak, jarakKm, type TitikKoordinat } from "@/src/shared/lib/geo";
import { Chip } from "@/src/shared/ui/Chip";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Text } from "@/src/shared/ui/Text";
import type { Tone } from "@/src/shared/ui/tone";
import type { VisitStatus } from "../visit-status";
import { navigasiKeOutlet, punyaKoordinat, punyaNomor, telponOutlet } from "../outlet-actions";

/**
 * Satu baris outlet pada Rencana kunjungan.
 *
 * Tiga hal yang dibawanya, dan ketiganya keterangan yang berbeda sifat:
 *
 * 1. **Penanda kunjungan** — dihitung dari activity trip ini (`visit-status.ts`),
 *    aturannya sama persis dengan `outletsVisited` di Beranda.
 * 2. **Jarak** — hanya bila outletnya berkoordinat DAN izin lokasi sudah diberikan.
 *    Outlet tanpa koordinat menyebut "koordinat belum diisi", bukan "0 km" dan bukan
 *    barisnya disembunyikan: barisnya tetap bagian dari rute yang harus didatangi, dan
 *    nol kilometer adalah angka yang salah, bukan angka yang tidak diketahui.
 * 3. **Dua aksi lapangan** — digeser ke KIRI. Ketukan sengaja TIDAK membuka apa pun
 *    (19 Agu 2026): lembar aksi yang dulu terbuka saat diketuk membuat gesernya nyaris tak
 *    pernah dicoba. Tombol yang datanya tidak ada tetap tidak dipasang, tapi PANELNYA tetap
 *    dirender dan menyebutkan sebabnya — panel kosong tak bisa dibedakan dari gestur rusak.
 *
 * **Ia membawa kartunya sendiri** (bukan lagi baris bergaris pemisah di dalam satu kartu
 * besar). Sebabnya bukan selera: daftar ini berkolom dua pada lebar yang memungkinkan, dan
 * garis pemisah horizontal di sana menyambungkan dua outlet yang justru berada di kolom
 * berbeda. `overflow-hidden` tetap wajib — panel aksi yang muncul saat digeser harus
 * berhenti tepat di tepi kartu, bukan menyembul melewati sudut membulatnya.
 */

/**
 * Status OUTLET (bukan status kunjungan) tetap disebut, tetapi sebagai kata di baris
 * keterangan — bukan chip kedua. Chip di baris ini sudah dipakai penanda kunjungan, dan
 * dua chip bersebelahan yang isinya beda jenis membuat keduanya harus dibaca dua kali.
 *
 * Yang `ACTIVE` tidak menyebut apa pun: itu keadaan normal, dan menuliskannya di setiap
 * baris membuat kata yang penting tenggelam di antara belasan kata yang tidak penting.
 *
 * Sejak persetujuan outlet dicabut (2 Sep 2026) hanya tersisa SATU keadaan yang layak
 * disebut. Petanya tetap berbentuk `Partial<Record<…>>` — bukan diratakan jadi satu
 * `if` — supaya keadaan berikutnya yang perlu disebut cukup ditambahkan barisnya.
 */
const CATATAN_STATUS: Partial<Record<Outlet["status"], string>> = {
  INACTIVE: "outlet nonaktif",
};

const LABEL_KUNJUNGAN: Record<VisitStatus, string> = {
  DIKUNJUNGI: "Sudah dikunjungi",
  BERLANGSUNG: "Sedang dikunjungi",
  TUTUP: "Tutup",
  BELUM: "Belum dikunjungi",
};

/**
 * `TUTUP` berwarna peringatan, BUKAN abu-abu seperti `BELUM`: ia kejadian lapangan yang
 * sudah terjadi dan perlu terlihat berbeda dari pekerjaan yang belum disentuh. Yang
 * disamakan warnanya akan disamakan pula artinya oleh mata yang memindai daftar.
 */
const TONE_KUNJUNGAN: Record<VisitStatus, Tone> = {
  DIKUNJUNGI: "success",
  BERLANGSUNG: "info",
  TUTUP: "warning",
  BELUM: "netral",
};

export function RouteOutletRow({
  outlet,
  urutan,
  penanda,
  posisi,
}: {
  outlet: Outlet;
  urutan: number;
  penanda: VisitStatus;
  /** Posisi perangkat; `null` bila izin lokasi belum diberikan atau GPS tak menjawab. */
  posisi: TitikKoordinat | null;
}) {
  const swipeRef = useRef<SwipeableMethods | null>(null);

  const berkoordinat = punyaKoordinat(outlet);
  const bernomor = punyaNomor(outlet);
  const adaAksi = berkoordinat || bernomor;
  const jarak = posisi && berkoordinat ? jarakKm(posisi, outlet) : null;

  const alamat = [outlet.address, outlet.city].filter(Boolean).join(", ");

  /**
   * Keterangan baris dipecah jadi POTONGAN ber-ikon, bukan satu kalimat panjang bertitik
   * tengah.
   *
   * Sebelumnya alamat, status outlet, jarak, dan dua sebab ketiadaan aksi disambung jadi
   * satu baris — pada ponsel 360 px ia membungkus tiga baris dan yang penting (jarak)
   * tenggelam di tengahnya. Dengan ikon di depan tiap potongan, mata menemukan yang
   * dicarinya tanpa membaca seluruhnya, dan yang tidak relevan tinggal absen.
   */
  const meta: { icon: keyof typeof Feather.glyphMap; teks: string; nada?: string }[] = [
    { icon: "map-pin", teks: alamat || "Alamat belum dicatat" },
    ...(jarak !== null
      ? [{ icon: "navigation" as const, teks: `± ${formatJarak(jarak)}`, nada: "text-info-strong" }]
      : []),
    ...(CATATAN_STATUS[outlet.status]
      ? [
          {
            icon: "alert-circle" as const,
            teks: CATATAN_STATUS[outlet.status] as string,
            nada: "text-warning-strong",
          },
        ]
      : []),
    // Ketiadaan nomor/koordinat disebut RINGKAS di sini; kalimat lengkapnya ada di panel
    // geser, tempat orang mencarinya saat aksinya tak muncul.
    ...(!bernomor ? [{ icon: "phone-off" as const, teks: "Nomor belum diisi" }] : []),
    ...(!berkoordinat ? [{ icon: "compass" as const, teks: "Koordinat belum diisi" }] : []),
  ];

  const tutupPanel = () => swipeRef.current?.close();

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      // Hanya panel KANAN yang dirender → baris hanya bisa digeser ke kiri.
      /*
       * Panel geser SELALU dirender, meski tak satu pun aksinya tersedia.
       *
       * Sebelumnya ia `undefined` saat outlet tak punya nomor maupun koordinat — mengikuti
       * aturan "aksi yang pasti gagal jangan ditawarkan". Aturan itu benar untuk TOMBOL,
       * tapi salah diterapkan pada seluruh panelnya: geser jadi tidak menghasilkan apa pun,
       * dan dari sisi pengguna itu tak bisa dibedakan dari gestur yang rusak. Di basis data
       * sekarang SELURUH outlet memang berkoordinat & bernomor kosong, jadi keadaan itulah
       * yang paling sering ditemui — dan sales menyimpulkan aplikasinya yang salah.
       *
       * Yang tetap dipatuhi: tombol yang pasti gagal tidak dipasang. Gantinya panel itu
       * MENGATAKAN kenapa kosong, di tempat yang persis dicari orang saat menggesernya.
       */
      renderRightActions={() => (
        // Tanpa `items-*`: bawaannya meregang, dan itu yang membuat kedua tombol setinggi
        // barisnya. Dengan `items-center` keduanya menyusut setinggi isinya dan menyisakan
        // pita kosong berwarna di atas-bawahnya.
        <View className="flex-row">
          {berkoordinat ? (
            <AksiGeser
              icon="navigation"
              label="Navigasi"
              className="bg-info"
              onPress={() => {
                tutupPanel();
                void navigasiKeOutlet(outlet);
              }}
            />
          ) : null}
          {bernomor ? (
            <AksiGeser
              icon="phone"
              label="Telepon"
              className="bg-success"
              onPress={() => {
                tutupPanel();
                void telponOutlet(outlet);
              }}
            />
          ) : null}
          {!adaAksi ? (
            <View className="justify-center bg-muted px-4" style={{ width: 168 }}>
              <Text size="xs" className="text-muted-foreground">
                Nomor telepon & koordinat outlet ini belum diisi, jadi belum ada yang bisa
                dihubungi atau dinavigasi.
              </Text>
            </View>
          ) : null}
        </View>
      )}
      overshootRight={false}
      friction={2}
      rightThreshold={40}
      /*
       * Sudut & pemotongan dipasang di WADAH swipeable, bukan di baris di dalamnya: panel
       * aksi hidup sebagai saudara baris ini, jadi rounding pada barisnya saja akan
       * membiarkan panel menyembul persegi di balik sudut kartunya.
       */
      containerStyle={{ borderRadius: 14, overflow: "hidden", backgroundColor: "transparent" }}
    >
      {/*
        Ketukan MEMBUKA LAYAR KUNJUNGAN (21 Agu 2026), dan ini tidak membatalkan keputusan
        19 Agu 2026 yang mematikannya — keadaannya yang berubah. Yang dulu dibuka ketukan
        adalah lembar berisi kedua tombol yang sama dengan panel geser, jadi gesernya nyaris
        tak pernah dicoba karena ketukan lebih dulu menjawab hal yang sama. Sekarang
        tujuannya BERBEDA: telepon & navigasi tetap hanya lewat geser, sedangkan ketukan
        menuju pekerjaan di outlet itu — check-in dan seterusnya.

        Navigasi lewat ROUTE, bukan impor: layar kunjungan milik `features/activity`, dan
        `features/*` dilarang saling impor.
      */}
      <Pressable
        onPress={() => router.push(`/trip/activity/${outlet.id}`)}
        accessibilityLabel={`${outlet.name}. ${LABEL_KUNJUNGAN[penanda]}. Ketuk untuk membuka kunjungan.${
          adaAksi
            ? " Geser ke kiri untuk telepon atau navigasi."
            : " Geser ke kiri untuk melihat kenapa aksinya belum tersedia."
        }`}
        // Latar WAJIB pekat: tanpa itu panel aksi di belakangnya terlihat menembus baris
        // saat digeser, dan teksnya bertumpuk dengan label tombol.
        // Latar WAJIB pekat (lihat catatan di atas). Batas & sudutnya membuat tiap outlet
        // berdiri sebagai KARTU sendiri — bentuk yang dibutuhkan begitu daftarnya berkolom
        // dua di layar lebar: baris bersekat garis hanya masuk akal dalam satu kolom.
        className="flex-row items-start gap-3.5 rounded-2xl border border-border bg-card px-4 py-3.5 active:opacity-70"
      >
        {/*
          Nomor urut kunjungan diberi WARNA menurut penandanya, bukan abu-abu seragam:
          saat memindai daftar, yang dicari sales adalah "sampai mana saya tadi", dan
          urutan yang berwarna menjawabnya tanpa harus membaca chip satu per satu.
        */}
        <IconBadge teks={String(urutan)} tone={TONE_KUNJUNGAN[penanda]} size="sm" />

        <View className="flex-1 gap-1.5">
          {/* Nama dan chip pada BARIS yang sama, nama mengambil sisa ruangnya. Sebelumnya
              chip berdiri di kolom tersendiri dan memepet nama panjang jadi dua baris. */}
          <View className="flex-row items-center gap-2">
            <Text size="base" className="flex-1 font-semibold text-foreground">
              {outlet.name}
            </Text>
            <Chip label={LABEL_KUNJUNGAN[penanda]} tone={TONE_KUNJUNGAN[penanda]} />
          </View>

          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
            {meta.map((m) => (
              <View key={m.icon} className="flex-row items-center gap-1">
                <Feather name={m.icon} size={12} className={m.nada ?? "text-decor"} />
                <Text size="xs" className={m.nada ?? "text-muted-foreground"}>
                  {m.teks}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/*
          Chevron menunjuk KANAN sejak baris ini bisa diketuk: ke kiri ia menandakan
          "geser", ke kanan "buka". Keduanya tetap benar — geser masih hidup, dan aksesnya
          disebut di accessibilityLabel — tetapi yang paling sering dituju sekarang adalah
          membuka kunjungan, jadi itulah yang ditunjuk.
        */}
        <Feather name="chevron-right" size={18} className="mt-1 text-decor" />
      </Pressable>
    </ReanimatedSwipeable>
  );
}

/**
 * Tombol di dalam panel geser. Lebarnya TETAP (72) supaya kedua tombol berukuran sama
 * pada semua baris — panel yang lebarnya mengikuti panjang label membuat "Telepon"
 * berhenti di tempat yang berbeda dari "Navigasi", dan jempol yang sudah hafal posisinya
 * menekan yang salah.
 */
function AksiGeser({
  icon,
  label,
  className,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  className: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 72 }}
      className={`h-full items-center justify-center gap-1 ${className}`}
    >
      <Feather name={icon} size={19} className="text-primary-foreground" />
      <Text size="xs" className="font-semibold text-primary-foreground">
        {label}
      </Text>
    </Pressable>
  );
}
