import { useState } from "react";
import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { formatDateTime, formatNumber } from "@anekasnack/format";
import type { OutboxEntry } from "@/src/core/types";
import { env } from "@/src/config/env";
import { cn } from "@/src/shared/lib/cn";
import { useOnline } from "@/src/shared/hooks/use-online";
import { useAutoSyncEnabled } from "@/src/shared/settings/auto-sync";
import { Banner } from "@/src/shared/ui/Banner";
import { BarisKartu } from "@/src/shared/ui/BarisKartu";
import { Button } from "@/src/shared/ui/Button";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { ConfirmDialog } from "@/src/shared/ui/ConfirmDialog";
import { IconBadge } from "@/src/shared/ui/IconBadge";
import { Screen } from "@/src/shared/ui/Screen";
import { Text } from "@/src/shared/ui/Text";
import type { Tone } from "@/src/shared/ui/tone";
import { runSync } from "@/src/sync/engine";
import { labelEntitas } from "../entity-labels";
import { groupEntries, groupOf } from "../queue-groups";
import type { VisitCard, VisitQueue, VisitStepStatus } from "../visit-queue";
import { batalkanMutasi, cobaLagiMutasi, DependentMutationsError } from "../mutations";
import { ringkasPayload } from "../payload-summary";
import {
  useLastSyncedAt,
  useNamaProduk,
  useNeedsReviewOutbox,
  usePendingOutbox,
  useSedangPush,
  useVisitQueue,
} from "../hooks";

/**
 * Tab Sinkron — satu-satunya layar yang menjawab "apakah yang saya catat sudah sampai?".
 *
 * Enam aturan yang membentuknya:
 *
 * 1. **Tiga keadaan antrean dipisah, tidak dijumlahkan.** `pending` akan terkirim sendiri;
 *    `needs_review` tidak akan pernah — ia ditolak server atau payload-nya rusak, dan
 *    menunggu lebih lama tak mengubah apa pun. Satu angka gabungan membuat sales menunggu
 *    sesuatu yang tak akan datang, lalu kehilangan catatannya tanpa pernah diberi tahu.
 * 2. **Antrean nol tetap dipajang, dan MENGAKU sebagai jawaban.** Nol di layar ini bukan
 *    angka yang tak berarti melainkan hal yang justru dicari ("semua sudah terkirim");
 *    yang berubah hanya penekanannya.
 * 3. **Tombol tidak dimatikan saat offline.** Sinyal di lapangan datang dan pergi lebih
 *    cepat daripada yang bisa dilaporkan `NetInfo`, dan tombol mati membuat sales berdiri
 *    menunggu tanpa bisa mencoba. Keadaan jaringan disebutkan sebagai KETERANGAN, dan
 *    kegagalannya dijelaskan setelah dicoba.
 * 4. **Setelan sinkron otomatis yang MATI disebutkan di sini**, bukan hanya di layar
 *    Setelan tempat ia dinyalakan. Layar inilah yang dibuka orang yang bertanya-tanya
 *    kenapa datanya tidak diperbarui sendiri.
 * 5. **Kartu jaringan di sini dan bilah offline di puncak aplikasi membaca `useOnline()`
 *    yang SAMA**, jadi keduanya mustahil berselisih. Bedanya peran, bukan sumber: bilah
 *    itu sekilas dan muncul di layar mana pun, sedangkan kartu ini adalah jawaban lengkap
 *    berikut waktu sinkron terakhir dan tombolnya.
 * 6. **Layar ini kini juga MENGUBAH antrean, tidak hanya melaporkannya.** Sebelumnya ia
 *    baca-saja, dan satu-satunya saran untuk entri yang salah adalah "catat ulang lewat
 *    layar asalnya" — saran yang justru MENGGANDAKAN, sebab entri lamanya tetap mengantre.
 *    Bentuk yang dipilih adalah **batalkan + coba lagi per entri**, bukan pengeditan
 *    payload: mengubah isi entri sambil mempertahankan `idempotencyKey`-nya membuat kunci
 *    yang sama menjanjikan dua badan berbeda kepada server (alasan lengkapnya di
 *    `core/usecases/cancel-mutation.ts`).
 *
 * Ketiga keadaan itu masing-masing berdiri di bawah judul bagiannya sendiri. Sebelumnya
 * kartu jaringan melayang tanpa judul di atas dua bagian yang berjudul, dan layar yang
 * separuh berjudul terbaca seperti bagian pertamanya terlewat diberi nama.
 */
