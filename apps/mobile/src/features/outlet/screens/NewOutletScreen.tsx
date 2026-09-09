import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import type { PriceCodeOption, SyncProvince } from "@anekasnack/types";
import { Banner } from "@/src/shared/ui/Banner";
import { Button } from "@/src/shared/ui/Button";
import { Card, SectionTitle } from "@/src/shared/ui/Card";
import { Chip } from "@/src/shared/ui/Chip";
import { Input } from "@/src/shared/ui/Input";
import { ListRow } from "@/src/shared/ui/ListRow";
import { Screen } from "@/src/shared/ui/Screen";
import { Sheet } from "@/src/shared/ui/Sheet";
import { Text } from "@/src/shared/ui/Text";
import { useCurrentPosition } from "@/src/shared/hooks/use-current-position";
import { useLocalOutlets, usePriceCodeOptions, useProvinces } from "../hooks";
import { daftarkanOutlet, FieldMutationError } from "../mutations";

/**
 * Mendaftarkan outlet baru dari lapangan (UC-S-05).
 *
 * <h2>Kenapa layar ini ada, dan kenapa ia OFFLINE-first</h2>
 * Kedai yang belum terdaftar berada justru di daerah tanpa sinyal — itu sebabnya ia belum
 * terdaftar. Seluruh isian karena itu dilayani dari cache: provinsi dan golongan harga ikut
 * muatan `/sync/pull`, dan pendaftarannya mengantre di outbox seperti mutasi lapangan lain.
 *
 * <h2>Outlet lahir ACTIVE — tak ada yang perlu menunggu persetujuan</h2>
 * Koordinasi dengan owner sudah terjadi di luar sistem (telepon) sebelum sales membuka form
 * ini. Karena itu layar tidak menjanjikan antrean apa pun, dan tombol utamanya langsung
 * menawarkan langkah berikutnya: MULAI KUNJUNGAN di toko yang baru saja didaftarkan.
 *
 * <h2>Empat keputusan yang layak ditiru layar pendaftaran berikutnya</h2>
 * <ol>
 *   <li><b>Tombol Simpan tetap HIDUP, sebabnya yang dikatakan</b> (pola layar Titipan).
 *       Tombol mati tanpa keterangan membuat sales menebak isian mana yang kurang, dan di
 *       layar berisian tujuh itu tebakan yang mahal.</li>
 *   <li><b>Koordinat GPS TIDAK pernah menghalangi.</b> Posisi yang gagal terkunci adalah
 *       KEADAAN, bukan galat — menolak pendaftaran karenanya berarti toko yang benar-benar
 *       didatangi sales tidak tercatat sama sekali.</li>
 *   <li><b>Keadaan "tak ada trip berjalan" DIKATAKAN</b>, bukan didiamkan. Outletnya tetap
 *       tercatat, hanya tidak menempel ke rencana kunjungan mana pun — dan layar yang diam
 *       soal itu terbaca sebagai pendaftaran yang gagal.</li>
 *   <li><b>Golongan harga berlabel USULAN dan opsional.</b> Ia satu-satunya isian di sini
 *       yang salahnya tak memunculkan gejala apa pun: harga yang keliru baru terlihat saat
 *       sudah dibacakan ke pemilik toko, beberapa kunjungan kemudian.</li>
 * </ol>
 */
