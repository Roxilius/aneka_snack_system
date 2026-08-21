import { useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { formatNumber } from "@anekasnack/format";
import { cacheDao, outboxDao } from "@/src/db/dao";
import { runSync } from "@/src/sync/engine";
import { cn } from "@/src/shared/lib/cn";
import { setAutoSyncEnabled, useAutoSyncEnabled } from "@/src/shared/settings/auto-sync";
import { useTheme, type ThemePreference } from "@/src/shared/theme/color-scheme";
import {
  TEXT_SCALE_LABEL,
  TEXT_SCALE_OPTIONS,
  useTextScale,
  type TextScale,
} from "@/src/shared/theme/text-scale";
import { Banner } from "@/src/shared/ui/Banner";
import { BarisKartu } from "@/src/shared/ui/BarisKartu";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { ConfirmDialog } from "@/src/shared/ui/ConfirmDialog";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Screen } from "@/src/shared/ui/Screen";
import { Switch } from "@/src/shared/ui/Switch";
import { Text } from "@/src/shared/ui/Text";

/**
 * Setelan aplikasi — empat butir, semuanya BEKERJA dan semuanya persist antar-restart.
 *
 * Yang khas di layar ini:
 *
 * 1. **Setiap pilihan berlaku SEKETIKA**, tanpa tombol Simpan. Tidak ada satu pun setelan
 *    di sini yang perlu divalidasi bersama-sama, dan tombol Simpan pada layar semacam ini
 *    hanya melahirkan keadaan setengah tersimpan yang tak terlihat pengguna.
 * 2. **"Hapus data lokal" DITOLAK selama antrean outbox belum kosong**, dan penolakannya
 *    menyebut berapa mutasi yang tertahan. Menghapus cache saat masih ada antrean berarti
 *    membuang transaksi yang sudah dicatat sales di lapangan — tak ada satu pun tempat di
 *    dunia ini yang menyimpan salinannya.
 * 3. **Ukuran teks berlaku pada layar ini juga**, sehingga pilihannya terlihat langsung
 *    saat ditekan alih-alih harus dicari di layar lain.
 * 4. **"Hapus data lokal" berdiri terpisah dari tiga bagian di atasnya** — berjarak lebih
 *    lebar dan bernada bahaya sejak lencananya. Tiga bagian pertama hanya mengubah
 *    tampilan atau kapan data ditarik; yang keempat membuang isi perangkat. Menaruh
 *    keempatnya sebagai bagian yang terlihat setara membuat yang terakhir terbaca sebagai
 *    setelan biasa yang kebetulan ada di bawah.
 */
export function SettingsScreen() {
  return (
    <Screen>
      <BagianTema />
      <BagianUkuranTeks />
      <BagianSinkronOtomatis />
      <BagianHapusData />
    </Screen>
  );
}

/* ---------------------------------------------------------------- tema ---- */

const LABEL_TEMA: Record<ThemePreference, string> = {
  light: "Terang",
  dark: "Gelap",
  system: "Ikut sistem",
};

const IKON_TEMA: Record<ThemePreference, keyof typeof Feather.glyphMap> = {
  light: "sun",
  dark: "moon",
  system: "smartphone",
};

const URUTAN_TEMA: readonly ThemePreference[] = ["light", "dark", "system"] as const;

function BagianTema() {
  const { preference, setScheme } = useTheme();

  return (
    <View className="gap-2">
      <SectionTitle judul="Tampilan" />
      <Card className="gap-0 py-1.5">
        {URUTAN_TEMA.map((nilai, i) => (
          <BarisPilihan
            key={nilai}
            icon={IKON_TEMA[nilai]}
            label={LABEL_TEMA[nilai]}
            keterangan={
              nilai === "system"
                ? "Mengikuti mode terang/gelap perangkat, termasuk saat berganti sendiri malam hari"
                : undefined
            }
            terpilih={preference === nilai}
            pemisah={i > 0}
            onPress={() => setScheme(nilai)}
          />
        ))}
      </Card>
    </View>
  );
}