type Hasil = { tone: "success" | "danger"; pesan: string };

export function SyncScreen() {
  const pending = usePendingOutbox();
  const macet = useNeedsReviewOutbox();
  const { value: syncedAt, tandaiBerubah } = useLastSyncedAt();
  const { online } = useOnline();
  const otomatis = useAutoSyncEnabled();

  /*
   * Katalog dilanggan SEKALI di sini lalu dioperkan ke tiap daftar sebagai prop.
   * Memanggilnya di dalam baris berarti satu langganan `useLiveQuery` atas seluruh katalog
   * untuk setiap entri antrean — pola yang sama sudah ditulis alasannya di layar Cargo.
   */
  const namaProduk = useNamaProduk();
  const kunjungan = useVisitQueue();

  const [berjalan, setBerjalan] = useState(false);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  /*
   * Pagar konkurensi dipasang di LAYAR, bukan di usecase: `core/` dilarang mengimpor
   * `sync/` (ditegakkan lint), dan memang seharusnya begitu — yang dijaga di sini adalah
   * keadaan runtime mesin sync, bukan aturan domain. `berjalan` ikut dihitung supaya
   * tombolnya juga mati selama fase PULL dari tombol Sinkron di layar ini.
   */
  const sedangPush = useSedangPush();
  const sibuk = berjalan || sedangPush;

  const [konfirmasi, setKonfirmasi] = useState<OutboxEntry | null>(null);
  const [aksi, setAksi] = useState<Hasil | null>(null);

  const sinkron = async () => {
    setBerjalan(true);
    setHasil(null);
    try {
      await runSync();
      setHasil({ tone: "success", pesan: "Sinkronisasi selesai." });
    } catch (err) {
      // Kegagalan sync adalah keadaan yang DIRANCANG untuk terjadi di lapangan, bukan
      // kerusakan. Ia dijelaskan sebagai kalimat, bukan dilempar sebagai layar merah.
      //
      // Sebabnya TETAP dicatat ke konsol: kalimat ramah di layar tidak boleh berarti
      // sebabnya hilang. Tanpa baris ini, "Sinkronisasi gagal" tak bisa dibedakan antara
      // sinyal putus, 404 endpoint, tolakan skema, dan galat tulis SQLite — dan menebak
      // di antara keempatnya menghabiskan waktu yang tidak ada saat menguji di lapangan.
      console.warn("[sync] gagal:", err);
      setHasil({
        tone: "danger",
        pesan:
          "Sinkronisasi gagal — kemungkinan tidak ada jaringan atau server sedang tak bisa dihubungi. Antrean tetap utuh dan akan dicoba lagi.",
      });
    } finally {
      setBerjalan(false);
      tandaiBerubah();
    }
  };

  const batalkan = () => {
    if (!konfirmasi) return;
    const label = labelEntitas(konfirmasi.entity);
    try {
      batalkanMutasi(konfirmasi.clientId);
      setAksi({
        tone: "success",
        pesan: `${label} dibatalkan dan dihapus dari perangkat ini. Bila catatannya masih dibutuhkan, catat ulang sekarang lewat layar asalnya.`,
      });
    } catch (err) {
      setAksi({ tone: "danger", pesan: pesanGalat(err, [...pending, ...macet], namaProduk) });
    } finally {
      setKonfirmasi(null);
    }
  };

  /*
   * "Coba lagi" mengisi ulang jatah percobaan LALU langsung menjalankan sinkron. Tombol
   * yang hanya mengubah status di balik layar terbaca seperti tombol yang tidak berbuat
   * apa-apa: entri tetap terpajang, angkanya tetap sama, dan sales menekannya berkali-kali.
   */
  const cobaLagi = async (entry: OutboxEntry) => {
    try {
      cobaLagiMutasi(entry.clientId);
    } catch (err) {
      setAksi({ tone: "danger", pesan: pesanGalat(err, [...pending, ...macet], namaProduk) });
      return;
    }
    setAksi({
      tone: "success",
      pesan: `${labelEntitas(entry.entity)} dimasukkan kembali ke antrean. Mengirim ulang sekarang…`,
    });
    await sinkron();
  };

  return (
    <Screen withTabBar>
      <View className="gap-2">
        <SectionTitle judul="Jaringan" />
        <Card>
          <View className="flex-row items-center gap-3.5">
            <IconBadge icon={online ? "wifi" : "wifi-off"} tone={online ? "success" : "warning"} />
            {/* Keadaannya dikatakan SEKALI, oleh kalimatnya; lencana di sebelahnya hanya
                mengulanginya dalam bentuk warna. Pil status di ujung kanan akan menjadi
                pengulangan yang KETIGA, dan yang membacanya lalu mencari apa bedanya. */}
            <View className="flex-1 gap-1">
              <Text size="lg" className="font-bold text-foreground">
                {online ? "Terhubung" : "Tidak ada jaringan"}
              </Text>
              <Text size="xs" className="text-muted-foreground">
                Sinkron terakhir:{" "}
                {/* Waktu PERANGKAT, bukan waktu dokumen → tanpa argumen zona (aturan §8). */}
                {syncedAt ? formatDateTime(syncedAt) : "belum pernah"}
              </Text>
            </View>
          </View>

          <Button
            label="Sinkron sekarang"
            iconLeft="refresh-cw"
            loading={berjalan}
            loadingLabel="Menyinkron…"
            onPress={() => void sinkron()}
          />

          {hasil ? <Banner tone={hasil.tone} message={hasil.pesan} /> : null}

          {!otomatis ? (
            <Banner
              tone="info"
              icon="info"
              title="Sinkron otomatis dimatikan"
              message="Data hanya ditarik saat Anda menekan tombol di atas. Nyalakan kembali lewat Profil → Setelan bila kuota sudah tidak jadi soal."
            />
          ) : null}
        </Card>
      </View>

      <View className="gap-2">
        <SectionTitle
          judul="Antrean mutasi"
          keterangan="Yang Anda catat di lapangan tersimpan di perangkat lebih dulu, lalu dikirim satu per satu."
        />
        <Card className="gap-0 py-1">
          <BarisAntrean
            icon="upload-cloud"
            label="Menunggu terkirim"
            jumlah={pending.length}
            nada={pending.length > 0 ? "warning" : "netral"}
            pemisah={false}
            keterangan={
              pending.length > 0
                ? "Terkirim sendiri begitu ada jaringan. Rinciannya di bawah, dikelompokkan menurut jenis pekerjaannya."
                : "Semua yang dicatat di perangkat ini sudah sampai ke server."
            }
          />
          <BarisAntrean
            icon="alert-triangle"
            label="Berhenti mencoba"
            jumlah={macet.length}
            nada={macet.length > 0 ? "danger" : "netral"}
            pemisah
            keterangan={
              macet.length > 0
                ? "Ditolak server atau payload-nya rusak. Menunggu tidak akan mengirimnya — coba lagi bila penyebabnya sudah berlalu, atau batalkan dulu lalu catat ulang lewat layar asalnya."
                : "Tidak ada mutasi yang gagal permanen."
            }
          />
        </Card>

        {aksi ? <Banner tone={aksi.tone} message={aksi.pesan} /> : null}

        {/* Hanya disebut bila memang ADA tombol yang sedang dimatikannya. Keterangan
            tentang tombol yang tak terlihat di layar hanya menambah teks yang harus
            dilewati. */}
        {sibuk && pending.length + macet.length > 0 ? (
          <Text size="xs" className="px-1 text-hint">
            Sinkronisasi sedang berjalan — tombol Batalkan & Coba lagi dimatikan sampai
            pengiriman selesai, supaya tidak ada catatan yang dihapus tepat pada detik ia
            sedang dikirim.
          </Text>
        ) : null}
      </View>

      {/*
       * Rincian antrean, DIPILAH menurut jenis pekerjaannya (22 Agu 2026) — sebelumnya satu
       * daftar datar terurut waktu, tempat lima dokumen satu kunjungan berselang-seling
       * dengan biaya trip dan penitipan yang kebetulan dicatat di antaranya.
       */}
      <RincianAntrean
        kunjungan={kunjungan}
        sisa={[...pending, ...macet].filter((entry) => groupOf(entry.entity) !== "VISIT")}
        namaProduk={namaProduk}
        sibuk={sibuk}
        onBatalkan={setKonfirmasi}
        onCobaLagi={(entry) => void cobaLagi(entry)}
      />

      <Keterangan mode={env.useMock} />

      {/*
       * Dialognya menyebut ISI entri yang akan hilang, bukan "Yakin?": yang ditekan sales
       * adalah tombol yang menghapus catatan lapangan untuk selamanya, dan nama entitas
       * saja tidak cukup begitu ada dua penitipan dalam satu hari.
       */}
      <ConfirmDialog
        visible={konfirmasi !== null}
        merusak
        judul="Batalkan catatan ini?"
        pesan={pesanKonfirmasi(konfirmasi, namaProduk)}
        labelKonfirmasi="Batalkan & hapus"
        labelBatal="Biarkan mengantre"
        onKonfirmasi={batalkan}
        onBatal={() => setKonfirmasi(null)}
      />
    </Screen>
  );
}