export function NewOutletScreen({ tripBerjalan }: { tripBerjalan: boolean }) {
  const provinces = useProvinces();
  const priceCodes = usePriceCodeOptions();
  const lokal = useLocalOutlets();
  const { koordinat, izin, memuat, minta, segarkan } = useCurrentPosition();

  const [nama, setNama] = useState("");
  const [alamat, setAlamat] = useState("");
  const [kota, setKota] = useState("");
  const [provinsi, setProvinsi] = useState<SyncProvince | null>(null);
  const [golongan, setGolongan] = useState<PriceCodeOption | null>(null);
  const [kontak, setKontak] = useState("");
  const [telepon, setTelepon] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pilihProvinsi, setPilihProvinsi] = useState(false);
  const [pilihGolongan, setPilihGolongan] = useState(false);

  /**
   * Sebab tombol belum bisa dipakai — SATU kalimat, isian yang paling atas dulu.
   *
   * Diurutkan mengikuti urutan isian di layar, bukan menurut kepentingan: sales membaca
   * kalimat ini lalu menggulung mencari isiannya, dan urutan yang melompat-lompat membuat
   * pencarian itu terasa acak.
   */
  const sebabTertahan = useMemo(() => {
    if (!nama.trim()) return "Nama toko belum diisi.";
    if (!alamat.trim()) return "Alamat belum diisi.";
    if (!kota.trim()) return "Kota atau kabupaten belum diisi.";
    if (!provinsi) {
      return provinces.length === 0
        ? "Daftar provinsi belum ada di perangkat ini. Sinkronkan dulu sekali saat ada sinyal."
        : "Provinsi belum dipilih.";
    }
    return null;
  }, [nama, alamat, kota, provinsi, provinces.length]);

  function simpan() {
    if (sebabTertahan || !provinsi) {
      setGalat(sebabTertahan);
      return;
    }
    setMenyimpan(true);
    setGalat(null);
    try {
      const outlet = daftarkanOutlet({
        name: nama,
        address: alamat,
        city: kota,
        provinceId: provinsi.id,
        provinceName: provinsi.name,
        priceCodeId: golongan?.id ?? null,
        contactPerson: kontak,
        contactPhone: telepon,
        latitude: koordinat?.latitude ?? null,
        longitude: koordinat?.longitude ?? null,
      });
      /*
       * Langsung ke hub kunjungan outlet itu — inti perubahan 2 Sep 2026, dan layar harus
       * MENUNJUKKANNYA. Memulangkan sales ke daftar setelah menyimpan menyembunyikan
       * satu-satunya hal yang berubah: tokonya sudah bisa dikunjungi sekarang juga.
       *
       * `replace`, bukan `push`: form yang sudah terkirim tak boleh bisa dikunjungi lagi
       * lewat tombol Kembali, sebab isinya masih terisi dan ketukan Simpan kedua akan
       * mendaftarkan toko yang sama untuk kedua kalinya.
       */
      if (tripBerjalan) {
        router.replace(`/trip/activity/${outlet.id}`);
        return;
      }
      bersihkan();
    } catch (e) {
      setGalat(
        e instanceof FieldMutationError ? e.message : "Outlet gagal disimpan. Coba lagi.",
      );
    } finally {
      setMenyimpan(false);
    }
  }

  function bersihkan() {
    setNama("");
    setAlamat("");
    setKota("");
    setProvinsi(null);
    setGolongan(null);
    setKontak("");
    setTelepon("");
  }

  return (
    <Screen
      aksi={
        <Button
          label="Simpan outlet"
          icon={tripBerjalan ? "arrow-right" : undefined}
          loading={menyimpan}
          loadingLabel="Menyimpan…"
          onPress={simpan}
        />
      }
    >
      {!tripBerjalan ? (
        <Banner
          tone="info"
          icon="info"
          message="Tidak ada trip yang sedang berjalan. Outletnya tetap tercatat, tetapi belum masuk rencana kunjungan mana pun sampai owner memasukkannya ke rute."
        />
      ) : null}

      {provinces.length === 0 ? (
        <Banner
          tone="warning"
          icon="wifi-off"
          message="Daftar provinsi belum ada di perangkat ini. Sinkronkan sekali saat ada sinyal, lalu form ini bisa diisi sepenuhnya tanpa jaringan."
        />
      ) : null}

      <Card>
        <SectionTitle judul="Data toko" />
        <View className="gap-3">
          <Input label="Nama toko" placeholder="mis. Kedai Buah Pak Umar" value={nama} onChangeText={setNama} />
          <Input
            label="Alamat"
            placeholder="mis. Jl. Lintas Bireuen-Takengon KM 12"
            value={alamat}
            onChangeText={setAlamat}
            multiline
            barisMin={2}
          />
          <Input label="Kota / kabupaten" placeholder="mis. Bireuen" value={kota} onChangeText={setKota} />

          <Pilihan
            label="Provinsi"
            nilai={provinsi?.name ?? null}
            kosong="Pilih provinsi"
            nonaktif={provinces.length === 0}
            onPress={() => setPilihProvinsi(true)}
          />
        </View>
      </Card>

      <Card>
        <SectionTitle
          judul="Kontak"
          keterangan="Boleh dikosongkan — nomor bisa ditambahkan owner belakangan."
        />
        <View className="gap-3">
          <Input label="Nama kontak" placeholder="mis. Pak Umar" value={kontak} onChangeText={setKontak} />
          <Input
            label="Nomor telepon"
            placeholder="mis. 081234567890"
            keyboardType="phone-pad"
            value={telepon}
            onChangeText={setTelepon}
          />
        </View>
      </Card>

      <Card>
        <SectionTitle
          judul="Golongan harga"
          keterangan="Opsional. Kosongkan untuk harga dasar. Golongan yang dipilih BERLAKU SEGERA — pastikan sudah disepakati dengan owner."
        />
        <Pilihan
          label="Golongan"
          nilai={golongan ? `${golongan.code} — ${golongan.name}` : null}
          kosong="Harga dasar (tanpa golongan)"
          nonaktif={priceCodes.length === 0}
          onPress={() => setPilihGolongan(true)}
          aksiKanan={
            golongan ? (
              <Pressable onPress={() => setGolongan(null)} hitSlop={8}>
                <Text size="sm" className="text-muted-foreground underline">
                  Kosongkan
                </Text>
              </Pressable>
            ) : undefined
          }
        />
      </Card>

      <Card>
        <SectionTitle judul="Titik lokasi" />
        <TitikLokasi
          izin={izin}
          memuat={memuat}
          adaTitik={Boolean(koordinat)}
          onMinta={minta}
          onUlangi={segarkan}
        />
      </Card>

      {galat ? <Banner tone="danger" icon="alert-triangle" message={galat} /> : null}
      {!galat && sebabTertahan ? (
        <Banner tone="info" icon="edit-3" message={sebabTertahan} />
      ) : null}

      {lokal.length > 0 ? (
        <Card>
          <SectionTitle
            judul="Baru didaftarkan"
            keterangan="Kantor belum tentu sudah menerimanya. Tokonya sudah bisa dikunjungi sekarang juga."
          />
          <View className="gap-2">
            {lokal.map((outlet) => (
              <ListRow
                key={outlet.id}
                icon="home"
                label={outlet.name}
                keterangan={outlet.city}
                kanan={<Chip label="Belum tersinkron" tone="warning" />}
              />
            ))}
          </View>
        </Card>
      ) : null}

      <SheetPilihan
        visible={pilihProvinsi}
        judul="Pilih provinsi"
        opsi={provinces.map((p) => ({ id: p.id, label: p.name }))}
        onPilih={(id) => {
          setProvinsi(provinces.find((p) => p.id === id) ?? null);
          setPilihProvinsi(false);
        }}
        onTutup={() => setPilihProvinsi(false)}
      />

      <SheetPilihan
        visible={pilihGolongan}
        judul="Pilih golongan harga"
        keterangan="Harga khusus berlaku segera untuk outlet ini."
        opsi={priceCodes.map((pc) => ({ id: pc.id, label: `${pc.code} — ${pc.name}` }))}
        onPilih={(id) => {
          setGolongan(priceCodes.find((pc) => pc.id === id) ?? null);
          setPilihGolongan(false);
        }}
        onTutup={() => setPilihGolongan(false)}
      />
    </Screen>
  );
}

