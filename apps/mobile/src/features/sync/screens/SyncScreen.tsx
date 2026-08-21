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
import { batalkanMutasi, cobaLagiMutasi } from "../mutations";
import { ringkasPayload } from "../payload-summary";
import {
  useLastSyncedAt,
  useNamaProduk,
  useNeedsReviewOutbox,
  usePendingOutbox,
  useSedangPush,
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

  const [berjalan, setBerjalan] = useState(false);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [rincianTerbuka, setRincianTerbuka] = useState(false);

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
      setAksi({ tone: "danger", pesan: pesanGalat(err) });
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
      setAksi({ tone: "danger", pesan: pesanGalat(err) });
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
            onTekan={pending.length > 0 ? () => setRincianTerbuka((buka) => !buka) : undefined}
            terbuka={rincianTerbuka}
            keterangan={
              pending.length > 0
                ? "Terkirim sendiri begitu ada jaringan. Buka daftarnya bila ada yang salah catat dan perlu dibatalkan."
                : "Semua yang dicatat di perangkat ini sudah sampai ke server."
            }
          />
          {rincianTerbuka && pending.length > 0 ? (
            <DaftarMenunggu
              entries={pending}
              namaProduk={namaProduk}
              sibuk={sibuk}
              onBatalkan={setKonfirmasi}
            />
          ) : null}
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

      {macet.length > 0 ? (
        <DaftarMacet
          entries={macet}
          namaProduk={namaProduk}
          sibuk={sibuk}
          onBatalkan={setKonfirmasi}
          onCobaLagi={(entry) => void cobaLagi(entry)}
        />
      ) : null}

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

/** Galat usecase sudah berbahasa Indonesia; sisanya tidak boleh bocor mentah ke layar. */
function pesanGalat(err: unknown): string {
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
 * Rincian antrean yang MENUNGGU — dibuka dengan menekan barisnya.
 *
 * Angka saja menjawab "berapa", bukan "apa". Sales yang melihat "3 menunggu terkirim" tidak
 * bisa tahu apakah yang tertahan itu biaya solar yang baru dicatat atau penitipan barang di
 * loket, dan keduanya menuntut tindakan yang berbeda bila ternyata tak kunjung terkirim.
 *
 * Sengaja TIDAK ditampilkan terus-menerus: pada hari normal antrean ini kosong atau berisi
 * satu-dua baris yang akan hilang sendiri, dan daftar yang selalu terbuka menarik perhatian
 * ke sesuatu yang justru tidak menuntut apa-apa.
 *
 * Isinya menjorok sejauh lebar lencana baris induknya (32 px + jarak 14 px) sehingga
 * terbaca sebagai RINCIAN baris di atasnya, bukan sebagai daftar ketiga yang berdiri
 * sendiri di dalam kartu yang sama.
 *
 * **Hanya Batalkan yang ditawarkan di sini, tanpa Coba lagi.** Entri `pending` memang sudah
 * akan dicoba sendiri pada siklus berikutnya; tombol yang menjanjikan sesuatu yang toh
 * terjadi tanpa ditekan hanya membuat sales mengira antreannya macet.
 */
function DaftarMenunggu({
  entries,
  namaProduk,
  sibuk,
  onBatalkan,
}: {
  entries: OutboxEntry[];
  namaProduk: (productId: string) => string;
  sibuk: boolean;
  onBatalkan: (entry: OutboxEntry) => void;
}) {
  return (
    <View style={{ paddingLeft: 46 }} className="gap-0 pb-1">
      {entries.map((e, i) => {
        const ringkasan = ringkasPayload(e, namaProduk);
        return (
          <View key={e.clientId} className={cn("gap-2 py-2.5", i > 0 && "border-border border-t")}>
            <View className="flex-row items-start gap-2.5">
              <View className="mt-1.5 h-1.5 w-1.5 rounded-full bg-decor" />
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
              </View>
            </View>

            <View className="flex-row pl-4">
              <TombolBaris
                icon="trash-2"
                label="Batalkan"
                nada="danger"
                mati={sibuk}
                onPress={() => onBatalkan(e)}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Rincian yang macet. Menyebut ENTITAS dan ISINYA, bukan endpoint mentahnya — yang membaca
 * layar ini adalah sales, dan "POST /expenses" tak memberitahunya catatan mana yang perlu
 * diketik ulang. `lastError` tetap dipajang karena admin yang ditelepon sales membutuhkannya,
 * dan tidak ada tempat lain untuk melihatnya.
 *
 * `lastError` duduk di dalam kotak bernada bahaya alih-alih sebagai baris merah yang
 * melayang: ia satu-satunya teks di layar ini yang BUKAN bahasa manusia, dan kotaknya
 * mengatakan itu — yang di dalamnya untuk dibacakan ke admin, bukan untuk ditindaklanjuti
 * sendiri.
 *
 * Di sinilah **kedua** tombol ditawarkan. Entri yang menyerah setelah lima percobaan tidak
 * selalu cacat: lima kegagalan berturut-turut di ruas jalan tanpa sinyal adalah keadaan yang
 * dirancang untuk terjadi, dan Coba lagi mengisi ulang jatah percobaannya tanpa mengganti
 * `idempotencyKey` — kunci yang sama itulah yang mencegah entri yang ternyata SUDAH diterima
 * melahirkan dokumen kedua.
 */
function DaftarMacet({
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
    <View className="gap-2">
      <SectionTitle
        judul="Rincian yang berhenti mencoba"
        keterangan="Coba lagi bila penyebabnya sudah berlalu — sinyal putus, misalnya. Bila catatannya memang salah, batalkan dulu di sini lalu catat ulang lewat layar asalnya; mencatat ulang tanpa membatalkan yang lama membuat keduanya terkirim. Keterangan di bawah untuk dibacakan ke admin."
      />
      {entries.map((e) => {
        const ringkasan = ringkasPayload(e, namaProduk);
        return (
          <Card key={e.clientId} className="gap-3">
            <View className="flex-row items-start gap-3.5">
              <IconBadge icon="alert-triangle" tone="danger" size="sm" />
              <View className="flex-1 gap-0.5">
                <Text size="base" className="font-semibold text-foreground">
                  {labelEntitas(e.entity)}
                </Text>
                {ringkasan ? (
                  <Text size="sm" className="text-foreground/80">
                    {ringkasan}
                  </Text>
                ) : null}
                <Text size="xs" className="text-muted-foreground">
                  {formatDateTime(e.createdAt)} · {e.attempts} kali percobaan
                </Text>
              </View>
            </View>

            {e.lastError ? (
              <View className="rounded-xl bg-danger-soft p-3">
                <Text size="xs" className="text-danger-strong">
                  {e.lastError}
                </Text>
              </View>
            ) : null}

            <View className="flex-row gap-2">
              <View className="flex-1">
                <TombolBaris
                  icon="refresh-cw"
                  label="Coba lagi"
                  nada="primary"
                  mati={sibuk}
                  onPress={() => onCobaLagi(e)}
                />
              </View>
              <View className="flex-1">
                <TombolBaris
                  icon="trash-2"
                  label="Batalkan"
                  nada="danger"
                  mati={sibuk}
                  onPress={() => onBatalkan(e)}
                />
              </View>
            </View>
          </Card>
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