/**
 * Galat usecase sudah berbahasa Indonesia; sisanya tidak boleh bocor mentah ke layar.
 *
 * Penolakan karena ADA YANG MENUNJUK dokumen ini disebut ISInya, bukan cacahnya. `core`
 * sengaja hanya menyerahkan daftar `clientId` — peringkas yang bisa menuliskannya dengan
 * bahasa pencatatnya ("Hitung sisa titipan — 3 produk") hidup di sini, dan sebuah usecase
 * yang mengimpornya akan menembus batas lapisan demi satu kalimat. Tanpa penyebutan itu,
 * sales harus menebak entri mana yang harus dibatalkan lebih dulu di antrean berisi enam
 * baris berlabel mirip.
 */
function pesanGalat(
  err: unknown,
  antrean: OutboxEntry[],
  namaProduk: (productId: string) => string,
): string {
  if (err instanceof DependentMutationsError) {
    const penghalang = err.blockerClientIds
      .map((clientId) => antrean.find((entry) => entry.clientId === clientId))
      .filter((entry): entry is OutboxEntry => entry !== undefined)
      .map((entry) => {
        const ringkasan = ringkasPayload(entry, namaProduk);
        return ringkasan
          ? `• ${labelEntitas(entry.entity)} — ${ringkasan}`
          : `• ${labelEntitas(entry.entity)}`;
      });
    return [
      "Belum bisa dibatalkan — mutasi berikut masih menunjuk catatan ini:",
      penghalang.join("\n"),
      "Batalkan mutasi itu lebih dulu (urut dari yang paling akhir dicatat), lalu kembali ke sini.",
    ].join("\n\n");
  }
  return err instanceof Error && err.message
    ? err.message
    : "Gagal memproses entri ini. Coba lagi setelah sinkronisasi selesai.";
}