/* ---------------------------------------------------------- ukuran teks ---- */

/** Contoh ukuran di tiap baris — pilihan yang hanya berupa kata sulit dibandingkan. */
const CONTOH_UKURAN: Record<TextScale, string> = {
  kecil: "Lebih banyak baris muat di layar",
  normal: "Ukuran bawaan aplikasi",
  besar: "Lebih mudah dibaca di bawah matahari",
};

function BagianUkuranTeks() {
  const { value, setValue } = useTextScale();

  return (
    <View className="gap-2">
      <SectionTitle
        judul="Ukuran teks"
        keterangan="Berlaku pada layar Beranda, Trip, Sinkron, dan Profil. Layar Masuk memakai ukuran tetap."
      />
      <Card className="gap-0 py-1.5">
        {TEXT_SCALE_OPTIONS.map((nilai, i) => (
          <BarisPilihan
            key={nilai}
            icon="type"
            label={TEXT_SCALE_LABEL[nilai]}
            keterangan={CONTOH_UKURAN[nilai]}
            terpilih={value === nilai}
            pemisah={i > 0}
            onPress={() => setValue(nilai)}
          />
        ))}
      </Card>
    </View>
  );
}

/* ------------------------------------------------------ sinkron otomatis ---- */

function BagianSinkronOtomatis() {
  const nyala = useAutoSyncEnabled();

  return (
    <View className="gap-2">
      <SectionTitle judul="Sinkronisasi" />
      <Card className="gap-0 py-1.5">
        <BarisKartu
          icon="refresh-cw"
          tone={nyala ? "primary" : "netral"}
          label="Sinkron otomatis saat online"
          keterangan={
            nyala
              ? "Antrean terkirim dan data ditarik ulang sendiri setiap kali jaringan kembali."
              : "Aplikasi tidak lagi menarik data sendiri. Kuota terpakai hanya saat Anda menekan Sinkron sekarang."
          }
          pemisah={false}
          kanan={
            <Switch
              value={nyala}
              onValueChange={setAutoSyncEnabled}
              accessibilityLabel="Sinkron otomatis saat online"
            />
          }
        />

        {/* Sakelar bernama "sinkron" yang dimatikan mudah terbaca sebagai "catatan saya
            berhenti tersimpan". Ia tidak — dan itu perlu dikatakan, bukan disiratkan. */}
        {!nyala ? (
          <View className="pb-2">
            <Banner
              tone="info"
              icon="info"
              message="Yang berhenti hanya pemicu otomatisnya. Mutasi yang Anda catat tetap tersimpan di perangkat dan terkirim begitu Anda menekan Sinkron sekarang di tab Sinkron."
            />
          </View>
        ) : null}
      </Card>
    </View>
  );
}

/* --------------------------------------------------------- hapus lokal ---- */

type HasilHapus = { tone: "success" | "danger"; pesan: string };