/** Isian yang dibuka lewat sheet — bentuknya menyerupai `Input` supaya sebaris dengannya. */
function Pilihan({
  label,
  nilai,
  kosong,
  nonaktif,
  onPress,
  aksiKanan,
}: {
  label: string;
  nilai: string | null;
  kosong: string;
  nonaktif?: boolean;
  onPress: () => void;
  aksiKanan?: React.ReactNode;
}) {
  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between">
        <Text size="sm" className="font-medium text-muted-foreground">
          {label}
        </Text>
        {aksiKanan}
      </View>
      <Pressable
        onPress={nonaktif ? undefined : onPress}
        className={`rounded-xl border border-border px-3 py-3 ${nonaktif ? "opacity-50" : ""}`}
      >
        <Text className={nilai ? "" : "text-muted-foreground"}>{nilai ?? kosong}</Text>
      </Pressable>
    </View>
  );
}

/** Daftar pilihan bercari — dipakai provinsi (38 baris) maupun golongan harga. */
function SheetPilihan({
  visible,
  judul,
  keterangan,
  opsi,
  onPilih,
  onTutup,
}: {
  visible: boolean;
  judul: string;
  keterangan?: string;
  opsi: { id: string; label: string }[];
  onPilih: (id: string) => void;
  onTutup: () => void;
}) {
  const [cari, setCari] = useState("");
  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return q ? opsi.filter((o) => o.label.toLowerCase().includes(q)) : opsi;
  }, [opsi, cari]);

  return (
    <Sheet visible={visible} judul={judul} keterangan={keterangan} onTutup={onTutup}>
      <View className="gap-2">
        <Input icon="search" placeholder="Cari" value={cari} onChangeText={setCari} />
        {hasil.length === 0 ? (
          <Text size="sm" className="px-1 py-4 text-muted-foreground">
            Tidak ada yang cocok.
          </Text>
        ) : (
          hasil.map((o) => (
            <Pressable key={o.id} onPress={() => onPilih(o.id)}>
              <ListRow label={o.label} chevron />
            </Pressable>
          ))
        )}
      </View>
    </Sheet>
  );
}