function pesanKonfirmasi(
  entry: OutboxEntry | null,
  namaProduk: (productId: string) => string,
): string {
  if (!entry) return "";
  const ringkasan = ringkasPayload(entry, namaProduk);
  const isi = ringkasan ? `${labelEntitas(entry.entity)} — ${ringkasan}` : labelEntitas(entry.entity);
  return [
    `${isi}, dicatat ${formatDateTime(entry.createdAt)}.`,
    "Catatan ini baru ada di perangkat ini dan belum pernah sampai ke server. Membatalkannya menghapusnya untuk selamanya — tidak ada cara mengembalikannya.",
    "Bila catatannya memang dibutuhkan, catat ulang lewat layar asalnya SETELAH ini dibatalkan. Mencatat ulang tanpa membatalkan yang lama membuat keduanya terkirim.",
  ].join("\n\n");
}

/**
 * Satu keadaan antrean. Angkanya duduk di ujung kanan sebagai `kanan`, bukan sebagai
 * `nilai` di sebelah label: ia sengaja jauh lebih besar daripada teks di sekitarnya, dan
 * angka sebesar itu di dalam kolom teks akan mendorong keterangannya turun tak beraturan
 * antar-baris.
 */
function BarisAntrean({
  icon,
  label,
  jumlah,
  keterangan,
  nada,
  pemisah,
  onTekan,
  terbuka,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  jumlah: number;
  keterangan: string;
  nada: Tone;
  pemisah: boolean;
  /** Ada = baris bisa ditekan untuk membuka rinciannya. */
  onTekan?: () => void;
  terbuka?: boolean;
}) {
  const warnaAngka =
    nada === "danger"
      ? "text-danger-strong"
      : nada === "warning"
        ? "text-warning-strong"
        : "text-muted-foreground";

  /*
   * Baris dengan angka NOL tidak bisa ditekan: membuka daftar kosong hanya memindahkan
   * pertanyaan, bukan menjawabnya — dan penanda buka/tutup pada baris yang tak punya isi
   * terbaca sebagai fitur yang rusak.
   */
  return (
    <BarisKartu
      icon={icon}
      tone={nada}
      label={label}
      keterangan={keterangan}
      pemisah={pemisah}
      onPress={onTekan}
      accessibilityState={onTekan ? { expanded: Boolean(terbuka) } : undefined}
      accessibilityLabel={`${label}: ${jumlah}`}
      kanan={
        <View className="flex-row items-center gap-2">
          <Text size="2xl" className={cn("shrink font-bold", warnaAngka)}>
            {formatNumber(jumlah)}
          </Text>
          {onTekan ? (
            <Feather
              name={terbuka ? "chevron-up" : "chevron-down"}
              size={16}
              className="text-decor"
            />
          ) : null}
        </View>
      }
    />
  );
}