function BagianHapusData() {
  const [dialogTerbuka, setDialogTerbuka] = useState(false);
  const [berjalan, setBerjalan] = useState(false);
  const [tertahan, setTertahan] = useState<number | null>(null);
  const [hasil, setHasil] = useState<HasilHapus | null>(null);

  /**
   * Pemeriksaan antrean dilakukan SAAT tombol ditekan, bukan lewat langganan reaktif yang
   * meredupkan tombolnya. Bedanya penting: tombol yang mati tanpa sebab terbaca sebagai
   * fitur yang rusak, sedangkan penolakan yang berbunyi "3 mutasi belum terkirim"
   * memberitahu apa yang harus dilakukan lebih dulu.
   */
  const minta = () => {
    setHasil(null);
    const antre = outboxDao.countPending();
    if (antre > 0) {
      setTertahan(antre);
      return;
    }
    setTertahan(null);
    setDialogTerbuka(true);
  };

  const jalankan = async () => {
    setBerjalan(true);
    try {
      cacheDao.clearAll();
      // Tarik ulang LANGSUNG setelah dihapus. Berhenti di "terhapus" akan meninggalkan
      // sales dengan aplikasi kosong di tengah rute, dan itu keadaan yang lebih buruk
      // daripada cache lama yang dicurigainya.
      await runSync();
      setHasil({
        tone: "success",
        pesan: "Data lokal dihapus dan ditarik ulang dari server.",
      });
    } catch {
      setHasil({
        tone: "danger",
        pesan:
          "Data lokal sudah dihapus, tetapi penarikan ulang gagal — kemungkinan tidak ada jaringan. Buka tab Sinkron dan tekan Sinkron sekarang setelah sinyal kembali.",
      });
    } finally {
      setBerjalan(false);
      setDialogTerbuka(false);
    }
  };

  return (
    <View className="mt-4 gap-2">
      <SectionTitle judul="Data lokal" />
      <Card>
        <View className="flex-row items-start gap-3.5">
          <IconBadge icon="trash-2" tone="danger" />
          <Text size="sm" className="flex-1 text-muted-foreground">
            Menghapus seluruh salinan data server di perangkat ini (produk, outlet, trip,
            dokumen, piutang) lalu menariknya ulang. Berguna bila ada data yang terlihat
            tertinggal atau tidak masuk akal.
          </Text>
        </View>

        {tertahan !== null ? (
          <Banner
            tone="danger"
            title="Belum bisa dihapus"
            message={`${formatNumber(tertahan)} mutasi masih menunggu terkirim. Antrean itu hanya ada di perangkat ini — menghapus data lokal sekarang berarti membuangnya untuk selamanya. Sinkronkan lebih dulu lewat tab Sinkron, lalu coba lagi.`}
          />
        ) : null}

        {hasil ? <Banner tone={hasil.tone} message={hasil.pesan} /> : null}

        <Pressable
          accessibilityRole="button"
          onPress={minta}
          disabled={berjalan}
          style={{ minHeight: 44 }}
          className={cn(
            "flex-row items-center justify-center gap-2.5 rounded-xl border-[1.5px] border-danger px-4 py-3.5",
            berjalan && "opacity-60",
          )}
        >
          <Feather name="trash-2" size={18} className="text-danger-strong" />
          <Text size="base" className="font-semibold text-danger-strong">
            Hapus data lokal & tarik ulang
          </Text>
        </Pressable>
      </Card>

      <ConfirmDialog
        visible={dialogTerbuka}
        merusak
        judul="Hapus data lokal?"
        pesan="Seluruh salinan data server di perangkat ini dihapus, lalu ditarik ulang. Antrean mutasi sedang kosong, jadi tidak ada catatan lapangan yang hilang. Penarikan ulang butuh jaringan — tanpa sinyal, aplikasi akan kosong sampai Anda menyinkronkannya."
        labelKonfirmasi="Hapus & tarik ulang"
        sedangJalan={berjalan}
        onKonfirmasi={() => void jalankan()}
        onBatal={() => setDialogTerbuka(false)}
      />
    </View>
  );
}

/* -------------------------------------------------------------- primitif ---- */

/**
 * Baris pilihan tunggal. Penandanya lingkaran radio, BUKAN sekadar warna latar: baris
 * terpilih yang hanya dibedakan warna tak terbaca oleh mata yang tak membedakan warna,
 * dan `accessibilityState.selected` memberitahu pembaca layar hal yang sama.
 */
function BarisPilihan({
  icon,
  label,
  keterangan,
  terpilih,
  pemisah,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  keterangan?: string;
  terpilih: boolean;
  pemisah: boolean;
  onPress: () => void;
}) {
  return (
    <BarisKartu
      icon={icon}
      tone={terpilih ? "primary" : "netral"}
      label={label}
      keterangan={keterangan}
      pemisah={pemisah}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: terpilih, checked: terpilih }}
      kanan={
        <View
          className={cn(
            "h-5 w-5 items-center justify-center rounded-full border-2",
            terpilih ? "border-primary" : "border-border",
          )}
        >
          {terpilih ? <View className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
        </View>
      }
    />
  );
}