/**
 * Keadaan GPS — dikatakan, bukan didiamkan, dan TIDAK pernah menghalangi.
 *
 * Kalimatnya menyebut GUNA koordinat itu di layar INI: ia titik toko yang akan dipakai
 * sales berikutnya untuk menemukan tempatnya. Berbeda dari check-in, tak ada apa pun yang
 * gagal bila titiknya kosong — owner bisa melengkapinya belakangan, dan check-in pertama
 * di sana akan mengisinya sendiri (D13–D16).
 */
function TitikLokasi({
  izin,
  memuat,
  adaTitik,
  onMinta,
  onUlangi,
}: {
  izin: "diizinkan" | "belum-ditanya" | "ditolak" | "mati" | null;
  memuat: boolean;
  adaTitik: boolean;
  onMinta: () => void;
  onUlangi: () => void;
}) {
  if (izin === "belum-ditanya") {
    return (
      <View className="gap-2">
        <Banner
          tone="info"
          icon="map-pin"
          message="Izinkan lokasi supaya titik toko ikut tercatat — itu yang dipakai menemukan tempatnya di kunjungan berikutnya. Tanpa itu outlet tetap bisa didaftarkan."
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

  if (izin === "ditolak" || izin === "mati") {
    return (
      <Banner
        tone="info"
        icon="map-pin"
        message={
          izin === "ditolak"
            ? "Izin lokasi belum diberikan, jadi outlet tercatat tanpa titik. Anda bisa mengubahnya di setelan aplikasi pada ponsel."
            : "Layanan lokasi ponsel sedang mati, jadi outlet tercatat tanpa titik. Nyalakan GPS lalu coba kunci lagi."
        }
      />
    );
  }

  if (!adaTitik) {
    return (
      <View className="gap-2">
        <Banner
          tone="info"
          icon="map-pin"
          message="Titik lokasi belum terkunci. Outlet tetap bisa didaftarkan — hanya tanpa titik di peta."
        />
        <Button
          label="Coba kunci lokasi"
          iconLeft="refresh-cw"
          variant="outline"
          size="sm"
          loading={memuat}
          onPress={onUlangi}
        />
      </View>
    );
  }

  return (
    <Banner
      tone="success"
      icon="map-pin"
      message="Titik lokasi terkunci dan akan ikut tercatat bersama outlet ini."
    />
  );
}