/**
 * Tombol aksi per entri.
 *
 * Sengaja BUKAN `shared/ui/Button`: warna labelnya ditentukan `variant`, dan tak satu pun
 * variant yang ada bernada bahaya — sementara Batalkan wajib terbaca berbeda dari Coba
 * lagi. Bentuknya meniru tombol merusak di layar Setelan (Pressable + garis bernada),
 * hanya lebih rendah karena ia duduk di dalam baris daftar.
 *
 * Tinggi minimum tetap 44 px meski labelnya kecil: aturan target sentuh berlaku terutama
 * di sini — sales menekannya dengan satu tangan di dalam van yang bergerak.
 */
function TombolBaris({
  icon,
  label,
  nada,
  mati,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  nada: "danger" | "primary";
  mati: boolean;
  onPress: () => void;
}) {
  const warna = nada === "danger" ? "text-danger-strong" : "text-primary";
  const garis = nada === "danger" ? "border-danger" : "border-primary";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: mati }}
      disabled={mati}
      onPress={onPress}
      style={{ minHeight: 44 }}
      className={cn(
        "flex-row items-center justify-center gap-2 rounded-lg border px-3",
        garis,
        mati && "opacity-40",
      )}
    >
      <Feather name={icon} size={15} className={warna} />
      <Text size="xs" className={cn("font-semibold", warna)}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Daftar entri di dalam sebuah bagian — satu bentuk untuk yang MENUNGGU maupun yang MACET.
 *
 * Sebelumnya keduanya punya komponennya sendiri di dua tempat berbeda di layar. Itu masuk
 * akal selama antrean disajikan datar; begitu antrean dipilah per jenis pekerjaan, memisah
 * keduanya berarti satu kunjungan bisa muncul di dua tempat sekaligus — sekali di kartunya,
 * sekali lagi di daftar macet — dan sales harus menyadari sendiri bahwa itu catatan yang sama.
 *
 * Perbedaan keduanya tetap DIPAJANG, hanya tidak lagi lewat pemisahan tempat: yang macet
 * membawa lencana merah, keterangan galat terakhir dari server, dan tombol **Coba lagi**.
 * Yang menunggu tidak mendapat tombol itu — ia memang akan dicoba sendiri pada siklus
 * berikutnya, dan tombol yang menjanjikan sesuatu yang toh terjadi membuat sales mengira
 * antreannya macet.
 */
