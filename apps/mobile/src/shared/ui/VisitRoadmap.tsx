import { Fragment, useCallback, useEffect, useRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { cn } from "@/src/shared/lib/cn";
import { Text } from "./Text";

/**
 * Bilah ROADMAP langkah kunjungan — deret pil bernomor di bawah header, digulung mendatar.
 *
 * **Kenapa ia ada.** Kunjungan sales adalah rantai layar berurutan (Check-in → Balance stock
 * → Stock in slip → Swap → Pembayaran → Checkout). Tanpa penunjuk yang selalu terlihat,
 * satu-satunya cara mengetahui sudah sampai mana adalah mengingatnya — dan yang diingat
 * paling sering salah justru di outlet ke sekian, saat langkah yang terlewat baru ketahuan
 * setelah sales meninggalkan tokonya.
 *
 * **Presentasional MURNI.** Ia tidak tahu apa itu trip, outlet, atau slip; ia hanya tahu
 * daftar label beserta keadaannya. `shared/ui` adalah lapisan terbawah — pemetaan status
 * dokumen → `StatusLangkah` tetap milik fitur yang memakainya, persis seperti `Chip` yang
 * tidak boleh tahu ada enum bernama `TripStatus`.
 *
 * **Keadaan datang dari DUA sumber yang tidak bertabrakan.** `daftarLangkah[].status` adalah
 * keadaan PEKERJAANNYA (sudah/dilewati/belum/tak berlaku), sedangkan `aktifId` adalah layar
 * yang SEDANG DIBUKA. Sengaja tidak ada nilai status `"aktif"`: kalau ada, pemanggil bisa
 * mengirim `aktifId` yang menunjuk langkah lain daripada yang berstatus aktif, dan bilah
 * akan memajang dua langkah aktif tanpa satu pun galat. Akibat yang disukai dari pemisahan
 * ini: langkah yang sedang dibuka TETAP memajang centangnya bila ia sudah pernah selesai —
 * sales yang kembali memeriksa Balance stock tidak melihat pekerjaannya seolah hilang.
 */
export type StatusLangkah = "selesai" | "dilewati" | "belum" | "takBerlaku";

/** Keadaan yang benar-benar DIGAMBAR — status pekerjaan ditimpa "sedang dibuka". */
type StatusTampil = StatusLangkah | "aktif";

export interface LangkahKunjungan {
  /** Dikembalikan apa adanya lewat `onPilih`. Pemanggil yang tahu artinya rute apa. */
  id: string;
  label: string;
  status: StatusLangkah;
  /**
   * Boleh dituju dengan mengetuk pilnya. **Baku `false`.**
   *
   * Bakunya sengaja menutup, bukan membuka: alur kunjungan punya urutan wajib (Pembayaran
   * sebelum Check-in akan ditolak), dan pil yang membuka layar yang langsung memantulkan
   * sales kembali lebih buruk daripada pil yang diam. Pemanggil yang memang tahu sebuah
   * langkah aman dituju menyalakannya satu per satu — pola yang sama dengan "aksi yang
   * pasti ditolak server tidak ditawarkan" di layar Trip.
   */
  bolehDituju?: boolean;
}

/**
 * Sisa ruang di KIRI pil aktif setelah bilah menggulung sendiri.
 *
 * Bukan 0: pil aktif yang menempel persis di tepi kiri terbaca sebagai pil PERTAMA, dan
 * sales menyangka langkah-langkah sebelumnya tidak ada. Menyisakan sepotong pil sebelumnya
 * mengatakan "ada isi di kiri" tanpa menambah satu pun elemen — dan karena isinya lebih
 * lebar daripada layar, pil berikutnya ikut terpotong di tepi kanan dengan sendirinya.
 */
const SISA_TEPI = 28;

const GAYA: Record<
  StatusTampil,
  { pil: string; teks: string; ikonKelas: string; garis: string; ucapan: string }
> = {
  /*
   * Aktif satu-satunya yang berlatar PENUH (bukan `*-soft`) dan ber-huruf tebal. Pembedanya
   * sengaja bukan warna saja: sales membaca layar ini di bawah matahari, tempat beda warna
   * adalah hal pertama yang hilang, sedangkan beda bobot huruf dan beda kepekatan latar
   * masih terbaca.
   */
  aktif: {
    pil: "bg-primary border-primary",
    teks: "text-primary-foreground font-bold",
    ikonKelas: "text-primary-foreground",
    garis: "bg-border",
    ucapan: "sedang dibuka",
  },
  selesai: {
    pil: "bg-success-soft border-success/40",
    teks: "text-success-strong font-semibold",
    ikonKelas: "text-success-strong",
    // Penyambung ikut berwarna: jalur yang sudah dilalui terbaca sebagai satu garis utuh,
    // dan titik putusnya menunjukkan sampai mana kunjungan sudah berjalan.
    garis: "bg-success",
    ucapan: "selesai",
  },
  dilewati: {
    pil: "bg-warning-soft border-warning/40",
    teks: "text-warning-strong font-semibold",
    ikonKelas: "text-warning-strong",
    garis: "bg-warning",
    ucapan: "dilewati",
  },
  belum: {
    pil: "bg-muted border-border",
    teks: "text-muted-foreground",
    ikonKelas: "text-muted-foreground",
    garis: "bg-border",
    ucapan: "belum dikerjakan",
  },
  /*
   * "Belum" dan "tak berlaku" sama-sama kelabu, dan itu tidak cukup — yang satu masih akan
   * dikerjakan, yang satu tidak akan pernah. Bedanya karena itu dititipkan pada tiga hal
   * yang bukan warna: garis tepi PUTUS-PUTUS, label ber-CORET, dan kepekatan yang diredam.
   */
  takBerlaku: {
    pil: "bg-muted border-border border-dashed opacity-50",
    teks: "text-muted-foreground line-through",
    ikonKelas: "text-muted-foreground",
    garis: "bg-border",
    ucapan: "tidak berlaku",
  },
};

/**
 * Penanda di ujung pil, dibaca dari status PEKERJAAN (bukan dari "aktif") supaya centang
 * langkah yang sudah selesai tidak hilang begitu layarnya dibuka lagi.
 *
 * `belum` sengaja tanpa ikon: langkah yang belum dikerjakan adalah keadaan baku seluruh
 * bilah, dan enam ikon "kosong" berjajar hanya menambah benda untuk dipindai mata.
 */
const IKON: Record<StatusLangkah, keyof typeof Feather.glyphMap | undefined> = {
  selesai: "check",
  dilewati: "skip-forward",
  belum: undefined,
  takBerlaku: "minus",
};

export function VisitRoadmap({
  daftarLangkah,
  aktifId,
  onPilih,
  className,
}: {
  daftarLangkah: LangkahKunjungan[];
  /** `id` langkah yang layarnya sedang terbuka. */
  aktifId: string;
  /** Tanpa ini bilah menjadi penunjuk saja — tak ada satu pun pil yang bisa diketuk. */
  onPilih?: (id: string) => void;
  className?: string;
}) {
  const scrollRef = useRef<ScrollView>(null);
  /** Posisi-x tiap pil relatif terhadap ISI ScrollView, diisi `onLayout`. */
  const posisi = useRef<Record<string, number>>({});
  /**
   * Gulir PERTAMA tidak dianimasikan — bilah yang meluncur sendiri saat layar baru muncul
   * terbaca sebagai sesuatu yang bergeser, bukan sebagai posisi awalnya.
   */
  const pernahDigulung = useRef(false);

  const gulungKeAktif = useCallback(() => {
    const x = posisi.current[aktifId];
    // Belum terukur (render pertama, sebelum `onLayout`) — `onLayout` pil aktif yang akan
    // memanggil ulang fungsi ini. Menggulung ke 0 di sini justru membatalkan gulir itu.
    if (x === undefined) return;
    scrollRef.current?.scrollTo({
      x: Math.max(0, x - SISA_TEPI),
      animated: pernahDigulung.current,
    });
    pernahDigulung.current = true;
  }, [aktifId]);

  // Berjalan saat langkah aktif BERPINDAH. Tanpa gulir otomatis, langkah kelima berada di
  // luar layar dan sales menyangka alurnya hanya sampai tiga.
  useEffect(gulungKeAktif, [gulungKeAktif]);

  const catatPosisi = useCallback(
    (id: string, x: number) => {
      posisi.current[id] = x;
      if (id === aktifId) gulungKeAktif();
    },
    [aktifId, gulungKeAktif],
  );

  if (daftarLangkah.length === 0) return null;

  return (
    <View className={cn("border-b border-border bg-background", className)}>
      <ScrollView
        ref={scrollRef}
        horizontal
        /*
         * Bilah setipis ini tidak muat menampung batang gulir tanpa menabrak pilnya, dan
         * batang yang muncul-hilang membuat tinggi bilah berkedip. Petunjuk "masih ada isi"
         * datang dari potongan pil di kedua tepi (lihat `SISA_TEPI`), bukan dari batang.
         */
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="flex-row items-center px-3 py-2.5"
      >
        {daftarLangkah.map((langkah, index) => {
          const tampil: StatusTampil = langkah.id === aktifId ? "aktif" : langkah.status;
          const sebelumnya = index > 0 ? daftarLangkah[index - 1] : undefined;

          /*
           * Penyambung & pil sengaja SEBERSAUDARA di dalam isi ScrollView, bukan dibungkus
           * satu `View` per langkah: `onLayout.x` selalu relatif terhadap INDUK, jadi
           * pembungkus itu akan membuat setiap pil melapor "x = lebar penyambung" dan gulir
           * otomatis mendarat di langkah pertama, berapa pun langkah aktifnya.
           */
          return (
            <Fragment key={langkah.id}>
              {sebelumnya ? (
                /*
                 * Penyambung mewarisi warna langkah di KIRI-nya, bukan kanannya: yang
                 * digambarkannya adalah jalur yang sudah DILALUI menuju langkah berikutnya.
                 */
                <View
                  className={cn(
                    "h-0.5 w-4 rounded-full",
                    GAYA[sebelumnya.id === aktifId ? "aktif" : sebelumnya.status].garis,
                  )}
                />
              ) : null}

              <Pil
                nomor={index + 1}
                total={daftarLangkah.length}
                label={langkah.label}
                gaya={GAYA[tampil]}
                ikon={IKON[langkah.status]}
                /*
                 * Langkah yang sedang dibuka TIDAK bisa diketuk meski `bolehDituju` menyala:
                 * ketukannya menuju layar yang sudah terbuka. Pil yang menerima sentuhan lalu
                 * tidak melakukan apa pun terbaca sebagai aplikasi yang menggantung.
                 */
                onPress={
                  onPilih && langkah.bolehDituju && tampil !== "aktif"
                    ? () => onPilih(langkah.id)
                    : undefined
                }
                terpilih={tampil === "aktif"}
                onUkur={(x) => catatPosisi(langkah.id, x)}
              />
            </Fragment>
          );
        })}
      </ScrollView>
    </View>
  );
}

/**
 * Satu pil. Ia merender `Pressable` HANYA bila memang ada tujuannya — bukan `Pressable`
 * ber-`disabled`: yang kedua tetap diumumkan "tombol" oleh pembaca layar dan tetap memberi
 * bayangan sasaran sentuh, dua janji yang tidak akan ditepati.
 */
function Pil({
  nomor,
  total,
  label,
  gaya,
  ikon,
  onPress,
  terpilih,
  onUkur,
}: {
  nomor: number;
  total: number;
  label: string;
  gaya: (typeof GAYA)[StatusTampil];
  ikon?: keyof typeof Feather.glyphMap;
  onPress?: () => void;
  terpilih: boolean;
  onUkur: (x: number) => void;
}) {
  /*
   * Label TIDAK dipotong elipsis dan `numberOfLines` sengaja tidak dipasang: bilah ini
   * memang digulung, jadi pil yang melebar tidak merugikan siapa pun — sedangkan
   * "Pembayara…" adalah langkah yang namanya harus ditebak.
   */
  const isi = (
    <>
      <Text size="sm" className={gaya.teks}>
        {nomor}. {label}
      </Text>
      {ikon ? <Feather name={ikon} size={14} className={gaya.ikonKelas} /> : null}
    </>
  );

  const kotak = cn(
    "flex-row items-center gap-1.5 rounded-full border px-3.5",
    gaya.pil,
    onPress && "active:opacity-70",
  );
  // 44 px lewat `minHeight`, bukan `height`: tingginya harus ikut membesar bersama setelan
  // "Ukuran teks", dan kotak berukuran mati akan memotong label yang sudah diskalakan.
  // Angkanya sama dengan tombol langkah `StepperJumlah` — batas sentuh terkecil yang masih
  // bisa dikenai jempol tanpa membidik.
  const ukuran = { minHeight: 44 };
  const ucapan = `Langkah ${nomor} dari ${total}, ${label}, ${gaya.ucapan}`;

  if (!onPress) {
    return (
      <View
        accessibilityState={{ selected: terpilih }}
        accessibilityLabel={ucapan}
        style={ukuran}
        className={kotak}
        onLayout={(e) => onUkur(e.nativeEvent.layout.x)}
      >
        {isi}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: terpilih }}
      accessibilityLabel={ucapan}
      accessibilityHint="Ketuk untuk membuka langkah ini."
      onPress={onPress}
      style={ukuran}
      className={kotak}
      onLayout={(e) => onUkur(e.nativeEvent.layout.x)}
    >
      {isi}
    </Pressable>
  );
}