function DaftarEntri({
  entries,
  namaProduk,
  sibuk,
  onBatalkan,
  onCobaLagi,
}: {
  entries: OutboxEntry[];
  namaProduk: (productId: string) => string;
  sibuk: boolean;
  onBatalkan: (entry: OutboxEntry) => void;
  onCobaLagi: (entry: OutboxEntry) => void;
}) {
  return (
    <View className="gap-0">
      {entries.map((e, i) => {
        const ringkasan = ringkasPayload(e, namaProduk);
        const macet = e.status === "needs_review";
        return (
          <View key={e.clientId} className={cn("gap-2 py-2.5", i > 0 && "border-border border-t")}>
            <View className="flex-row items-start gap-2.5">
              {macet ? (
                <View className="mt-0.5">
                  <IconBadge icon="alert-triangle" tone="danger" size="sm" />
                </View>
              ) : (
                <View className="mt-1.5 h-1.5 w-1.5 rounded-full bg-decor" />
              )}
              <View className="flex-1 gap-0.5">
                <Text size="sm" className="font-medium text-foreground">
                  {labelEntitas(e.entity)}
                </Text>
                {/* Isi entri, bukan endpoint-nya. Tanpa ini tombol Batalkan menuntut sales
                    menebak catatan mana yang akan hilang. */}
                {ringkasan ? (
                  <Text size="xs" className="text-foreground/80">
                    {ringkasan}
                  </Text>
                ) : null}
                <Text size="xs" className="text-muted-foreground">
                  Dicatat {formatDateTime(e.createdAt)}
                  {/* Percobaan yang sudah terjadi ikut disebut: antrean yang "menunggu" tapi
                      sudah dicoba beberapa kali memberi tahu bahwa sinyalnya yang bermasalah,
                      bukan aplikasinya yang diam. */}
                  {e.attempts > 0 ? ` · ${e.attempts} kali dicoba` : ""}
                </Text>

                {/*
                  Entri yang DITAHAN menyebut sebabnya. Ia menunggu dokumen sebelumnya
                  terkirim, dan mencobanya sekarang pasti ditolak — jadi ia sengaja tidak
                  dicoba, dan jatah percobaannya utuh.

                  Tanpa kalimat ini, entri yang diam di antrean terbaca sebagai antrean yang
                  macet: sales akan membatalkannya lalu mencatat ulang, persis yang tak perlu
                  terjadi sebab ia berangkat sendiri begitu induknya sampai.
                */}
                {!macet && e.lastError ? (
                  <Text size="xs" className="text-warning-strong">
                    {e.lastError}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Galat terakhir dari server dipajang APA ADANYA — ia untuk dibacakan ke admin,
                dan meringkasnya membuang justru bagian yang bisa ditindaklanjuti. */}
            {macet && e.lastError ? (
              <View className="ml-4 rounded-xl bg-danger-soft p-3">
                <Text size="xs" className="text-danger-strong">
                  {e.lastError}
                </Text>
              </View>
            ) : null}

            <View className="flex-row gap-2 pl-4">
              {macet ? (
                <View className="flex-1">
                  <TombolBaris
                    icon="refresh-cw"
                    label="Coba lagi"
                    nada="primary"
                    mati={sibuk}
                    onPress={() => onCobaLagi(e)}
                  />
                </View>
              ) : null}
              <View className={macet ? "flex-1" : ""}>
                <TombolBaris
                  icon="trash-2"
                  label="Batalkan"
                  nada="danger"
                  mati={sibuk}
                  onPress={() => onBatalkan(e)}
                />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Mode data. Tetap dipajang — dengan env kosong aplikasi berjalan di atas cache mock dan
 * tombol sinkron memang tidak menghubungi siapa pun; tanpa keterangan ini, "Sinkronisasi
 * selesai" yang tidak mengubah apa-apa terbaca sebagai kerusakan.
 */
function Keterangan({ mode }: { mode: boolean }) {
  return (
    <View className="flex-row items-start gap-2.5 px-1">
      <Feather name="info" size={14} className="mt-0.5 text-decor" />
      <Text size="xs" className="flex-1 text-hint">
        {mode
          ? "Mode MOCK: EXPO_PUBLIC_API_BASE_URL belum diisi, jadi data berasal dari salinan contoh di perangkat dan sinkronisasi tidak menghubungi server."
          : "Mode ONLINE: data berasal dari server Aneka Snack."}
      </Text>
    </View>
  );
}

/**
 * Rincian antrean, dipilah menurut jenis pekerjaannya.
 *
 * Kunjungan berdiri lebih dulu dan berbentuk KARTU BERLANGKAH, bukan daftar entri: ia
 * satu-satunya golongan yang dokumennya saling menunjuk, dan urutan itulah yang menentukan
 * apa yang boleh dibatalkan lebih dulu. Golongan lain berdiri sendiri-sendiri, jadi daftar
 * biasa sudah menjawab pertanyaan tentangnya.
 */
function RincianAntrean({
  kunjungan,
  sisa,
  namaProduk,
  sibuk,
  onBatalkan,
  onCobaLagi,
}: {
  kunjungan: VisitQueue;
  sisa: OutboxEntry[];
  namaProduk: (productId: string) => string;
  sibuk: boolean;
  onBatalkan: (entry: OutboxEntry) => void;
  onCobaLagi: (entry: OutboxEntry) => void;
}) {
  const golongan = groupEntries(sisa);
  const adaKunjungan = kunjungan.cards.length > 0 || kunjungan.lainnya.length > 0;
  if (!adaKunjungan && golongan.length === 0) return null;

  return (
    <>
      {adaKunjungan ? (
        <View className="gap-2">
          <SectionTitle
            judul="Kunjungan outlet"
            keterangan="Satu kartu = satu kunjungan. Titik-titiknya menunjukkan sudah sampai langkah mana catatan kunjungan itu terkirim."
          />
          {kunjungan.cards.map((kartu) => (
            <KartuKunjungan
              key={kartu.activityId}
              kartu={kartu}
              namaProduk={namaProduk}
              sibuk={sibuk}
              onBatalkan={onBatalkan}
              onCobaLagi={onCobaLagi}
            />
          ))}
          {/*
            Entri kunjungan yang tak tertaut kunjungan trip berjalan — kunjungan trip lama
            yang belum sempat terkirim. Tetap dipajang: entri yang hilang dari layar terbaca
            sebagai entri yang sudah sampai.
          */}
          {kunjungan.lainnya.length > 0 ? (
            <Card className="gap-0 py-1">
              <Text size="xs" className="px-1 pt-1 text-hint">
                Dari kunjungan di luar trip yang sedang berjalan
              </Text>
              <DaftarEntri
                entries={kunjungan.lainnya}
                namaProduk={namaProduk}
                sibuk={sibuk}
                onBatalkan={onBatalkan}
                onCobaLagi={onCobaLagi}
              />
            </Card>
          ) : null}
        </View>
      ) : null}

      {golongan.map((bagian) => (
        <View key={bagian.id} className="gap-2">
          <SectionTitle judul={bagian.label} />
          <Card className="gap-0 py-1">
            <DaftarEntri
              entries={bagian.entries}
              namaProduk={namaProduk}
              sibuk={sibuk}
              onBatalkan={onBatalkan}
              onCobaLagi={onCobaLagi}
            />
          </Card>
        </View>
      ))}
    </>
  );
}

const WARNA_LANGKAH: Record<VisitStepStatus, { titik: string; teks: string }> = {
  terkirim: { titik: "bg-success", teks: "text-success" },
  mengantre: { titik: "bg-warning", teks: "text-warning" },
  macet: { titik: "bg-danger", teks: "text-danger" },
  belum: { titik: "bg-decor", teks: "text-hint" },
};

/**
 * Satu kunjungan: outlet, kemajuan enam langkahnya, lalu entri yang belum terkirim.
 *
 * Jam check-in ikut dipajang karena satu outlet boleh dikunjungi lebih dari sekali dalam
 * satu trip — dua kartu bernama sama tanpa pembeda menuntut sales menebak yang mana.
 */
function KartuKunjungan({
  kartu,
  namaProduk,
  sibuk,
  onBatalkan,
  onCobaLagi,
}: {
  kartu: VisitCard;
  namaProduk: (productId: string) => string;
  sibuk: boolean;
  onBatalkan: (entry: OutboxEntry) => void;
  onCobaLagi: (entry: OutboxEntry) => void;
}) {
  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3">
        <IconBadge icon="map-pin" tone={kartu.macet > 0 ? "danger" : "warning"} size="sm" />
        <View className="flex-1 gap-0.5">
          <Text size="sm" className="font-semibold text-foreground">
            {kartu.outletName}
          </Text>
          <Text size="xs" className="text-muted-foreground">
            {kartu.checkInAt ? `Check-in ${formatDateTime(kartu.checkInAt)}` : "Waktu check-in tak tercatat"}
          </Text>
        </View>
      </View>

      {/*
        Enam titik berlabel, bukan bilah kemajuan berpersen: langkah kunjungan tidak
        dikerjakan berurutan wajib (balance & swap opsional), jadi "60% selesai" akan
        mengaku tahu sesuatu yang tidak diketahui siapa pun.
      */}
      <View className="flex-row flex-wrap gap-x-3 gap-y-2">
        {kartu.steps.map((langkah) => {
          const warna = WARNA_LANGKAH[langkah.status];
          return (
            <View key={langkah.label} className="flex-row items-center gap-1.5">
              <View className={cn("h-2 w-2 rounded-full", warna.titik)} />
              <Text size="xs" className={warna.teks}>
                {langkah.label}
              </Text>
            </View>
          );
        })}
      </View>

      <Text size="xs" className="text-hint">
        {kartu.macet > 0
          ? `${formatNumber(kartu.macet)} berhenti mencoba${kartu.menunggu > 0 ? ` · ${formatNumber(kartu.menunggu)} menunggu` : ""}`
          : `${formatNumber(kartu.menunggu)} menunggu terkirim`}
      </Text>

      <DaftarEntri
        entries={kartu.entries}
        namaProduk={namaProduk}
        sibuk={sibuk}
        onBatalkan={onBatalkan}
        onCobaLagi={onCobaLagi}
      />
    </Card>
  );
}
